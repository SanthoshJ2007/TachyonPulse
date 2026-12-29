"""End-to-end API tests for real Tachyon-backed profiling sessions."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from tachyonpulse.api.dependencies import get_tachyon_runner
from tachyonpulse.main import app
from tachyonpulse.profiling.runner import TachyonRunner


@pytest.fixture
def profiling_client(client: TestClient, tmp_path: Path) -> TestClient:
    """Use a real Tachyon runner but isolate its workload and output directories."""

    runner = TachyonRunner(
        target_root=Path(__file__).parent / "fixtures",
        output_root=tmp_path / "captures",
        timeout_grace_seconds=15,
    )
    app.dependency_overrides[get_tachyon_runner] = lambda: runner
    return client


def test_run_session_persists_real_stack_aggregates(
    profiling_client: TestClient,
) -> None:
    created = profiling_client.post(
        "/api/v1/sessions",
        json={"name": "real Tachyon API capture"},
    )
    assert created.status_code == 201
    session_id = created.json()["id"]

    run = profiling_client.post(
        f"/api/v1/sessions/{session_id}/run",
        json={
            "target_script": "tachyon_cpu_workload.py",
            "duration_seconds": 1,
            "sampling_rate_hz": 250,
        },
    )

    assert run.status_code == 200
    session = run.json()
    assert session["status"] == "completed"
    assert session["target_script"] == "tachyon_cpu_workload.py"
    assert session["duration_seconds"] == 1
    assert session["sampling_rate_hz"] == 250
    assert session["profiler_pid"] > 0
    assert session["profiler_exit_code"] == 0
    assert session["sample_count"] > 0
    assert session["stack_count"] > 0
    assert session["finished_at"] is not None

    results = profiling_client.get(f"/api/v1/sessions/{session_id}/results")
    assert results.status_code == 200
    payload = results.json()
    assert payload["total_samples"] == session["sample_count"]
    assert len(payload["stacks"]) == session["stack_count"]
    assert payload["total_estimated_time_seconds"] == pytest.approx(
        session["sample_count"] / 250
    )
    assert any(
        "hot_function" in frame
        for stack in payload["stacks"]
        for frame in stack["frames"]
    )

    duplicate_run = profiling_client.post(
        f"/api/v1/sessions/{session_id}/run",
        json={
            "target_script": "tachyon_cpu_workload.py",
            "duration_seconds": 1,
            "sampling_rate_hz": 250,
        },
    )
    assert duplicate_run.status_code == 409


def test_invalid_target_marks_session_failed(profiling_client: TestClient) -> None:
    created = profiling_client.post(
        "/api/v1/sessions",
        json={"name": "invalid target"},
    )
    session_id = created.json()["id"]

    run = profiling_client.post(
        f"/api/v1/sessions/{session_id}/run",
        json={
            "target_script": "../README.md",
            "duration_seconds": 1,
            "sampling_rate_hz": 250,
        },
    )
    assert run.status_code == 422

    fetched = profiling_client.get(f"/api/v1/sessions/{session_id}")
    assert fetched.status_code == 200
    assert fetched.json()["status"] == "failed"
    assert "relative path" in fetched.json()["error_message"]


def test_results_are_unavailable_before_a_successful_run(
    profiling_client: TestClient,
) -> None:
    created = profiling_client.post(
        "/api/v1/sessions",
        json={"name": "not yet profiled"},
    )
    session_id = created.json()["id"]

    response = profiling_client.get(f"/api/v1/sessions/{session_id}/results")

    assert response.status_code == 409
