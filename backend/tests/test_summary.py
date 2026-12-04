"""Rekap nilai per materi & halaman Hasil Akhir Belajar (ADR-025): GET /api/progress/summary."""

import uuid
from datetime import UTC, datetime, timedelta

from app.content import problems_by_id, sections
from app.models import MlTest, SectionResult
from app.scoring import item_credit

from .conftest import bearer, complete_before, login

PRACTICE = {s["id"]: s for s in sections() if s["kind"] == "practice"}
T0 = datetime(2026, 12, 1, 8, 0, tzinfo=UTC)


def items_v2(section_id, outcome=None):
    """details.items format baru; outcome: {pid: 'full'|'half'|'zero'} (default semua 'full')."""
    out = {}
    for pid in PRACTICE[section_id]["items"]:
        kind = (outcome or {}).get(pid, "full")
        out[pid] = {
            "topic": problems_by_id()[pid]["topic"],
            "correct": kind != "zero",
            "first_try": kind == "full",
            "hints": 0,
            "credit": {"full": 1, "half": 0.5, "zero": 0}[kind],
        }
    return out


def add_result(db_factory, section_id, details, score=100, max_score=100, code="S01", at=T0):
    with db_factory() as db:
        db.add(SectionResult(id=uuid.uuid4(), student_code=code, section_id=section_id, score=score,
                             max_score=max_score, details=details, completed_at=at))
        db.commit()


def complete_all(db_factory, code="S01", pre=10, post=14):
    """Semua bagian non-latihan selesai + Uji Awal/Akhir tercatat."""
    with db_factory() as db:
        for s in sections():
            if s["kind"] == "mltest":
                db.add(MlTest(student_code=code, kind=s["testKind"], item_id="T1", ml_process="reasoning",
                              score=pre if s["testKind"] == "pre" else post, max_score=24))
            elif s["kind"] != "practice":
                db.add(SectionResult(id=uuid.uuid4(), student_code=code, section_id=s["id"], completed_at=T0))
        db.commit()


