"""Konteks belajar untuk asisten AI — hanya dibaca, tidak pernah ditulis.

Isi soal, kunci jawaban, dan miskonsepsi diambil dari folder content/ (bukan dari HP), sehingga siswa
tidak bisa menyisipkan soal palsu. Riwayat jawaban dibaca dari tabel `attempts` milik siswa itu sendiri.
Tidak ada identitas siswa (kode, username, kelas) yang dimasukkan ke konteks yang dikirim ke DeepSeek.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..content import examples_by_id, problems_by_id, sections, tutor_config
from ..models import Attempt
from ..progression import completed_sections, section_by_id
from ..schemas import TutorContextIn

ASKED_LABELS = {
    "arcLength": "panjang busur",
    "sectorArea": "luas juring",
    "sectorPerimeter": "keliling juring",
    "theta": "sudut pusat",
    "radius": "jari-jari",
    "compareSectorArea": "membandingkan luas juring",
    "evaluateClaim": "menilai kebenaran sebuah pernyataan",
}
LEVEL_LABELS = {"L1": "dasar", "L2": "menengah", "L3": "lanjut", "L4": "kompleks"}


def fmt_number(value: Any) -> str:
    """15.5 → "15,5"; 11.0 → "11" (glossary.md §3)."""
    if isinstance(value, (int, float)):
        return f"{value:g}".replace(".", ",")
    return str(value)


def fmt_unit(unit: str | None) -> str:
    return (unit or "").replace("2", "²")


@dataclass
class TutorContext:
    section_title: str
    section_kind: str
    support: str | None
    sections_done: int
    sections_total: int
    item: dict[str, Any] | None = None  # soal latihan (problems.json) atau contoh soal (examples.json)
    item_kind: str | None = None  # "problem" | "example"
    wrong_attempts: int = 0
    hints_opened: int = 0
    solved_before: bool = False
    last_answer: str | None = None
    last_answer_correct: bool | None = None
    misconception_feedback: str | None = None
    final_answer_allowed: bool = False


def _error(code: str, message: str, http_status: int = 422) -> HTTPException:
    return HTTPException(http_status, detail={"code": code, "message": message})


def build_context(db: Session, student_code: str, ctx: TutorContextIn) -> TutorContext:
    section = section_by_id(ctx.section_id)
    if section is None:
        raise _error("tutor_bad_context", "Bagian belajar tidak dikenal.")
    if section["kind"] in tutor_config().get("disabledKinds", []):
        # Uji Literasi & Cek Prasyarat mengukur kemampuan mandiri siswa (data penelitian)
        raise _error("tutor_disabled_here", "Asisten tidak tersedia di bagian ini.", status.HTTP_403_FORBIDDEN)

    done = completed_sections(db, student_code)
    out = TutorContext(
        section_title=section["title"],
        section_kind=section["kind"],
        support=section.get("support"),
        sections_done=len(done),
        sections_total=len(sections()),
        wrong_attempts=ctx.wrong_attempts,
        hints_opened=ctx.hints_opened,
    )

    if ctx.item_id is not None:
        if ctx.item_id not in section.get("items", []):
            raise _error("tutor_bad_context", "Soal ini bukan bagian dari bagian belajar yang sedang dibuka.")
        if section["kind"] == "practice":
            out.item, out.item_kind = problems_by_id()[ctx.item_id], "problem"
        elif section["kind"] == "examples":
            out.item, out.item_kind = examples_by_id()[ctx.item_id], "example"

    if out.item_kind == "problem":
        rows = db.execute(
            select(Attempt.correct).where(Attempt.student_code == student_code, Attempt.problem_id == ctx.item_id)
        ).all()
        out.solved_before = any(c for (c,) in rows)
        # Antrean catatan di HP bisa belum terkirim: pakai angka yang lebih besar
        out.wrong_attempts = max(ctx.wrong_attempts, sum(1 for (c,) in rows if not c))
        if ctx.last_answer and ctx.last_answer.value:
            out.last_answer = f"{ctx.last_answer.value} {fmt_unit(ctx.last_answer.unit)}".strip()
            out.last_answer_correct = ctx.last_answer.correct
            mis_id = ctx.last_answer.misconception_id
            for m in out.item.get("misconceptions", []) if out.item else []:
                if mis_id and m.get("id") == mis_id:
                    out.misconception_feedback = m.get("feedback")
        threshold = int(tutor_config().get("finalAnswerAfterWrongAttempts", 2))
        out.final_answer_allowed = out.solved_before or out.wrong_attempts >= threshold
    elif out.item_kind == "example":
        out.final_answer_allowed = True  # contoh soal memang menampilkan penyelesaian lengkap
    return out
