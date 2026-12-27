"""Health endpoints used by local tooling and deployment probes."""

import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from ...database import get_db

logger = logging.getLogger(__name__)
router = APIRouter()
DatabaseSession = Annotated[Session, Depends(get_db)]


@router.get("/live", summary="Check whether the API process is alive")
def liveness() -> dict[str, str]:
    """Report process liveness without depending on external services."""

    return {"status": "ok", "service": "tachyonpulse-api"}


@router.get("/ready", summary="Check whether the API can access its database")
def readiness(db: DatabaseSession) -> dict[str, str]:
    """Report readiness only when the configured database accepts a simple query."""

    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        logger.exception("Database readiness check failed")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable",
        ) from exc
    return {"status": "ok", "database": "reachable"}
