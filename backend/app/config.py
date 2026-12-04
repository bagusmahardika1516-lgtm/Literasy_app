"""Konfigurasi dari variabel lingkungan / file .env (lihat .env.example)."""

from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Produksi: postgresql+psycopg://user:pass@host:5432/db (Supabase/Neon).
    # Pengembangan lokal tanpa Postgres: SQLite.
    database_url: str = "sqlite:///./literasy_dev.db"
    # Pool koneksi Postgres per instance. Serverless (Vercel): kecil, karena tiap instance punya pool sendiri
    # dan pooler Supabase membatasi jumlah klien.
    db_pool_size: int = 3
    db_max_overflow: int = 5
    # Produksi di Vercel: frontend & API satu domain (vercel.json), jadi CORS hanya perlu untuk dev lokal.
    # IP jaringan lokal tidak ditulis di sini — HP di Wi-Fi yang sama memakai proxy Vite (same-origin).
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    content_dir: Path = ROOT_DIR / "content"
    create_tables_on_startup: bool = True  # matikan di produksi setelah migrasi Alembic tersedia
    docs_enabled: bool = True  # /docs & /openapi.json — set false di produksi
    # True hanya bila backend berada di balik proxy tepercaya yang MENIMPA X-Forwarded-For (Vercel).
    # api/index.py menyalakannya otomatis. Jangan nyalakan bila server bisa diakses langsung.
    trust_proxy_headers: bool = False

    # Sesi login (token Bearer acak, hanya hash-nya yang disimpan di database)
    session_ttl_days: int = 30  # diperpanjang otomatis setiap kali dipakai
    session_touch_seconds: int = 60  # jeda minimum memperbarui last_seen_at

    # Pembatasan percobaan login (anti tebak password)
    login_window_minutes: int = 15
    login_max_failures_per_user: int = 5
    login_max_failures_per_ip: int = 30

    # Asisten belajar AI (DeepSeek). Kunci HANYA dari variabel lingkungan DEEPSEEK_API_KEY / backend/.env.
    # Kosong = fitur asisten nonaktif (endpoint menjawab 503 tutor_not_configured).
    deepseek_api_key: SecretStr | None = None
    deepseek_base_url: str = "https://api.deepseek.com"
    deepseek_model: str = "deepseek-chat"
    deepseek_timeout_seconds: float = 25.0
    deepseek_max_tokens: int = 600
    deepseek_temperature: float = 0.4
    # Pembatasan pemakaian per siswa (di memori proses; lihat app/tutor/ratelimit.py)
    tutor_max_per_minute: int = 6
    tutor_max_per_day: int = 80

    @property
    def tutor_enabled(self) -> bool:
        return bool(self.deepseek_api_key and self.deepseek_api_key.get_secret_value().strip())

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
