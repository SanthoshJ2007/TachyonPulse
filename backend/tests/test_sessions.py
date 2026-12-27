"""Profiling session endpoint tests."""

from fastapi.testclient import TestClient


def test_create_get_and_list_session(client: TestClient) -> None:
    created = client.post("/api/v1/sessions", json={"name": "  checkout workload  "})

    assert created.status_code == 201
    payload = created.json()
    assert payload["name"] == "checkout workload"
    assert payload["status"] == "created"
    assert payload["started_at"] is None
    assert payload["finished_at"] is None
    assert payload["error_message"] is None

    session_id = payload["id"]
    fetched = client.get(f"/api/v1/sessions/{session_id}")
    assert fetched.status_code == 200
    assert fetched.json()["id"] == session_id

    listed = client.get("/api/v1/sessions?limit=10&offset=0")
    assert listed.status_code == 200
    assert [item["id"] for item in listed.json()] == [session_id]


def test_create_session_rejects_blank_name(client: TestClient) -> None:
    response = client.post("/api/v1/sessions", json={"name": "   "})

    assert response.status_code == 422


def test_get_unknown_session_returns_404(client: TestClient) -> None:
    response = client.get("/api/v1/sessions/00000000-0000-0000-0000-000000000001")

    assert response.status_code == 404
    assert response.json()["detail"] == "Profiling session not found"


def test_list_sessions_validates_pagination(client: TestClient) -> None:
    assert client.get("/api/v1/sessions?limit=0").status_code == 422
    assert client.get("/api/v1/sessions?limit=101").status_code == 422
    assert client.get("/api/v1/sessions?offset=-1").status_code == 422
