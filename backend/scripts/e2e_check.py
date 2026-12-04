"""Uji end-to-end lewat HTTP terhadap Literasy yang sedang berjalan (lokal atau online).

Mode `smoke` (bawaan) TIDAK menulis apa pun ke database: halaman, PWA, health, endpoint publik, proteksi login.
Mode `full` menjalankan perjalanan siswa lengkap (12 bagian) dan MENULIS data — pakai hanya akun uji,
jangan akun siswa sungguhan.

    python -m scripts.e2e_check https://<app>.vercel.app
    E2E_USER_A=... E2E_PASS_A=... E2E_USER_B=... E2E_PASS_B=... \
        python -m scripts.e2e_check https://<app>.vercel.app --full

Username/password hanya dibaca dari variabel lingkungan dan tidak pernah dicetak.
"""

from __future__ import annotations

import argparse
import os
import sys
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx

from app.content import diagnostic_item_ids, example_prompts, game_item_ids, problems_by_id, sections

RESULTS: list[tuple[bool, str]] = []


def check(ok: bool, label: str) -> bool:
    RESULTS.append((ok, label))
    print(f"{'PASS' if ok else 'FAIL'}  {label}")
    return ok


def now(offset_s: int = 0) -> str:
    return (datetime.now(UTC) + timedelta(seconds=offset_s)).isoformat()


def rid() -> str:
    return str(uuid.uuid4())


# --- smoke --------------------------------------------------------------------------------------


def smoke(c: httpx.Client, api_only: bool) -> None:
    h = c.get("/api/health")
    body = h.json() if h.status_code == 200 else {}
    check(h.status_code == 200 and body.get("status") == "ok", "GET /api/health 200")
    check(body.get("database") == "ok", "database terhubung (health.database == ok)")
    check(body.get("problems_loaded") == 18, "folder content/ terbaca di server (18 soal)")
    check(h.headers.get("cache-control") == "no-store", "respons API tidak di-cache (no-store)")

    m = c.get("/api/mltest")
    check(m.status_code == 200 and len(m.json().get("items", [])) == 4, "GET /api/mltest: 4 soal Uji Literasi")
    check("answer" not in m.text, "soal Uji Literasi tanpa kunci jawaban")

    check(c.get("/api/auth/me").status_code == 401, "GET /api/auth/me tanpa token -> 401")
    check(c.get("/api/progress").status_code == 401, "GET /api/progress tanpa token -> 401")
    check(c.get("/api/progress/summary").status_code == 401, "GET /api/progress/summary tanpa token -> 401")
    bad = c.get("/api/progress", headers={"Authorization": "Bearer token-palsu"})
    check(bad.status_code == 401, "token palsu ditolak -> 401")
    check(c.get("/api/tutor/status").status_code == 401, "GET /api/tutor/status tanpa token -> 401")
    check(c.get("/docs").status_code in (404, 200), "/docs dapat dicek")
    if api_only:
        return

    home = c.get("/")
    check(home.status_code == 200 and '<div id="root">' in home.text, "halaman utama (/) termuat")
    deep = c.get("/bagian/explore")
    check(deep.status_code == 200 and '<div id="root">' in deep.text, "refresh di /bagian/explore tidak 404 (SPA)")
    check(c.get("/masuk").status_code == 200, "halaman /masuk termuat")
    mf = c.get("/manifest.webmanifest")
    ok_mf = mf.status_code == 200 and mf.json().get("display") == "standalone"
    check(ok_mf, "manifest PWA valid (display standalone)")
    if ok_mf:
        for icon in mf.json().get("icons", []):
            r = c.get(icon["src"])
            is_image = r.headers.get("content-type", "").startswith("image/")
            check(r.status_code == 200 and is_image, f"ikon {icon['src']}")
    sw = c.get("/sw.js")
    check(sw.status_code == 200 and "javascript" in sw.headers.get("content-type", ""), "service worker /sw.js")
    check("no-store" not in (sw.headers.get("cache-control") or "") and sw.status_code == 200, "sw.js dapat diperbarui")
    check(c.get("/api/tidak-ada").status_code == 404, "path /api tak dikenal -> 404 JSON, bukan index.html")
    check(r"^\/api\/" in sw.text, "service worker tidak melayani /api dari cache (navigateFallbackDenylist)")


# --- full ---------------------------------------------------------------------------------------


def login(c: httpx.Client, user: str, password: str) -> dict[str, str] | None:
    r = c.post("/api/auth/login", json={"username": user, "password": password})
    if r.status_code != 200:
        return None
    return {"Authorization": f"Bearer {r.json()['token']}"}


