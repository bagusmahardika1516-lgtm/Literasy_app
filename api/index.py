"""Entrypoint Vercel Python Function untuk backend FastAPI (backend/app/main.py).

vercel.json meneruskan semua request /api/* ke fungsi ini; FastAPI tetap menerima path aslinya
(mis. /api/auth/login). Frontend & API berada di satu domain, jadi tidak perlu CORS maupun VITE_API_URL.

Kode backend tidak diduplikasi: folder backend/ ditambahkan ke sys.path, dan content/ di root repo
ikut dibundel lewat `includeFiles` di vercel.json (dibaca oleh backend/app/config.py → ROOT_DIR/content).
"""

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

# Online wajib memakai Supabase PostgreSQL. Tanpa DATABASE_URL, backend akan jatuh ke SQLite lokal di sistem
# file read-only Vercel — lebih baik gagal jelas (terlihat di Vercel → Logs) daripada diam-diam salah.
if os.environ.get("VERCEL") and not os.environ.get("DATABASE_URL", "").startswith("postgres"):
    raise RuntimeError("DATABASE_URL (Supabase PostgreSQL) belum diisi di Vercel → Settings → Environment Variables")

# Vercel menimpa X-Forwarded-For dengan IP asli klien → aman dipakai untuk batas percobaan login.
os.environ.setdefault("TRUST_PROXY_HEADERS", "true")

from app.main import app  # noqa: E402

__all__ = ["app"]
