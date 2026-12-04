"""Konfigurasi deployment (Vercel + Supabase): entrypoint, koneksi DB, IP klien, cache."""

import importlib.util
from pathlib import Path

import pytest
from starlette.requests import Request

from app.config import ROOT_DIR, Settings
from app.db import engine_kwargs, normalize_database_url
from app.routers import auth as auth_router

REPO_ROOT = Path(__file__).resolve().parents[2]


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("postgresql://u:p@h:6543/postgres", "postgresql+psycopg://u:p@h:6543/postgres"),
        ("postgres://u:p@h:5432/postgres", "postgresql+psycopg://u:p@h:5432/postgres"),
        ("postgresql+psycopg://u:p@h/db", "postgresql+psycopg://u:p@h/db"),
        ("  sqlite:///./x.db  ", "sqlite:///./x.db"),
    ],
)
def test_normalize_database_url(raw, expected):
    assert normalize_database_url(raw) == expected


def test_postgres_engine_is_pooler_safe():
    kw = engine_kwargs("postgresql+psycopg://u:p@h:6543/postgres")
    assert kw["connect_args"]["prepare_threshold"] is None  # wajib untuk pooler mode transaksi
    assert kw["pool_pre_ping"] is True
    assert kw["pool_size"] <= 5


def test_sqlite_engine_kwargs_unchanged():
    assert engine_kwargs("sqlite:///./x.db")["connect_args"] == {"check_same_thread": False}


def test_default_cors_has_no_lan_ip():
    origins = Settings(_env_file=None).cors_origin_list
    assert all(o.startswith(("http://localhost", "http://127.0.0.1")) for o in origins)


def _request(headers: dict[str, str], client=("10.0.0.1", 1234)) -> Request:
    raw = [(k.lower().encode(), v.encode()) for k, v in headers.items()]
    return Request({"type": "http", "method": "POST", "path": "/", "headers": raw, "client": client})


def test_client_ip_ignores_forwarded_header_by_default(monkeypatch):
    monkeypatch.setattr(auth_router, "get_settings", lambda: Settings(_env_file=None))
    assert auth_router._client_ip(_request({"X-Forwarded-For": "1.2.3.4"})) == "10.0.0.1"


def test_client_ip_uses_forwarded_header_behind_trusted_proxy(monkeypatch):
    monkeypatch.setattr(auth_router, "get_settings", lambda: Settings(_env_file=None, trust_proxy_headers=True))
    assert auth_router._client_ip(_request({"X-Forwarded-For": "1.2.3.4, 10.0.0.9"})) == "1.2.3.4"
    assert auth_router._client_ip(_request({})) == "10.0.0.1"


def test_api_responses_are_not_cached(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"


def test_content_dir_is_repo_root_content():
    # Di Vercel, backend/app/config.py ada di /var/task/backend/app → content di /var/task/content
    assert ROOT_DIR == REPO_ROOT
    assert (ROOT_DIR / "content" / "problems.json").is_file()


def _load_entrypoint():
    spec = importlib.util.spec_from_file_location("vercel_entry", REPO_ROOT / "api" / "index.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_vercel_entrypoint_exposes_fastapi_app(monkeypatch):
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "false")  # setdefault di entrypoint tidak mengubah env tes
    monkeypatch.delenv("VERCEL", raising=False)
    from app.main import app

    assert _load_entrypoint().app is app


@pytest.mark.parametrize("db_url", [None, "sqlite:///./literasy_dev.db"])
def test_vercel_entrypoint_refuses_non_postgres_database(monkeypatch, db_url):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "false")
    if db_url is None:
        monkeypatch.delenv("DATABASE_URL", raising=False)
    else:
        monkeypatch.setenv("DATABASE_URL", db_url)
    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        _load_entrypoint()


def test_vercel_entrypoint_accepts_supabase_url(monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "false")
    monkeypatch.setenv("DATABASE_URL", "postgresql://u:p@h:6543/postgres")
    assert _load_entrypoint().app is not None