def progress(c: httpx.Client, auth: dict[str, str]) -> dict[str, dict[str, Any]]:
    return {s["section_id"]: s for s in c.get("/api/progress", headers=auth).json()["sections"]}


def mltest_answers(c: httpx.Client) -> dict[str, dict[str, Any]]:
    def answer(stage: dict[str, Any]) -> Any:
        if stage["type"] == "choice":
            return stage["choices"][0]
        if stage["type"] == "fields":
            return {f["id"]: "1" for f in stage["fields"]}
        return "1" if stage["type"] == "number" else "alasan saya"

    return {it["id"]: {st["id"]: answer(st) for st in it["stages"]} for it in c.get("/api/mltest").json()["items"]}


def section_records(section: dict[str, Any]) -> dict[str, Any]:
    """Catatan yang dikirim HP saat siswa menyelesaikan satu bagian (semua soal dijawab)."""
    sid, kind = section["id"], section["kind"]
    started = now(-60)
    result = {"id": rid(), "section_id": sid, "details": {}, "started_at": started, "completed_at": now()}
    body: dict[str, Any] = {"results": [result]}
    if kind == "diagnostic":
        result["details"] = {"answers": {i: "1" for i in diagnostic_item_ids()}}
    elif kind == "game":
        result["details"] = {"answered": list(game_item_ids())}
    elif kind == "practice":
        body["attempts"] = [
            {"id": rid(), "problem_id": p, "section_id": sid, "correct": True, "answer_value": "1", "hints_used": 1,
             "created_at": now(-30)}
            for p in section["items"]
        ]
        # Format penilaian ADR-025: maks. 100, kredit per soal (semua benar di percobaan pertama)
        items = {p: {"topic": problems_by_id()[p]["topic"], "correct": True, "first_try": True, "hints": 1,
                     "credit": 1} for p in section["items"]}
        n = len(items)
        result.update(score=100, max_score=100,
                      details={"scoring": 2, "hints": n, "full": n, "half": 0, "zero": 0, "items": items})
    elif kind == "examples":
        prompts = [example_prompts().get(e) for e in section["items"]]
        body["reflections"] = [
            {"id": rid(), "prompt_id": p, "choice": "x", "score": 1, "created_at": now(-30)} for p in prompts if p
        ]
    elif kind == "reflection":
        body["reflections"] = [
            {"id": rid(), "prompt_id": section["prompt"], "free_text": "uji", "score": 1, "created_at": now(-30)}
        ]
    if section.get("effortRating"):
        body["effort"] = [{"id": rid(), "section_id": sid, "value": 5, "created_at": now()}]
    return body


