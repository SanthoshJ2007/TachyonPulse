"""Tests for safe execution of real Tachyon sampling captures."""

import asyncio
import sys
from pathlib import Path
from uuid import uuid4

import pytest

from tachyonpulse.profiling.collapsed import parse_collapsed_stacks
from tachyonpulse.profiling.runner import (
    InvalidProfilingTargetError,
    ProfilingExecutionError,
    ProfilingTimeoutError,
    TachyonRunner,
)


def make_runner(tmp_path: Path) -> TachyonRunner:
    target_root = Path(__file__).parent / "fixtures"
    return TachyonRunner(
        target_root=target_root,
        output_root=tmp_path / "captures",
        timeout_grace_seconds=15,
    )


def test_target_must_be_relative_to_configured_root(tmp_path: Path) -> None:
    runner = make_runner(tmp_path)

    with pytest.raises(InvalidProfilingTargetError, match="relative path"):
        runner.resolve_target("../pyproject.toml")

    with pytest.raises(InvalidProfilingTargetError, match="relative path"):
        runner.resolve_target(str(Path(__file__).resolve()))


def test_target_must_be_a_python_file(tmp_path: Path) -> None:
    target_root = tmp_path / "workloads"
    target_root.mkdir()
    (target_root / "notes.txt").write_text("not Python", encoding="utf-8")
    runner = TachyonRunner(target_root, tmp_path / "captures")

    with pytest.raises(InvalidProfilingTargetError, match="Python file"):
        runner.resolve_target("notes.txt")


def test_symlink_cannot_escape_workload_root(tmp_path: Path) -> None:
    target_root = tmp_path / "workloads"
    target_root.mkdir()
    outside = tmp_path / "outside.py"
    outside.write_text("print('outside')", encoding="utf-8")
    (target_root / "escape.py").symlink_to(outside)

    runner = TachyonRunner(target_root, tmp_path / "captures")
    with pytest.raises(InvalidProfilingTargetError, match="inside"):
        runner.resolve_target("escape.py")


def test_build_command_uses_fixed_arguments_without_a_shell(tmp_path: Path) -> None:
    runner = make_runner(tmp_path)
    target = runner.resolve_target("tachyon_cpu_workload.py")
    output = tmp_path / "capture.folded"

    command = runner.build_command(target, output, 2, 300)

    assert command[1:] == [
        "-m",
        "profiling.sampling",
        "run",
        "--duration",
        "2",
        "--sampling-rate",
        "300",
        "--collapsed",
        "--output",
        str(output),
        str(target),
    ]
    assert command[-1] == str(target)


def test_runner_executes_tachyon_and_parses_its_real_output(tmp_path: Path) -> None:
    runner = make_runner(tmp_path)
    session_id = uuid4()

    capture = asyncio.run(
        runner.run(
            session_id=session_id,
            target_script="tachyon_cpu_workload.py",
            duration_seconds=1,
            sampling_rate_hz=250,
        )
    )

    assert capture.process_id > 0
    assert capture.exit_code == 0
    assert capture.output_path.is_file()
    assert capture.profile.total_samples > 0
    assert any(
        "hot_function" in frame
        for stack in capture.profile.stacks
        for frame in stack.frames
    )
    assert parse_collapsed_stacks(
        capture.output_path.read_text(encoding="utf-8")
    ).total_samples == capture.profile.total_samples



class MalformedOutputRunner(TachyonRunner):
    """Return a syntactically successful process with invalid folded output."""

    def build_command(
        self,
        target: Path,
        output_path: Path,
        duration_seconds: int,
        sampling_rate_hz: int,
    ) -> list[str]:
        code = (
            "import pathlib, sys; "
            "pathlib.Path(sys.argv[1]).write_text('main;frame invalid\\\\n', "
            "encoding='utf-8')"
        )
        return [sys.executable, "-c", code, str(output_path)]


class NonZeroExitRunner(TachyonRunner):
    """Simulate a profiler process that emits stderr and exits unsuccessfully."""

    def build_command(
        self,
        target: Path,
        output_path: Path,
        duration_seconds: int,
        sampling_rate_hz: int,
    ) -> list[str]:
        code = "import sys; print('synthetic profiler failure', file=sys.stderr); sys.exit(7)"
        return [sys.executable, "-c", code]


class SleepingRunner(TachyonRunner):
    """Simulate a target process that exceeds the configured execution deadline."""

    def build_command(
        self,
        target: Path,
        output_path: Path,
        duration_seconds: int,
        sampling_rate_hz: int,
    ) -> list[str]:
        return [sys.executable, "-c", "import time; time.sleep(30)"]


def test_malformed_profiler_output_is_rejected_and_removed(tmp_path: Path) -> None:
    runner = MalformedOutputRunner(
        target_root=Path(__file__).parent / "fixtures",
        output_root=tmp_path / "captures",
    )
    session_id = uuid4()

    with pytest.raises(ProfilingExecutionError, match="malformed collapsed-stack output"):
        asyncio.run(
            runner.run(
                session_id=session_id,
                target_script="tachyon_cpu_workload.py",
                duration_seconds=1,
                sampling_rate_hz=250,
            )
        )

    assert not (tmp_path / "captures" / f"{session_id}.folded").exists()
    assert not (tmp_path / "captures" / f"{session_id}.stderr.log").exists()


def test_non_zero_profiler_exit_includes_stderr_and_removes_output(tmp_path: Path) -> None:
    runner = NonZeroExitRunner(
        target_root=Path(__file__).parent / "fixtures",
        output_root=tmp_path / "captures",
    )
    session_id = uuid4()

    with pytest.raises(ProfilingExecutionError, match="code 7: synthetic profiler failure"):
        asyncio.run(
            runner.run(
                session_id=session_id,
                target_script="tachyon_cpu_workload.py",
                duration_seconds=1,
                sampling_rate_hz=250,
            )
        )

    assert not (tmp_path / "captures" / f"{session_id}.folded").exists()
    assert not (tmp_path / "captures" / f"{session_id}.stderr.log").exists()


def test_timeout_terminates_profiler_and_removes_temporary_files(tmp_path: Path) -> None:
    runner = SleepingRunner(
        target_root=Path(__file__).parent / "fixtures",
        output_root=tmp_path / "captures",
        timeout_grace_seconds=1,
    )
    session_id = uuid4()

    with pytest.raises(ProfilingTimeoutError, match="process deadline"):
        asyncio.run(
            runner.run(
                session_id=session_id,
                target_script="tachyon_cpu_workload.py",
                duration_seconds=1,
                sampling_rate_hz=250,
            )
        )

    assert not (tmp_path / "captures" / f"{session_id}.folded").exists()
    assert not (tmp_path / "captures" / f"{session_id}.stderr.log").exists()
