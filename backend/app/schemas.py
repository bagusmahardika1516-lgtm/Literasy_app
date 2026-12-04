"""Skema request/response (Pydantic v2)."""

from __future__ import annotations

import json
import re
import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Any, Literal

from pydantic import BaseModel, Field, field_validator, model_validator

if TYPE_CHECKING:
    from .models import Student

MLTEST_ANSWERS_MAX_BYTES = 20_000  # jawaban 4 soal x beberapa tahap; jauh di atas kebutuhan wajar


class HealthOut(BaseModel):
    status: str
    database: str
    problems_loaded: int


class CheckAnswerIn(BaseModel):
    problem_id: str = Field(max_length=16)
    value: str = Field(max_length=32)
    unit: str | None = Field(default=None, max_length=8)


class CheckAnswerOut(BaseModel):
    correct: bool
    unit_ok: bool
    feedback: str
    misconception_id: str | None = None


# --- Login -----------------------------------------------------------------

class LoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=64, examples=["8a-s01"])
    password: str = Field(min_length=1, max_length=128)


class MeOut(BaseModel):
    code: str
    class_code: str
    username: str

    @classmethod
    def of(cls, student: Student) -> MeOut:
        return cls(code=student.code, class_code=student.class_code, username=student.username or "")


class LoginOut(BaseModel):
    token: str
    expires_at: datetime
    student: MeOut


# --- Uji Literasi ----------------------------------------------------------

class MlTestSubmitIn(BaseModel):
    submission_id: uuid.UUID
    kind: Literal["pre", "post"]
    answers: dict[str, dict[str, Any]] = Field(max_length=20)  # {item_id: {stage_id: jawaban}}

    @field_validator("answers")
    @classmethod
    def _limit_size(cls, v: dict[str, dict[str, Any]]) -> dict[str, dict[str, Any]]:
        if len(json.dumps(v, ensure_ascii=False)) > MLTEST_ANSWERS_MAX_BYTES:
            raise ValueError("Jawaban terlalu panjang")
        return v


class MlTestSubmitOut(BaseModel):
    saved_items: int
    score: float
    max_score: float


class MlTestStatusOut(BaseModel):
    pre_done: bool
    post_done: bool
    pre_score: float | None = None
    pre_max: float | None = None
    post_score: float | None = None
    post_max: float | None = None


# --- Catatan belajar (attempts, skala usaha, refleksi) ---------------------

class AttemptIn(BaseModel):
    id: uuid.UUID
    problem_id: str = Field(max_length=16)
    section_id: str = Field(max_length=32)
    answer_value: str | None = Field(default=None, max_length=64)
    answer_unit: str | None = Field(default=None, max_length=8)
    correct: bool
    misconception_id: str | None = Field(default=None, max_length=48)
    hints_used: int = Field(default=0, ge=0, le=3)
    duration_ms: int | None = Field(default=None, ge=0)
    created_at: datetime


class EffortIn(BaseModel):
    id: uuid.UUID
    section_id: str = Field(max_length=32)
    value: int = Field(ge=1, le=9)
    created_at: datetime


class ReflectionIn(BaseModel):
    id: uuid.UUID
    prompt_id: str = Field(max_length=16)
    choice: str | None = Field(default=None, max_length=200)
    free_text: str | None = Field(default=None, max_length=500)
    score: int | None = Field(default=None, ge=0, le=2)
    created_at: datetime


DETAILS_MAX_BYTES = 4_000


class SectionResultIn(BaseModel):
    id: uuid.UUID
    section_id: str = Field(max_length=32)
    score: float | None = Field(default=None, ge=0, le=1000)
    max_score: float | None = Field(default=None, gt=0, le=1000)
    details: dict[str, Any] = Field(default_factory=dict)
    started_at: datetime | None = None
    completed_at: datetime

    @field_validator("details")
    @classmethod
    def _limit_details(cls, v: dict[str, Any]) -> dict[str, Any]:
        if len(json.dumps(v, ensure_ascii=False)) > DETAILS_MAX_BYTES:
            raise ValueError("Detail hasil terlalu panjang")
        return v

    @model_validator(mode="after")
    def _score_pair(self) -> SectionResultIn:
        if (self.score is None) != (self.max_score is None):
            raise ValueError("score dan max_score harus diisi bersama")
        if self.score is not None and self.max_score is not None and self.score > self.max_score:
            raise ValueError("score melebihi max_score")
        return self


class RecordsIn(BaseModel):
    attempts: list[AttemptIn] = Field(default_factory=list, max_length=200)
    effort: list[EffortIn] = Field(default_factory=list, max_length=50)
    reflections: list[ReflectionIn] = Field(default_factory=list, max_length=50)
    results: list[SectionResultIn] = Field(default_factory=list, max_length=50)


# --- Progres (beranda) ------------------------------------------------------

