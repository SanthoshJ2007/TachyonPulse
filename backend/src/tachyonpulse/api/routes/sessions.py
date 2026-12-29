"""Profiling session and execution endpoints."""

import asyncio
import logging
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from ...database import get_db
from ...models.session import ProfilingSession, ProfilingStatus
from ...profiling.runner import (
    InvalidProfilingTargetError,
    ProfilingExecutionError,
    ProfilingTimeoutError,
    TachyonRunner,
)
from ...schemas.session import (
    ProfilingResultsRead,
    ProfilingRunRequest,
    ProfilingSessionCreate,
    ProfilingSessionRead,
    StackSampleRead,
)
from ...services.profiling import ProfilingService
from ...services.sessions import SessionService
from ..dependencies import get_profiling_service, get_tachyon_runner

logger = logging.getLogger(__name__)
router = APIRouter()
service = SessionService()
DatabaseSession = Annotated[Session, Depends(get_db)]
RunnerDependency = Annotated[TachyonRunner, Depends(get_tachyon_runner)]
ProfilingServiceDependency = Annotated[ProfilingService, Depends(get_profiling_service)]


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


@router.post(
    "/{session_id}/run",
    response_model=ProfilingSessionRead,
    summary="Run Tachyon and persist collapsed-stack aggregates",
)
async def run_session(
    session_id: UUID,
    payload: ProfilingRunRequest,
    runner: RunnerDependency,
    profiling_service: ProfilingServiceDependency,
) -> ProfilingSession:
    """Execute one bounded local profiling capture for a newly created session."""

    existing = await run_in_threadpool(profiling_service.get, session_id)
    if existing is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profiling session not found",
        )
    if existing.status != ProfilingStatus.CREATED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only a newly created session can be run",
        )

    claimed = await run_in_threadpool(
        profiling_service.claim_for_run,
        session_id,
        target_script=payload.target_script,
        duration_seconds=payload.duration_seconds,
        sampling_rate_hz=payload.sampling_rate_hz,
    )
    if not claimed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Profiling session is no longer available to run",
        )

    try:
        capture = await runner.run(
            session_id=session_id,
            target_script=payload.target_script,
            duration_seconds=payload.duration_seconds,
            sampling_rate_hz=payload.sampling_rate_hz,
        )
    except InvalidProfilingTargetError as exc:
        await run_in_threadpool(
            profiling_service.fail,
            session_id,
            message=str(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc
    except ProfilingTimeoutError as exc:
        await run_in_threadpool(
            profiling_service.fail,
            session_id,
            message=str(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail=str(exc),
        ) from exc
    except ProfilingExecutionError as exc:
        await run_in_threadpool(
            profiling_service.fail,
            session_id,
            message=str(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Tachyon profiling process failed",
        ) from exc
    except asyncio.CancelledError:
        await asyncio.shield(
            run_in_threadpool(
                profiling_service.fail,
                session_id,
                message="Profiling request was cancelled",
                cancelled=True,
            )
        )
        raise
    except Exception as exc:
        logger.exception("Unexpected error while running profiling session %s", session_id)
        await run_in_threadpool(
            profiling_service.fail,
            session_id,
            message="Unexpected profiling execution error",
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Profiling execution failed unexpectedly",
        ) from exc

    try:
        return await run_in_threadpool(
            profiling_service.complete,
            session_id,
            profile=capture.profile,
            target_script=payload.target_script,
            duration_seconds=payload.duration_seconds,
            sampling_rate_hz=payload.sampling_rate_hz,
            profiler_pid=capture.process_id,
            profiler_exit_code=capture.exit_code,
            output_filename=capture.output_path.name,
        )
    except Exception as exc:
        logger.exception("Could not persist profiling results for session %s", session_id)
        await run_in_threadpool(
            profiling_service.fail,
            session_id,
            message="Profiler completed but result persistence failed",
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Profiling completed but results could not be persisted",
        ) from exc


@router.get(
    "/{session_id}/results",
    response_model=ProfilingResultsRead,
    summary="Get aggregated stack results",
)
async def get_session_results(
    session_id: UUID,
    profiling_service: ProfilingServiceDependency,
) -> ProfilingResultsRead:
    """Return persisted stack aggregates only after a successful profiling run."""

    result = await run_in_threadpool(profiling_service.get_results, session_id)
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profiling session not found",
        )

    session, stacks = result
    if session.status != ProfilingStatus.COMPLETED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Profiling results are not available for this session",
        )
    if session.sampling_rate_hz is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The session does not contain a valid sampling rate",
        )

    response_stacks = [
        StackSampleRead(
            stack_key=stack.stack_key,
            frames=stack.stack_text.split(";"),
            sample_count=stack.sample_count,
            estimated_time_seconds=stack.estimated_time_seconds,
        )
        for stack in stacks
    ]
    return ProfilingResultsRead(
        session_id=session.id,
        sampling_rate_hz=session.sampling_rate_hz,
        total_samples=session.sample_count,
        total_estimated_time_seconds=sum(
            stack.estimated_time_seconds for stack in response_stacks
        ),
        stacks=response_stacks,
    )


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
