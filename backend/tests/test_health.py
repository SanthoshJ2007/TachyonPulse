"""Health endpoint tests."""

from fastapi.testclient import TestClient


def test_liveness_does_not_depend_on_database(client: TestClient) -> None:
    response = client.get("/health/live")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "tachyonpulse-api",
    }


def test_readiness_checks_database_connectivity(client: TestClient) -> None:
    response = client.get("/health/ready")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "reachable"}
