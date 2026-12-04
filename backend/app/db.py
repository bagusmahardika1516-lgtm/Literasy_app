"""Koneksi database (SQLAlchemy 2.x)."""

from collections.abc import Iterator
from typing import Any

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import get_settings


class Base(DeclarativeBase):
    pass


def normalize_database_url(url: str) -> str:
    """String koneksi dari dasbor Supabase berbentuk `postgresql://…`; SQLAlchemy akan mencari psycopg2
    (tidak terpasang). Arahkan ke driver psycopg 3 yang ada di requirements.txt."""
    url = url.strip()
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix) :]
    return url


def engine_kwargs(url: str) -> dict[str, Any]:
    settings = get_settings()
    kwargs: dict[str, Any] = {"pool_pre_ping": True}
    if url.startswith("sqlite"):
        kwargs["connect_args"] = {"check_same_thread": False}
    elif url.startswith("postgresql"):
        kwargs.update(
            pool_size=settings.db_pool_size,
            max_overflow=settings.db_max_overflow,
            pool_recycle=300,  # pooler Supabase memutus koneksi menganggur
            # Pooler mode transaksi Supabase (port 6543) tidak mendukung prepared statement;
            # tetap aman untuk mode sesi (5432) dan koneksi langsung.
            connect_args={"prepare_threshold": None, "connect_timeout": 10},
        )
    return kwargs


def _make_engine(url: str):
    url = normalize_database_url(url)
    return create_engine(url, **engine_kwargs(url))


engine = _make_engine(get_settings().database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
