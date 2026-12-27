"""Dependency providers for profiling endpoints."""

from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session, sessionmaker

from ..config import get_settings
from ..database import get_session_factory
from ..profiling.runner import TachyonRunner
from ..services.profiling import ProfilingService


SessionFactory = Annotated[sessionmaker[Session], Depends(get_session_factory)]


def get_tachyon_runner() -> TachyonRunner:
    """Build a runner from server-controlled directories and timeout settings."""

    settings = get_settings()
    return TachyonRunner(
        target_root=settings.profiling_target_root,
        output_root=settings.profiling_output_root,
        timeout_grace_seconds=settings.profiling_timeout_grace_seconds,
    )


def get_profiling_service(session_factory: SessionFactory) -> ProfilingService:
    """Create a service whose database sessions are owned by worker-thread calls."""

    return ProfilingService(session_factory)
