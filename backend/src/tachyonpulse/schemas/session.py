"""HTTP schemas for profiling sessions."""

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