def full(c: httpx.Client, a: tuple[str, str], b: tuple[str, str]) -> None:
    auth_a = login(c, *a)
    if not check(auth_a is not None, "login akun uji A"):
        return
    auth_b = login(c, *b)
    if not check(auth_b is not None, "login akun uji B"):
        return
    me = c.get("/api/auth/me", headers=auth_a)
    check(me.status_code == 200 and "password" not in me.text, "GET /api/auth/me (tanpa hash password)")
    check(c.get("/api/tutor/status", headers=auth_a).status_code == 200, "GET /api/tutor/status")

    order = [s["id"] for s in sections()]
    before_b = progress(c, auth_b)
    p = progress(c, auth_a)
    check(p[order[0]]["unlocked"], "Uji Awal selalu terbuka")

    for i, s in enumerate(sections()):
        sid = s["id"]
        p = progress(c, auth_a)
        if not p[sid]["unlocked"]:
            check(False, f"[{i + 1:02d}] {sid} seharusnya sudah terbuka")
            return
        nxt = order[i + 1] if i + 1 < len(order) else None
        if nxt and not p[nxt]["done"]:
            # Mencoba menyelesaikan bagian berikutnya lebih dulu harus ditolak
            early = c.post("/api/records", json=section_records(sections()[i + 1]), headers=auth_a).json()
            if sections()[i + 1]["kind"] != "mltest":
                # `inserted` juga menghitung attempt/skala usaha; yang ditolak adalah hasil bagiannya
                rejected = [r["reason"] for r in early.get("rejected", [])]
                check(rejected == ["section_locked"] and not progress(c, auth_a)[nxt]["done"],
                      f"[{i + 2:02d}] {nxt} ditolak sebelum {sid} selesai")
        if s["kind"] == "mltest":
            r = c.post("/api/mltest/submit", json={"submission_id": rid(), "kind": s["testKind"],
                                                   "answers": mltest_answers(c)}, headers=auth_a)
            ok = r.status_code == 200 and r.json().get("saved_items", 0) > 0
        else:
            r = c.post("/api/records", json=section_records(s), headers=auth_a)
            ok = r.status_code == 200 and not r.json().get("rejected")
        check(ok, f"[{i + 1:02d}] {sid} selesai & tersimpan")
        if nxt:
            check(progress(c, auth_a)[nxt]["unlocked"], f"[{i + 2:02d}] {nxt} terbuka setelah {sid} selesai")

    p = progress(c, auth_a)
    check(all(p[s]["done"] for s in order), "semua 12 bagian berstatus selesai")
    check(p["guided"]["last"] is not None, "skor latihan tersimpan & terbaca di progres")
    st = c.get("/api/mltest/status", headers=auth_a).json()
    check(st.get("pre_done") and st.get("post_done"), "status Uji Awal & Uji Akhir tersimpan")
    check(progress(c, auth_b) == before_b, "progres akun B tidak berubah (data terisolasi)")

    # Hasil Akhir Belajar (ADR-025): rekap busur/juring/keseluruhan, uji awal & akhir terpisah
    sa = c.get("/api/progress/summary", headers=auth_a)
    sj = sa.json() if sa.status_code == 200 else {}
    check(sj.get("complete") is True and sj.get("missing") == [], "rekap hasil akhir: semua bagian wajib selesai")
    check(sj.get("total", {}).get("score") == sj.get("total", {}).get("max_score") == 300.0,
          "rekap keseluruhan 300/300 (bobot 100 per aktivitas)")
    check(sj.get("topics", {}).get("busur", {}).get("max_score") == 137.5
          and sj.get("topics", {}).get("juring", {}).get("max_score") == 162.5, "rekap busur 137,5 · juring 162,5")
    check(sj.get("tests", {}).get("pre") is not None and sj.get("tests", {}).get("post") is not None,
          "rekap memuat Uji Awal & Uji Akhir terpisah")
    sb = c.get("/api/progress/summary", headers=auth_b).json()
    check(sb.get("complete") is False and sb.get("total", {}).get("score") == 0,
          "rekap akun B tidak memuat nilai akun A")

    question = {"role": "user", "content": "Mulai dari mana?"}
    tutor = c.post("/api/tutor/chat", headers=auth_a,
                   json={"context": {"section_id": "guided", "item_id": "P01"}, "messages": [question]})
    enabled = c.get("/api/tutor/status", headers=auth_a).json().get("enabled")
    if enabled:
        check(tutor.status_code == 200 and tutor.json().get("reply"), "asisten AI menjawab")
    else:
        check(tutor.status_code == 503 and tutor.json()["detail"]["code"] == "tutor_not_configured",
              "asisten AI nonaktif dengan aman (503 tutor_not_configured)")

    # Satu sesi aktif per akun: login kedua mencabut token pertama
    auth_a2 = login(c, *a)
    old = c.get("/api/auth/me", headers=auth_a)
    check(old.status_code == 401 and old.json()["detail"]["code"] == "session_replaced",
          "login di perangkat lain mencabut sesi lama (session_replaced)")
    check(c.get("/api/auth/me", headers=auth_a2).status_code == 200, "sesi baru berlaku")
    check(c.post("/api/auth/logout", headers=auth_a2).status_code == 204, "logout 204")
    check(c.get("/api/auth/me", headers=auth_a2).status_code == 401, "token tidak berlaku setelah logout")
    c.post("/api/auth/logout", headers=auth_b)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("base_url")
    ap.add_argument("--full", action="store_true", help="perjalanan siswa lengkap (MENULIS data akun uji)")
    ap.add_argument("--api-only", action="store_true", help="lewati pemeriksaan halaman & PWA")
    args = ap.parse_args()

    with httpx.Client(base_url=args.base_url.rstrip("/"), timeout=60, follow_redirects=True) as c:
        smoke(c, args.api_only)
        if args.full:
            env = [os.environ.get(k) for k in ("E2E_USER_A", "E2E_PASS_A", "E2E_USER_B", "E2E_PASS_B")]
            if not all(env):
                sys.exit("Mode --full butuh E2E_USER_A, E2E_PASS_A, E2E_USER_B, E2E_PASS_B")
            full(c, (env[0], env[1]), (env[2], env[3]))

    failed = [label for ok, label in RESULTS if not ok]
    print(f"\n{len(RESULTS) - len(failed)}/{len(RESULTS)} lulus")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
