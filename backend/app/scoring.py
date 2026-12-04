"""Penilaian latihan & rekap nilai per materi (ADR-025). Hanya membaca data — tidak mengubah tabel.

Aturan kredit per soal (sama dengan frontend/src/engine/scoring.js):
- guided, literacy : benar tanpa kesalahan → 1; benar setelah salah → ½; tidak benar → 0
- independent      : benar tanpa kesalahan → 1; selain itu → 0 (satu kali menjawab, tanpa revisi)

Setiap bagian latihan bernilai maksimal 100, setiap soal berbobot 100/n. Materi (busur/juring) diambil dari
`topic` tiap soal di content/problems.json, sehingga nilai maksimal per materi mengikuti soal yang benar-benar ada.
Perhitungan memakai pecahan eksak (`Fraction`); pembulatan 2 angka di belakang koma hanya saat dikirim.

Catatan lama (sebelum ADR-025) tetap terbaca:
- details.items tanpa "correct" → soal dianggap akhirnya benar (alur lama tidak bisa lanjut sebelum benar),
  "first_try" menentukan ada/tidaknya kesalahan, lalu aturan kredit di atas diterapkan.
- tanpa details.items sama sekali → nilai dihitung dari score/max_score tersimpan, dibagi ke materi secara
  proporsional terhadap nilai maksimal materi (ditandai legacy=True).
"""

from __future__ import annotations

from fractions import Fraction
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from .content import problems_by_id, sections
from .models import SectionResult
from .progression import completed_sections

TOPICS = ("busur", "juring")
MAX_SECTION_SCORE = Fraction(100)
_HALF = Fraction(1, 2)


def item_credit(item: dict[str, Any] | None, support: str) -> Fraction:
    """Kredit satu soal dari details.items[id] (format baru maupun lama)."""
    if not isinstance(item, dict):
        return Fraction(0)
    correct = bool(item.get("correct", True))  # format lama: hanya tercatat setelah benar
    if not correct:
        return Fraction(0)
    if bool(item.get("first_try")):
        return Fraction(1)
    return Fraction(0) if support == "independent" else _HALF


def _topic_of(problem_id: str) -> str | None:
    topic = problems_by_id().get(problem_id, {}).get("topic")
    return topic if topic in TOPICS else None


def _empty_part() -> dict[str, Any]:
    return {"score": Fraction(0), "max_score": Fraction(0), "items": 0, "full": 0, "half": 0, "zero": 0}


def _add_credit(part: dict[str, Any], credit: Fraction, weight: Fraction) -> None:
    part["score"] += credit * weight
    part["max_score"] += weight
    part["items"] += 1
    key = "full" if credit == 1 else "half" if credit == _HALF else "zero"
    part[key] += 1


def score_activity(section: dict[str, Any], row: SectionResult | None) -> dict[str, Any]:
    """Nilai satu bagian latihan (pengerjaan terakhir) dipecah per materi, dalam pecahan eksak."""
    items: list[str] = section["items"]
    weight = MAX_SECTION_SCORE / len(items) if items else Fraction(0)
    topics = {t: _empty_part() for t in TOPICS}
    total = _empty_part()
    legacy = False

    details = row.details if row is not None and isinstance(row.details, dict) else {}
    recorded = details.get("items") if isinstance(details.get("items"), dict) else None

    if row is not None and recorded is None and row.score is not None and row.max_score:
        # Catatan sangat lama tanpa rincian per soal: pakai rasio nilai tersimpan
        legacy = True
        ratio = Fraction(str(row.score)) / Fraction(str(row.max_score))
        for pid in items:
            topic = _topic_of(pid)
            for part in (total, topics[topic]) if topic else (total,):
                part["score"] += ratio * weight
                part["max_score"] += weight
                part["items"] += 1
    else:
        for pid in items:
            credit = item_credit(recorded.get(pid) if recorded else None, section.get("support", ""))
            topic = _topic_of(pid)
            _add_credit(total, credit, weight)
            if topic:
                _add_credit(topics[topic], credit, weight)

    return {
        "section_id": section["id"],
        "title": section["title"],
        "support": section.get("support", ""),
        "done": row is not None,
        "legacy": legacy,
        **total,
        "topics": topics,
    }


def _rounded(part: dict[str, Any]) -> dict[str, Any]:
    out = dict(part)
    out["score"] = round(float(part["score"]), 2)
    out["max_score"] = round(float(part["max_score"]), 2)
    return out


def build_summary(db: Session, student_code: str) -> dict[str, Any]:
    """Rekap nilai latihan per materi + status selesai, khusus siswa `student_code`."""
    done = completed_sections(db, student_code)
    practice = [s for s in sections() if s["kind"] == "practice"]
    rows = db.scalars(
        select(SectionResult)
        .where(
            SectionResult.student_code == student_code,
            SectionResult.section_id.in_([s["id"] for s in practice]),
        )
        .order_by(SectionResult.completed_at, SectionResult.created_at)
    ).all()
    last: dict[str, SectionResult] = {}
    for r in rows:
        last[r.section_id] = r  # urut waktu → yang terakhir menang (pengerjaan terakhir)

    activities = [score_activity(s, last.get(s["id"])) for s in practice]

    topics = {t: _empty_part() for t in TOPICS}
    total = _empty_part()
    for a in activities:
        for t in TOPICS:
            for key in ("score", "max_score", "items", "full", "half", "zero"):
                topics[t][key] += a["topics"][t][key]
        for key in ("score", "max_score", "items", "full", "half", "zero"):
            total[key] += a[key]

    return {
        "complete": all(s["id"] in done for s in sections()),
        "missing": [s["id"] for s in sections() if s["id"] not in done],
        "activities": [
            {**_rounded(a), "topics": {t: _rounded(p) for t, p in a["topics"].items()}} for a in activities
        ],
        "topics": {t: _rounded(p) for t, p in topics.items()},
        "total": _rounded(total),
    }
