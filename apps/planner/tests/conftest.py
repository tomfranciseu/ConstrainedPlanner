import json
from copy import deepcopy
from pathlib import Path

import pytest

from app.models import PlanningRequest

FIXTURES_DIR = Path(__file__).parent / "fixtures"
CONTRACT_FIXTURES_DIR = Path(__file__).resolve().parents[3] / "packages" / "contracts" / "fixtures"


def _load_json(path: Path) -> dict:
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


@pytest.fixture
def week_library_candidates() -> list[dict]:
    return _load_json(FIXTURES_DIR / "week_library.json")["candidates"]


@pytest.fixture
def base_planning_request(week_library_candidates: list[dict]) -> PlanningRequest:
    payload = deepcopy(_load_json(CONTRACT_FIXTURES_DIR / "planning-request.valid.json"))
    payload["candidates"] = week_library_candidates
    return PlanningRequest.model_validate(payload)


def make_request(base: PlanningRequest, **overrides) -> PlanningRequest:
    payload = base.model_dump(mode="json")
    for key, value in overrides.items():
        if isinstance(value, dict) and isinstance(payload.get(key), dict):
            payload[key] = {**payload[key], **value}
        else:
            payload[key] = value
    return PlanningRequest.model_validate(payload)