def summary(client, headers):
    r = client.get("/api/progress/summary", headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


# --- Aturan kredit ------------------------------------------------------------------------------


def test_item_credit_rules():
    full = {"correct": True, "first_try": True}
    half = {"correct": True, "first_try": False}
    wrong = {"correct": False, "first_try": False}
    assert [item_credit(full, s) for s in ("guided", "independent", "literacy")] == [1, 1, 1]
    assert item_credit(half, "guided") == item_credit(half, "literacy") == 0.5
    assert item_credit(half, "independent") == 0  # mandiri: tanpa nilai revisi
    assert item_credit(wrong, "guided") == 0
    assert item_credit(None, "guided") == 0
    # Format lama (tanpa "correct"): alur lama hanya mencatat soal yang akhirnya benar
    assert item_credit({"first_try": False, "hints": 2}, "guided") == 0.5


# --- Rekap ----------------------------------------------------------------------------------------


def test_maxima_follow_real_content(client, auth, db_factory):
    """Bobot 100/n per aktivitas; materi dari topic tiap soal: busur 137,5 · juring 162,5 · total 300."""
    complete_all(db_factory)
    for sid in PRACTICE:
        add_result(db_factory, sid, {"scoring": 2, "items": items_v2(sid)})
    s = summary(client, auth)
    assert s["complete"] is True and s["missing"] == []
    assert s["total"] == {"score": 300.0, "max_score": 300.0, "items": 18, "full": 18, "half": 0, "zero": 0}
    assert s["topics"]["busur"]["max_score"] == 137.5
    assert s["topics"]["juring"]["max_score"] == 162.5
    by = {a["section_id"]: a for a in s["activities"]}
    assert by["guided"]["topics"]["busur"]["max_score"] == 50.0  # nomor 1–3
    assert by["guided"]["topics"]["juring"]["max_score"] == 50.0  # nomor 4–6
    assert by["guided"]["score"] == 100.0  # tepat 100, bukan 100,02
    assert by["independent"]["topics"]["busur"]["max_score"] == 50.0
    assert by["literacy"]["topics"]["busur"]["max_score"] == 37.5
    assert by["literacy"]["topics"]["juring"]["max_score"] == 62.5
    assert s["tests"] == {
        "pre": {"score": 10.0, "max_score": 24.0, "completed_at": None},
        "post": {"score": 14.0, "max_score": 24.0, "completed_at": None},
    }


def test_partial_credit_and_exact_decimals(client, auth, db_factory):
    complete_all(db_factory)
    add_result(db_factory, "guided", {"scoring": 2, "items": items_v2("guided", {"P06": "half"})}, score=91.67)
    add_result(db_factory, "independent", {"scoring": 2, "items": items_v2("independent", {"P11": "zero"})}, score=75)
    add_result(db_factory, "literacy", {"scoring": 2, "items": items_v2("literacy", {"P07": "half", "P17": "half"})},
               score=87.5)
    s = summary(client, auth)
    by = {a["section_id"]: a for a in s["activities"]}
    assert by["guided"]["score"] == 91.67  # (5 + ½)/6 × 100
    assert by["guided"]["topics"]["juring"]["score"] == 41.67  # P06 ½
    assert by["guided"]["topics"]["busur"]["score"] == 50.0
    assert by["independent"]["score"] == 75.0 and by["independent"]["zero"] == 1
    assert by["independent"]["topics"]["busur"]["score"] == 25.0  # P11 busur salah
    assert by["literacy"]["score"] == 87.5
    assert by["literacy"]["half"] == 2
    # Total dari pecahan eksak: 91,666… + 75 + 87,5 = 254,1666… → 254,17
    assert s["total"]["score"] == 254.17
    # Busur: 50 (terbimbing) + 25 (mandiri, P11 salah) + 31,25 (P08, P10 penuh; P17 ½) = 106,25
    assert s["topics"]["busur"]["score"] == 106.25
    # Juring: 41,666… (P06 ½) + 50 + 56,25 (P07 ½) = 147,9166… → 147,92
    assert s["topics"]["juring"]["score"] == 147.92


def test_latest_attempt_is_used(client, auth, db_factory):
    complete_all(db_factory)
    add_result(db_factory, "guided", {"scoring": 2, "items": items_v2("guided")}, at=T0)
    later = items_v2("guided", {p: "half" for p in PRACTICE["guided"]["items"]})
    add_result(db_factory, "guided", {"scoring": 2, "items": later}, score=50, at=T0 + timedelta(hours=1))
    by = {a["section_id"]: a for a in summary(client, auth)["activities"]}
    assert by["guided"]["score"] == 50.0


def test_old_records_still_readable(client, auth, db_factory):
    """Catatan sebelum ADR-025: {first_try, hints} per soal, atau tanpa rincian sama sekali."""
    complete_all(db_factory)
    old_items = {pid: {"first_try": pid != "P02", "hints": 0} for pid in PRACTICE["guided"]["items"]}
    add_result(db_factory, "guided", {"first_try": 5, "hints": 1, "items": old_items}, score=5, max_score=6)
    old_ind = {pid: {"first_try": pid != "P12", "hints": 0} for pid in PRACTICE["independent"]["items"]}
    add_result(db_factory, "independent", {"items": old_ind}, score=3, max_score=4)
    add_result(db_factory, "literacy", {"first_try": 4, "hints": 2}, score=4, max_score=8)  # tanpa items
    s = summary(client, auth)
    by = {a["section_id"]: a for a in s["activities"]}
    assert by["guided"]["score"] == 91.67 and by["guided"]["half"] == 1
    assert by["independent"]["score"] == 75.0 and by["independent"]["zero"] == 1
    assert by["literacy"]["legacy"] is True and by["literacy"]["score"] == 50.0
    assert by["literacy"]["topics"]["busur"]["max_score"] == 37.5
    assert by["literacy"]["topics"]["busur"]["score"] == 18.75  # proporsional
    assert s["complete"] is True


def test_incomplete_lists_missing_sections(client, auth, db_factory):
    complete_before(db_factory, "independent")
    add_result(db_factory, "guided", {"scoring": 2, "items": items_v2("guided")})
    s = summary(client, auth)
    assert s["complete"] is False
    assert s["missing"] == ["independent", "literacy", "reflection", "posttest"]
    by = {a["section_id"]: a for a in s["activities"]}
    assert by["independent"]["done"] is False and by["independent"]["score"] == 0
    assert s["tests"]["post"] is None


def test_summary_is_private_per_student(client, db_factory):
    complete_all(db_factory, code="S01")
    add_result(db_factory, "guided", {"scoring": 2, "items": items_v2("guided")}, code="S01")
    s02 = bearer(login(client, "8a-2026-s02", "rahasia-s02"))
    s = summary(client, s02)
    assert s["complete"] is False
    assert s["total"]["score"] == 0
    assert s["tests"] == {"pre": None, "post": None}


def test_summary_requires_login(client):
    assert client.get("/api/progress/summary").status_code == 401


def test_end_to_end_via_records_api(client, auth, db_factory):
    """Hasil v2 yang dikirim HP lewat /api/records terbaca di rekap; endpoint lama tidak berubah."""
    complete_before(db_factory, "guided")
    at = "2026-12-01T08:05:00Z"
    attempts = [
        {"id": str(uuid.uuid4()), "problem_id": pid, "section_id": "guided", "correct": True, "created_at": at}
        for pid in PRACTICE["guided"]["items"]
    ]
    details = {"scoring": 2, "hints": 0, "full": 5, "half": 1, "zero": 0,
               "items": items_v2("guided", {"P01": "half"})}
    body = {"attempts": attempts, "results": [{
        "id": str(uuid.uuid4()), "section_id": "guided", "score": 91.67, "max_score": 100, "details": details,
        "started_at": "2026-12-01T08:00:00Z", "completed_at": "2026-12-01T08:10:00Z"}]}
    r = client.post("/api/records", json=body, headers=auth)
    assert r.status_code == 200 and r.json() == {"inserted": 7}
    g = next(x for x in client.get("/api/progress", headers=auth).json()["sections"] if x["section_id"] == "guided")
    assert g["done"] is True and g["last"]["score"] == 91.67 and g["last"]["max_score"] == 100
    by = {a["section_id"]: a for a in summary(client, auth)["activities"]}
    assert by["guided"]["topics"]["busur"]["score"] == 41.67  # P01 busur ½
