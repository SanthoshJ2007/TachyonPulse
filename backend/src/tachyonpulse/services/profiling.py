"""Transactional operations for executing profiling sessions."""

from collections.abc import Callable
from datetime import UTC, datetime
from hashlib import sha256
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.orm import Session, sessionmaker

from ..models.session import ProfilingSession, ProfilingStatus
from ..models.stack_sample import StackSample
from ..profiling.collapsed import CollapsedProfile, estimate_sampled_seconds


class ProfilingService:
    """Own database transactions used by the asynchronous profiling route."""

    def __init__(self, session_factory: sessionmaker[Session]) -> None:
        self._session_factory = session_factory

    def get(self, session_id: UUID) -> ProfilingSession | None:
        with self._session_factory() as db:
            return db.get(ProfilingSession, session_id)

    def claim_for_run(
        self,
        session_id: UUID,
        *,
        target_script: str,
        duration_seconds: int,
        sampling_rate_hz: int,
    ) -> bool:
        """Atomically move a created session into running state."""

        now = datetime.now(UTC)
        with self._session_factory() as db:
            result = db.execute(
                update(ProfilingSession)
                .where(
                    ProfilingSession.id == session_id,
                    ProfilingSession.status == ProfilingStatus.CREATED.value,
                )
                .values(
                    status=ProfilingStatus.RUNNING.value,
                    started_at=now,
                    finished_at=None,
                    error_message=None,
                    target_script=target_script,
                    duration_seconds=duration_seconds,
                    sampling_rate_hz=sampling_rate_hz,
                    sample_count=0,
                    stack_count=0,
                    profiler_pid=None,
                    profiler_exit_code=None,
                    output_path=None,
                )
            )
            db.commit()
            return result.rowcount == 1

    def complete(
        self,
        session_id: UUID,
        *,
        profile: CollapsedProfile,
        target_script: str,
        duration_seconds: int,
        sampling_rate_hz: int,
        profiler_pid: int,
        profiler_exit_code: int,
        output_filename: str,
    ) -> ProfilingSession:
        """Persist aggregates and mark the claimed session as completed."""

        with self._session_factory() as db:
            session = db.get(ProfilingSession, session_id)
            if session is None:
                raise LookupError("Profiling session not found")
            if session.status != ProfilingStatus.RUNNING.value:
                raise RuntimeError("Profiling session is no longer in running state")

            session.target_script = target_script
            session.duration_seconds = duration_seconds
            session.sampling_rate_hz = sampling_rate_hz
            session.profiler_pid = profiler_pid
            session.profiler_exit_code = profiler_exit_code
            session.output_path = output_filename
            session.sample_count = profile.total_samples
            session.stack_count = len(profile.stacks)
            session.status = ProfilingStatus.COMPLETED.value
            session.finished_at = datetime.now(UTC)
            session.error_message = None

            for stack in profile.stacks:
                stack_text = ";".join(stack.frames)
                stack_key = sha256(stack_text.encode("utf-8")).hexdigest()
                db.add(
                    StackSample(
                        session_id=session_id,
                        stack_key=stack_key,
                        stack_text=stack_text,
                        sample_count=stack.sample_count,
                        estimated_time_seconds=estimate_sampled_seconds(
                            stack.sample_count,
                            sampling_rate_hz,
                        ),
                    )
                )

            db.commit()
            db.refresh(session)
            return session

    def fail(self, session_id: UUID, *, message: str, cancelled: bool = False) -> None:
        """Record an execution failure or cancellation without masking its cause."""

        with self._session_factory() as db:
            session = db.get(ProfilingSession, session_id)
            if session is None or session.status != ProfilingStatus.RUNNING.value:
                return
            session.status = (
                ProfilingStatus.CANCELLED.value if cancelled else ProfilingStatus.FAILED.value
            )
            session.error_message = message[:2000]
            session.finished_at = datetime.now(UTC)
            db.commit()

    def get_results(self, session_id: UUID) -> tuple[ProfilingSession, list[StackSample]] | None:
        """Return a session and its ordered aggregate rows."""

        with self._session_factory() as db:
            session = db.get(ProfilingSession, session_id)
            if session is None:
                return None
            stacks = list(
                db.scalars(
                    select(StackSample)
                    .where(StackSample.session_id == session_id)
                    .order_by(
                        StackSample.sample_count.desc(),
                        StackSample.stack_key.asc(),
                    )
                ).all()
            )
            return session, stacks
