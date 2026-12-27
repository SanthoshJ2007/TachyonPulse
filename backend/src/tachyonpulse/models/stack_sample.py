"""Aggregated stack observations persisted for a profiling session."""

from __future__ import annotations

from __future__ import annotations

from typing import TYPE_CHECKING
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import BigInteger, Float, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base

if TYPE_CHECKING:
    from .session import ProfilingSession


class StackSample(Base):
    """Sample count and sample-derived time estimate for one unique stack path."""

    __tablename__ = "stack_samples"
    __table_args__ = (
        UniqueConstraint("session_id", "stack_key", name="uq_stack_samples_session_key"),
        Index("ix_stack_samples_session_samples", "session_id", "sample_count"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiling_sessions.id", ondelete="CASCADE"),
        nullable=False,
    )
    stack_key: Mapped[str] = mapped_column(String(64), nullable=False)
    stack_text: Mapped[str] = mapped_column(Text, nullable=False)
    sample_count: Mapped[int] = mapped_column(BigInteger, nullable=False)
    estimated_time_seconds: Mapped[float] = mapped_column(Float, nullable=False)

    session: Mapped[ProfilingSession] = relationship(back_populates="stack_samples")
