"""Tests for the documented Tachyon collapsed-stack format."""

import pytest

from tachyonpulse.profiling.collapsed import (
    CollapsedStackParseError,
    estimate_sampled_seconds,
    parse_collapsed_stacks,
)


DOCUMENTED_SAMPLE = """\
main;process_data;parse_json;decode_utf8 42
main;process_data;parse_json 156
main;handle_request;send_response 89
"""


def test_parse_documented_collapsed_stack_output() -> None:
    profile = parse_collapsed_stacks(DOCUMENTED_SAMPLE)

    assert len(profile.stacks) == 3
    assert profile.total_samples == 287
    assert profile.stacks[0].frames == (
        "main",
        "process_data",
        "parse_json",
        "decode_utf8",
    )
    assert profile.stacks[0].sample_count == 42


def test_duplicate_stack_paths_are_aggregated() -> None:
    profile = parse_collapsed_stacks(
        "main;handle 12\nmain;other 5\nmain;handle 8\n"
    )

    assert profile.total_samples == 25
    assert [(stack.frames, stack.sample_count) for stack in profile.stacks] == [
        (("main", "handle"), 20),
        (("main", "other"), 5),
    ]


def test_blank_output_is_an_empty_profile() -> None:
    profile = parse_collapsed_stacks("\n  \n")

    assert profile.is_empty
    assert profile.total_samples == 0


@pytest.mark.parametrize(
    ("output", "message"),
    [
        ("main;function\n", "expected"),
        ("main;function nope\n", "integer"),
        ("main;function 0\n", "greater than zero"),
        ("main;function -4\n", "greater than zero"),
        ("main;;function 5\n", "empty frame"),
        (";function 5\n", "empty frame"),
        ("main;function 1.5\n", "integer"),
    ],
)
def test_malformed_non_empty_line_is_rejected(output: str, message: str) -> None:
    with pytest.raises(CollapsedStackParseError, match=message):
        parse_collapsed_stacks(output)


def test_error_reports_line_number() -> None:
    with pytest.raises(CollapsedStackParseError, match="Line 2"):
        parse_collapsed_stacks("main;ok 4\nnot-a-valid-line\n")


def test_non_string_input_is_rejected() -> None:
    with pytest.raises(TypeError, match="must be a string"):
        parse_collapsed_stacks(None)  # type: ignore[arg-type]


def test_estimated_sampled_time_is_explicitly_sample_derived() -> None:
    assert estimate_sampled_seconds(sample_count=120, sampling_rate_hz=200) == 0.6


@pytest.mark.parametrize(
    ("sample_count", "sampling_rate_hz"),
    [(-1, 1000), (1, 0), (1, -10)],
)
def test_estimated_time_rejects_invalid_inputs(
    sample_count: int,
    sampling_rate_hz: int,
) -> None:
    with pytest.raises(ValueError):
        estimate_sampled_seconds(sample_count, sampling_rate_hz)
