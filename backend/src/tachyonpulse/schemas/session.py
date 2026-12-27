"""HTTP schemas for profiling sessions and results."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from ..models.session import ProfilingStatus


class ProfilingSessionCreate(BaseModel):
    """Data required to create a profiling session record."""

    name: str = Field(min_length=1, max_length=120)

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        """Strip whitespace and reject names that are empty after normalization."""

        normalized = value.strip()
        if not normalized:
            raise ValueError("Session name must contain at least one non-whitespace character")
        return normalized


class ProfilingRunRequest(BaseModel):
    """Bounded options for one local Tachyon script capture."""

    target_script: str = Field(min_length=1, max_length=255)
    duration_seconds: int = Field(ge=1, le=60)
    sampling_rate_hz: int = Field(ge=1, le=10000)

    @field_validator("target_script")
    @classmethod
    def normalize_target(cls, value: str) -> str:
        """Reject empty or whitespace-padded script paths."""

        normalized = value.strip()
        if not normalized or "\x00" in normalized:
            raise ValueError("target_script must be a non-empty relative Python path")
        return normalized


class ProfilingSessionRead(BaseModel):
    """Public representation of a profiling session."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    status: ProfilingStatus
    created_at: datetime
    updated_at: datetime
    started_at: datetime | None
    finished_at: datetime | None
    error_message: str | None
    target_script: str | None
    duration_seconds: int | None
    sampling_rate_hz: int | None
    profiler_pid: int | None
    profiler_exit_code: int | None
    sample_count: int
    stack_count: int


class StackSampleRead(BaseModel):
    """A single aggregated stack with sample-derived time."""

    stack_key: str
    frames: list[str]
    sample_count: int
    estimated_time_seconds: float


class ProfilingResultsRead(BaseModel):
    """Stack aggregates produced by one completed profiling capture."""

    session_id: UUID
    sampling_rate_hz: int
    total_samples: int
    total_estimated_time_seconds: float
    stacks: list[StackSampleRead]