class ScoreOut(BaseModel):
    score: float
    max_score: float
    completed_at: datetime | None = None


class SectionProgressOut(BaseModel):
    section_id: str
    done: bool
    times_completed: int
    last: ScoreOut | None = None  # skor penyelesaian terakhir (None untuk bagian materi)
    best: ScoreOut | None = None  # persentase tertinggi
    last_completed_at: datetime | None = None
    # Pembukaan bertahap (app/progression.py): bagian terkunci tidak bisa dikerjakan
    unlocked: bool = True
    status: Literal["locked", "open", "done"] = "open"


class ProgressOut(BaseModel):
    sections: list[SectionProgressOut]


class PartOut(BaseModel):
    """Nilai diperoleh / maksimal untuk satu bagian rekap (pembulatan 2 angka di belakang koma)."""

    score: float
    max_score: float
    items: int = 0  # banyak soal
    full: int = 0  # benar tanpa kesalahan
    half: int = 0  # benar setelah diperbaiki (½ bobot)
    zero: int = 0  # tidak mendapat nilai


class ActivitySummaryOut(PartOut):
    section_id: str
    title: str
    support: str
    done: bool
    legacy: bool = False  # catatan lama tanpa rincian per soal
    topics: dict[str, PartOut]


class TestsSummaryOut(BaseModel):
    pre: ScoreOut | None = None
    post: ScoreOut | None = None


class SummaryOut(BaseModel):
    """Rekap hasil akhir belajar (GET /api/progress/summary, ADR-025)."""

    complete: bool  # semua bagian wajib selesai
    missing: list[str]  # ID bagian yang belum selesai
    activities: list[ActivitySummaryOut]
    topics: dict[str, PartOut]  # busur, juring
    total: PartOut
    tests: TestsSummaryOut  # Uji Awal/Akhir terpisah, tidak dijumlahkan ke total latihan


class RejectedResultOut(BaseModel):
    """Hasil bagian yang tidak dicatat. reason: section_locked | incomplete | use_mltest_submit."""

    id: uuid.UUID
    section_id: str
    reason: str
    missing: list[str] = []


class RecordsOut(BaseModel):
    inserted: int
    rejected: list[RejectedResultOut] = []  # hanya muncul di respons bila ada yang ditolak


# --- Asisten belajar AI (app/routers/tutor.py) --------------------------------

TUTOR_MAX_MESSAGES = 20  # riwayat yang dikirim ulang dari HP (percakapan tidak disimpan di server)
TUTOR_MAX_USER_CHARS = 800
TUTOR_MAX_ASSISTANT_CHARS = 4_000
TUTOR_MAX_TOTAL_CHARS = 16_000
_CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


class TutorMessageIn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=TUTOR_MAX_ASSISTANT_CHARS)

    @field_validator("content")
    @classmethod
    def _clean(cls, v: str) -> str:
        v = _CONTROL_CHARS.sub("", v).strip()
        if not v:
            raise ValueError("Pesan kosong")
        return v

    @model_validator(mode="after")
    def _user_limit(self) -> TutorMessageIn:
        if self.role == "user" and len(self.content) > TUTOR_MAX_USER_CHARS:
            raise ValueError(f"Pesan siswa maksimal {TUTOR_MAX_USER_CHARS} karakter")
        return self


class TutorAnswerIn(BaseModel):
    """Jawaban terakhir siswa pada soal ini (dari layar latihan di HP)."""

    value: str | None = Field(default=None, max_length=64)
    unit: str | None = Field(default=None, max_length=8)
    correct: bool | None = None
    misconception_id: str | None = Field(default=None, max_length=48)


class TutorContextIn(BaseModel):
    """Konteks belajar. Isi soal TIDAK dikirim dari HP: server mengambilnya dari folder content/."""

    section_id: str = Field(max_length=32)
    item_id: str | None = Field(default=None, max_length=16)  # P01… (latihan) atau WE1… (contoh soal)
    wrong_attempts: int = Field(default=0, ge=0, le=100)
    hints_opened: int = Field(default=0, ge=0, le=3)
    last_answer: TutorAnswerIn | None = None


class TutorChatIn(BaseModel):
    context: TutorContextIn
    messages: list[TutorMessageIn] = Field(min_length=1, max_length=TUTOR_MAX_MESSAGES)

    @model_validator(mode="after")
    def _shape(self) -> TutorChatIn:
        if self.messages[-1].role != "user":
            raise ValueError("Pesan terakhir harus dari siswa")
        if sum(len(m.content) for m in self.messages) > TUTOR_MAX_TOTAL_CHARS:
            raise ValueError("Percakapan terlalu panjang. Mulai percakapan baru.")
        return self


class TutorChatOut(BaseModel):
    reply: str
    stage: str | None = None  # id tahap pendampingan (content/tutor.json) bila dikenali


class TutorStatusOut(BaseModel):
    enabled: bool
    disabled_kinds: list[str]
