"""Application use cases for profiling sessions."""

from uuid import UUID

from sqlalchemy.orm import Session

from ..models.session import ProfilingSession
from ..repositories.sessions import SessionRepository


class SessionService:
    """Coordinate session-related application behavior."""

    def __init__(self, repository: type[SessionRepository] = SessionRepository) -> None:
        self.repository = repository

    def create(self, db: Session, *, name: str) -> ProfilingSession:
        return self.repository.create(db, name=name)

    def get(self, db: Session, session_id: UUID) -> ProfilingSession | None:
        return self.repository.get(db, session_id)

    def list(self, db: Session, *, limit: int, offset: int) -> list[ProfilingSession]:
        return self.repository.list(db, limit=limit, offset=offset)
