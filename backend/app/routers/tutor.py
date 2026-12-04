"""Asisten belajar AI (DeepSeek) — membimbing siswa bertahap, tanpa memberi jawaban akhir terlalu cepat.

- Wajib login (token sesi). Konteks hanya dari data siswa yang sedang masuk dan folder content/.
- Hanya membaca: tidak ada skor, status selesai, atau pembukaan bagian yang ditulis/diubah.
- Percakapan tidak disimpan di server; HP mengirim ulang riwayat singkat setiap kali bertanya.
- Ke DeepSeek tidak dikirim identitas siswa (kode, username, kelas).
"""

from collections.abc import Callable

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..auth import current_student
from ..config import Settings, get_settings
from ..content import tutor_config
from ..db import get_db
from ..models import Student
from ..schemas import TutorChatIn, TutorChatOut, TutorStatusOut
from ..tutor import deepseek
from ..tutor.context import build_context
from ..tutor.prompt import parse_reply, system_prompt
from ..tutor.ratelimit import limiter

router = APIRouter(prefix="/api/tutor", tags=["asisten AI"])

Completer = Callable[[list[dict[str, str]], Settings], str]


def get_completer() -> Completer:
    """Dependency agar tes bisa mengganti pemanggilan DeepSeek."""
    return deepseek.complete


def _tutor_error(code: str, http_status: int, headers: dict[str, str] | None = None) -> HTTPException:
    return HTTPException(
        http_status, detail={"code": code, "message": deepseek.ERROR_MESSAGES.get(code, "")}, headers=headers
    )


@router.get("/status", response_model=TutorStatusOut)
def tutor_status(_: Student = Depends(current_student)) -> TutorStatusOut:
    return TutorStatusOut(
        enabled=get_settings().tutor_enabled, disabled_kinds=list(tutor_config().get("disabledKinds", []))
    )


@router.post("/chat", response_model=TutorChatOut)
def chat(
    body: TutorChatIn,
    student: Student = Depends(current_student),
    db: Session = Depends(get_db),
    complete: Completer = Depends(get_completer),
) -> TutorChatOut:
    settings = get_settings()
    if not settings.tutor_enabled:
        raise _tutor_error("tutor_not_configured", status.HTTP_503_SERVICE_UNAVAILABLE)

    ctx = build_context(db, student.code, body.context)

    retry_after = limiter.hit(student.code, settings.tutor_max_per_minute, settings.tutor_max_per_day)
    if retry_after is not None:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            detail={"code": "tutor_rate_limited", "message": "Terlalu banyak pertanyaan. Tunggu sebentar."},
            headers={"Retry-After": str(retry_after)},
        )

    messages = [{"role": "system", "content": system_prompt(ctx)}]
    messages += [{"role": m.role, "content": m.content} for m in body.messages]
    try:
        raw = complete(messages, settings)
    except deepseek.TutorError as e:
        raise _tutor_error(e.code, e.status_code) from None

    stage, reply = parse_reply(raw)
    if not reply:
        raise _tutor_error("tutor_unavailable", status.HTTP_502_BAD_GATEWAY)
    return TutorChatOut(reply=reply, stage=stage)
