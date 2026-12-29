"""Persistence operations for profiling sessions."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models.session import ProfilingSession


class SessionRepository:
    """Encapsulate database queries for profiling sessions."""

    @staticmethod
    def create(db: Session, *, name: str) -> ProfilingSession:
        session = ProfilingSession(name=name)
        db.add(session)
        try:
            db.commit()
        except Exception:
            db.rollback()
            raise
        db.refresh(session)
        return session

    @staticmethod
    def get(db: Session, session_id: UUID) -> ProfilingSession | None:
        return db.get(ProfilingSession, session_id)

    @staticmethod
    def list(db: Session, *, limit: int, offset: int) -> list[ProfilingSession]:
        statement = (
            select(ProfilingSession)
            .order_by(ProfilingSession.created_at.desc(), ProfilingSession.id)
            .limit(limit)
            .offset(offset)
        )
        return list(db.scalars(statement).all())
