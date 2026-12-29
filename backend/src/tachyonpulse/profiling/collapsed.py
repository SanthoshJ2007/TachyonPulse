"""Parser for Tachyon's documented collapsed-stack text format.

Each non-empty input line contains a semicolon-separated stack from root to leaf,
followed by a positive integer sample count.
"""

from dataclasses import dataclass


class CollapsedStackParseError(ValueError):
    """Raised when a non-empty collapsed-stack line is malformed."""


@dataclass(frozen=True, slots=True)
class CollapsedStack:
    """One unique call stack and the number of samples attributed to it."""

    frames: tuple[str, ...]
    sample_count: int

    def __post_init__(self) -> None:
        if not self.frames or any(not frame for frame in self.frames):
            raise ValueError("A collapsed stack must contain non-empty frame names")
        if self.sample_count <= 0:
            raise ValueError("sample_count must be a positive integer")


@dataclass(frozen=True, slots=True)
class CollapsedProfile:
    """Immutable parsed profile containing aggregated unique stacks."""

    stacks: tuple[CollapsedStack, ...]

    @property
    def total_samples(self) -> int:
        """Return the total number of samples across unique stack paths."""

        return sum(stack.sample_count for stack in self.stacks)

    @property
    def is_empty(self) -> bool:
        """Return True when the capture contains no stack samples."""

        return not self.stacks


def parse_collapsed_stacks(output: str) -> CollapsedProfile:
    """Parse Tachyon collapsed-stack output and aggregate duplicate paths.

    Blank lines are ignored. Every other line must contain one stack path and
    a positive integer sample count separated by whitespace. An empty output is
    returned as an empty profile; malformed non-empty output raises a
    line-numbered CollapsedStackParseError.
    """

    if not isinstance(output, str):
        raise TypeError("Collapsed-stack output must be a string")

    aggregated: dict[tuple[str, ...], int] = {}

    for line_number, raw_line in enumerate(output.splitlines(), start=1):
        line = raw_line.strip()
        if not line:
            continue

        try:
            stack_path, raw_count = line.rsplit(maxsplit=1)
        except ValueError as exc:
            raise CollapsedStackParseError(
                f"Line {line_number}: expected '<frame>;<frame> ... <sample_count>'"
            ) from exc

        raw_frames = stack_path.split(";")
        frames = tuple(frame.strip() for frame in raw_frames)
        if not stack_path or any(not frame for frame in frames):
            raise CollapsedStackParseError(
                f"Line {line_number}: stack path contains an empty frame"
            )

        try:
            sample_count = int(raw_count, 10)
        except ValueError as exc:
            raise CollapsedStackParseError(
                f"Line {line_number}: sample count must be a base-10 integer"
            ) from exc

        if sample_count <= 0:
            raise CollapsedStackParseError(
                f"Line {line_number}: sample count must be greater than zero"
            )

        aggregated[frames] = aggregated.get(frames, 0) + sample_count

    stacks = tuple(
        CollapsedStack(frames=frames, sample_count=count)
        for frames, count in aggregated.items()
    )
    return CollapsedProfile(stacks=stacks)


def estimate_sampled_seconds(sample_count: int, sampling_rate_hz: int) -> float:
    """Estimate time represented by samples at the configured sampling rate.

    This is a statistical estimate (sample_count / sampling_rate_hz), not an
    exact measurement of function wall-clock execution time.
    """

    if sample_count < 0:
        raise ValueError("sample_count cannot be negative")
    if sampling_rate_hz <= 0:
        raise ValueError("sampling_rate_hz must be greater than zero")
    return sample_count / sampling_rate_hz
