from functools import lru_cache
from pathlib import Path
from typing import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from backend.app.core.config import get_settings
from backend.app.core.exceptions import DependencyUnavailableError
from backend.app.db.base import Base

PROJECT_ROOT = Path(__file__).resolve().parents[3]
FALLBACK_DB_PATH = PROJECT_ROOT / "maritime_fallback.db"


@lru_cache
def get_engine() -> Engine | None:
    url = get_settings().database_url
    if url and url.startswith(("postgresql://", "postgresql+psycopg://", "postgresql+psycopg2://")):
        try:
            pg_engine = create_engine(
                url,
                pool_pre_ping=True,
                pool_recycle=300,
                pool_size=5,
                max_overflow=10,
                connect_args={"connect_timeout": 5},
            )
            with pg_engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return pg_engine
        except Exception:
            # PostgreSQL is unreachable or tenant deleted -> gracefully fall back to local SQLite
            pass
    elif url and url.startswith("sqlite"):
        engine = create_engine(url, connect_args={"check_same_thread": False})
        Base.metadata.create_all(engine)
        return engine

    # Local SQLite fallback
    fallback_url = f"sqlite:///{FALLBACK_DB_PATH.as_posix()}"
    engine = create_engine(fallback_url, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    return engine


def get_session_factory() -> sessionmaker[Session]:
    engine = get_engine()
    if engine is None:
        raise DependencyUnavailableError("Database is not configured", details={"state": "BLOCKED_BY_CONFIGURATION"})
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    with get_session_factory()() as session:
        yield session


def database_status() -> tuple[str, str | None]:
    engine = get_engine()
    if engine is None:
        return "unconfigured", "DATABASE_URL is not set"
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return "connected", None
    except Exception:
        return "unavailable", "Database connection failed"
