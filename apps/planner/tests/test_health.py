from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_returns_ok() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "planner"}


def test_optimize_week_rejects_invalid_payload() -> None:
    response = client.post("/optimize/week", json={})
    assert response.status_code == 422
