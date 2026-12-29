"""Add profiler execution metadata and aggregated stack samples.

Revision ID: 0002_profile_results
Revises: 0001_profiling_sessions
Create Date: 2026-12-27
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002_profile_results"
down_revision: str | None = "0001_profiling_sessions"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("profiling_sessions", sa.Column("target_script", sa.String(255), nullable=True))
    op.add_column("profiling_sessions", sa.Column("duration_seconds", sa.Integer(), nullable=True))
    op.add_column("profiling_sessions", sa.Column("sampling_rate_hz", sa.Integer(), nullable=True))
    op.add_column("profiling_sessions", sa.Column("profiler_pid", sa.Integer(), nullable=True))
    op.add_column(
        "profiling_sessions",
        sa.Column("profiler_exit_code", sa.Integer(), nullable=True),
    )
    op.add_column("profiling_sessions", sa.Column("output_path", sa.Text(), nullable=True))
    op.add_column(
        "profiling_sessions",
        sa.Column("sample_count", sa.BigInteger(), nullable=False, server_default="0"),
    )
    op.add_column(
        "profiling_sessions",
        sa.Column("stack_count", sa.Integer(), nullable=False, server_default="0"),
    )

    op.create_table(
        "stack_samples",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("session_id", sa.Uuid(as_uuid=True, native_uuid=False), nullable=False),
        sa.Column("stack_key", sa.String(length=64), nullable=False),
        sa.Column("stack_text", sa.Text(), nullable=False),
        sa.Column("sample_count", sa.BigInteger(), nullable=False),
        sa.Column("estimated_time_seconds", sa.Float(), nullable=False),
        sa.ForeignKeyConstraint(
            ["session_id"], ["profiling_sessions.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("session_id", "stack_key", name="uq_stack_samples_session_key"),
    )
    op.create_index(
        "ix_stack_samples_session_samples",
        "stack_samples",
        ["session_id", "sample_count"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_stack_samples_session_samples", table_name="stack_samples")
    op.drop_table("stack_samples")
    for column in (
        "stack_count",
        "sample_count",
        "output_path",
        "profiler_exit_code",
        "profiler_pid",
        "sampling_rate_hz",
        "duration_seconds",
        "target_script",
    ):
        op.drop_column("profiling_sessions", column)
