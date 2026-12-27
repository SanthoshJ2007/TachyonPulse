"""Safe asynchronous launcher for Tachyon's Python sampling CLI."""

import asyncio
import os
import signal
import sys
from dataclasses import dataclass
from pathlib import Path
from uuid import UUID

from .collapsed import CollapsedProfile, CollapsedStackParseError, parse_collapsed_stacks


class InvalidProfilingTargetError(ValueError):
    """Raised when a requested script is outside the configured workload root."""


class ProfilingExecutionError(RuntimeError):
    """Raised when the Tachyon command fails or produces invalid output."""


class ProfilingTimeoutError(TimeoutError):
    """Raised when a profiling command exceeds its wall-clock deadline."""


@dataclass(frozen=True, slots=True)
class ProfilingCapture:
    """A completed Tachyon capture and its parsed stack observations."""

    process_id: int
    exit_code: int
    output_path: Path
    profile: CollapsedProfile


class TachyonRunner:
    """Run Tachyon without a shell and constrain target scripts to one directory."""

    def __init__(
        self,
        target_root: Path,
        output_root: Path,
        timeout_grace_seconds: int = 15,
    ) -> None:
        if timeout_grace_seconds < 1:
            raise ValueError("timeout_grace_seconds must be positive")
        self.target_root = target_root.expanduser().resolve()
        self.output_root = output_root.expanduser().resolve()
        self.timeout_grace_seconds = timeout_grace_seconds

    def resolve_target(self, target_script: str) -> Path:
        """Resolve a relative Python script and reject traversal or symlink escapes."""

        requested = Path(target_script)
        if requested.is_absolute() or not requested.parts or ".." in requested.parts:
            raise InvalidProfilingTargetError("target_script must be a relative path")
        try:
            root = self.target_root.resolve(strict=True)
            target = (root / requested).resolve(strict=True)
        except OSError as exc:
            raise InvalidProfilingTargetError("Profiling target does not exist") from exc

        try:
            target.relative_to(root)
        except ValueError as exc:
            raise InvalidProfilingTargetError(
                "Profiling target must remain inside the configured workload directory"
            ) from exc

        if not target.is_file() or target.suffix.lower() != ".py":
            raise InvalidProfilingTargetError("Profiling target must be a Python file")
        return target

    def build_command(
        self,
        target: Path,
        output_path: Path,
        duration_seconds: int,
        sampling_rate_hz: int,
    ) -> list[str]:
        """Build an argv list; no shell interpolation or user-provided flags."""

        return [
            sys.executable,
            "-m",
            "profiling.sampling",
            "run",
            "--duration",
            str(duration_seconds),
            "--sampling-rate",
            str(sampling_rate_hz),
            "--collapsed",
            "--output",
            str(output_path),
            str(target),
        ]

    async def run(
        self,
        *,
        session_id: UUID,
        target_script: str,
        duration_seconds: int,
        sampling_rate_hz: int,
    ) -> ProfilingCapture:
        """Execute Tachyon with a deadline and terminate its process group on timeout."""

        target = self.resolve_target(target_script)
        self.output_root.mkdir(parents=True, exist_ok=True)
        output_path = self.output_root / f"{session_id}.folded"
        stderr_path = self.output_root / f"{session_id}.stderr.log"
        command = self.build_command(
            target,
            output_path,
            duration_seconds,
            sampling_rate_hz,
        )

        process = None
        try:
            with stderr_path.open("wb") as stderr_file:
                spawn_options = {
                    "cwd": str(self.target_root),
                    "stdout": asyncio.subprocess.DEVNULL,
                    "stderr": stderr_file,
                }
                if os.name == "posix":
                    spawn_options["start_new_session"] = True

                process = await asyncio.create_subprocess_exec(
                    *command,
                    **spawn_options,
                )
                try:
                    await asyncio.wait_for(
                        process.wait(),
                        timeout=duration_seconds + self.timeout_grace_seconds,
                    )
                except TimeoutError as exc:
                    await self._terminate_process_tree(process)
                    raise ProfilingTimeoutError(
                        f"Tachyon exceeded the {duration_seconds + self.timeout_grace_seconds}s "
                        "process deadline"
                    ) from exc
                except asyncio.CancelledError:
                    await self._terminate_process_tree(process)
                    raise

            stderr_tail = self._read_stderr_tail(stderr_path)
            if process.returncode != 0:
                detail = stderr_tail.strip() or "Tachyon returned a non-zero exit code"
                raise ProfilingExecutionError(
                    f"Tachyon exited with code {process.returncode}: {detail}"
                )

            try:
                profile = await asyncio.to_thread(self._parse_output, output_path)
            except FileNotFoundError as exc:
                raise ProfilingExecutionError(
                    "Tachyon completed without creating its collapsed-stack output"
                ) from exc
            except CollapsedStackParseError as exc:
                raise ProfilingExecutionError(
                    f"Tachyon produced malformed collapsed-stack output: {exc}"
                ) from exc
            if profile.is_empty:
                raise ProfilingExecutionError(
                    "Tachyon produced no stack samples; the workload may have been too short"
                )

            return ProfilingCapture(
                process_id=process.pid,
                exit_code=process.returncode,
                output_path=output_path,
                profile=profile,
            )
        except BaseException:
            output_path.unlink(missing_ok=True)
            raise
        finally:
            stderr_path.unlink(missing_ok=True)

    @staticmethod
    def _parse_output(path: Path) -> CollapsedProfile:
        """Read and parse the profiler artifact outside the FastAPI event loop."""

        return parse_collapsed_stacks(path.read_text(encoding="utf-8"))

    @staticmethod
    def _parse_output(path: Path) -> CollapsedProfile:
        """Read and parse the profiler artifact outside the FastAPI event loop."""

        return parse_collapsed_stacks(path.read_text(encoding="utf-8"))

    @staticmethod
    def _read_stderr_tail(path: Path, max_bytes: int = 4000) -> str:
        """Read only the tail of the profiler's stderr log."""

        try:
            with path.open("rb") as file:
                file.seek(0, os.SEEK_END)
                size = file.tell()
                file.seek(max(0, size - max_bytes))
                return file.read().decode("utf-8", errors="replace")
        except OSError:
            return ""

    @staticmethod
    async def _terminate_process_tree(process: asyncio.subprocess.Process) -> None:
        """Terminate Tachyon and its target child, escalating to a hard kill."""

        if os.name == "posix":
            try:
                os.killpg(process.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
            try:
                await asyncio.wait_for(process.wait(), timeout=3)
            except TimeoutError:
                pass
            # The Tachyon parent can exit before a misbehaving target child.
            # Signal the whole process group again to avoid leaving an orphan.
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            if process.returncode is None:
                await process.wait()
            return

        if process.returncode is not None:
            return
        # taskkill /T terminates the whole process tree on Windows without a shell.
        killer = await asyncio.create_subprocess_exec(
            "taskkill",
            "/PID",
            str(process.pid),
            "/T",
            "/F",
            stdout=asyncio.subprocess.DEVNULL,
            stderr=asyncio.subprocess.DEVNULL,
        )
        await killer.wait()
        if process.returncode is None:
            await process.wait()
