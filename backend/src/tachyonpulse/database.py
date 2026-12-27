"""SQLAlchemy engine and request-scoped session dependency."""

from collections.abc import Iterator

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker

from .config import get_settings


def build_engine(database_url: str) -> Engine:
    """Create an engine without opening a connection until it is first used."""

    connect_args = {"check_same_thread": False} if database_url.startswith("sqlite") else {}
    return create_engine(
        database_url,
        connect_args=connect_args,
        pool_pre_ping=True,
    )


engine = build_engine(get_settings().database_url.get_secret_value())
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_session_factory() -> sessionmaker[Session]:
    """Return the configured session factory for service-owned transactions."""

    return SessionLocal


def get_db() -> Iterator[Session]:
    """Yield one SQLAlchemy session per request and always close it."""

    with SessionLocal() as db:
        yield db
