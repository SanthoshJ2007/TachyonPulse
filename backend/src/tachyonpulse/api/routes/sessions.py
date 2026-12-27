"""Profiling session endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ...database import get_db
from ...models.session import ProfilingSession
from ...schemas.session import ProfilingSessionCreate, ProfilingSessionRead
from ...services.sessions import SessionService

router = APIRouter()
service = SessionService()
DatabaseSession = Annotated[Session, Depends(get_db)]


@router.post(
    "",
    response_model=ProfilingSessionRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a profiling session",
)
def create_session(
    payload: ProfilingSessionCreate,
    db: DatabaseSession,
) -> ProfilingSession:
    """Create a session record in the initial created state."""

    return service.create(db, name=payload.name)


@router.get(
    "",
    response_model=list[ProfilingSessionRead],
    summary="List profiling sessions",
)
def list_sessions(
    db: DatabaseSession,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[ProfilingSession]:
    """Return newest sessions first with bounded pagination."""

    return service.list(db, limit=limit, offset=offset)


@router.get(
    "/{session_id}",
    response_model=ProfilingSessionRead,
    summary="Get a profiling session",
)
def get_session(
    session_id: UUID,
    db: DatabaseSession,
) -> ProfilingSession:
    """Retrieve one session or return a standard 404 response."""

    session = service.get(db, session_id)
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profiling session not found",
        )
    return session
