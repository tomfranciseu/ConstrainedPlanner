import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.models import PlanningRequest, PlanningResponse

FIXTURES_DIR = (
    Path(__file__).resolve().parents[3] / "packages" / "contracts" / "fixtures"
)


def load_fixture(name: str) -> dict:
    with (FIXTURES_DIR / name).open(encoding="utf-8") as handle:
        return json.load(handle)


def test_planning_request_valid_fixture() -> None:
    payload = load_fixture("planning-request.valid.json")
    request = PlanningRequest.model_validate(payload)
    assert request.version == "1.1"
    assert str(request.requestId) == payload["requestId"]


@pytest.mark.parametrize(
    "filename",
    [
        "planning-response.optimal.json",
        "planning-response.feasible.json",
        "planning-response.infeasible.json",
        "planning-response.error.json",
    ],
)
def test_planning_response_fixtures(filename: str) -> None:
    payload = load_fixture(filename)
    response = PlanningResponse.model_validate(payload)
    assert response.status.value == payload["status"]


def test_rejects_lowercase_status() -> None:
    payload = load_fixture("planning-response.optimal.json")
    payload["status"] = "optimal"

    with pytest.raises(ValidationError):
        PlanningResponse.model_validate(payload)


def test_rejects_duplicate_candidate_ids() -> None:
    payload = load_fixture("planning-request.valid.json")
    payload["candidates"] = [payload["candidates"][0], payload["candidates"][0]]

    with pytest.raises(ValidationError, match="unique"):
        PlanningRequest.model_validate(payload)


def test_rejects_missing_rest_candidate() -> None:
    payload = load_fixture("planning-request.valid.json")
    payload["candidates"] = [
        candidate
        for candidate in payload["candidates"]
        if candidate["sport"] != "REST"
    ]

    with pytest.raises(ValidationError, match="REST"):
        PlanningRequest.model_validate(payload)


def test_rejects_infeasible_with_non_empty_schedule() -> None:
    payload = load_fixture("planning-response.infeasible.json")
    payload["schedule"] = load_fixture("planning-response.optimal.json")["schedule"]

    with pytest.raises(ValidationError, match="empty"):
        PlanningResponse.model_validate(payload)


def test_rejects_optimal_with_null_objective_score() -> None:
    payload = load_fixture("planning-response.optimal.json")
    payload["objectiveScore"] = None

    with pytest.raises(ValidationError, match="objectiveScore"):
        PlanningResponse.model_validate(payload)
