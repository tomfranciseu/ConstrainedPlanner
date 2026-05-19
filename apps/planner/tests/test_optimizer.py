import json
from copy import deepcopy
from pathlib import Path

import pytest

from app.models import PlanningRequest, PlanningStatus
from app.optimizer import optimize_week
from tests.conftest import CONTRACT_FIXTURES_DIR, make_request

FIXTURES_DIR = Path(__file__).parent / "fixtures"


def _candidate_ids(response) -> list[str]:
    return [entry.candidateId for entry in response.schedule]


def test_valid_request_returns_feasible_status(base_planning_request: PlanningRequest) -> None:
    response = optimize_week(base_planning_request)
    assert response.status in {PlanningStatus.OPTIMAL, PlanningStatus.FEASIBLE}
    assert response.validation.feasible is True
    assert response.objectiveScore is not None


def test_exactly_one_schedule_entry_per_day(base_planning_request: PlanningRequest) -> None:
    response = optimize_week(base_planning_request)
    assert len(response.schedule) == base_planning_request.horizon.days


def test_selected_candidates_exist_in_request(base_planning_request: PlanningRequest) -> None:
    response = optimize_week(base_planning_request)
    allowed = {candidate.id for candidate in base_planning_request.candidates}
    assert set(_candidate_ids(response)).issubset(allowed)


def test_unavailable_date_forces_rest(base_planning_request: PlanningRequest) -> None:
    request = make_request(
        base_planning_request,
        constraints={
            "unavailableDates": ["2026-05-21"],
            "restDates": [],
        },
    )
    response = optimize_week(request)
    rest_entry = next(entry for entry in response.schedule if entry.date == "2026-05-21")
    assert rest_entry.candidateId == "REST"


def test_explicit_rest_date_forces_rest(base_planning_request: PlanningRequest) -> None:
    request = make_request(
        base_planning_request,
        constraints={
            "unavailableDates": [],
            "restDates": ["2026-05-22"],
        },
    )
    response = optimize_week(request)
    rest_entry = next(entry for entry in response.schedule if entry.date == "2026-05-22")
    assert rest_entry.candidateId == "REST"


def test_forbidden_candidate_never_selected(base_planning_request: PlanningRequest) -> None:
    request = make_request(
        base_planning_request,
        constraints={"forbiddenCandidateIds": ["RUN_HARD_50"]},
    )
    response = optimize_week(request)
    assert "RUN_HARD_50" not in _candidate_ids(response)


def test_weekly_duration_cap_respected(base_planning_request: PlanningRequest) -> None:
    request = make_request(
        base_planning_request,
        constraints={"maxWeeklyMinutes": 180, "targetWeeklyMinutes": 120},
    )
    response = optimize_week(request)
    total = sum(entry.durationMinutes for entry in response.schedule)
    assert total <= 180


def test_enforce_minimum_volume_infeasible_when_impossible(
    base_planning_request: PlanningRequest,
) -> None:
    request = make_request(
        base_planning_request,
        constraints={
            "enforceMinimumVolume": True,
            "minWeeklyMinutes": 1000,
            "maxWeeklyMinutes": 600,
            "unavailableDates": [
                "2026-05-19",
                "2026-05-20",
                "2026-05-21",
                "2026-05-22",
                "2026-05-23",
            ],
            "restDates": [],
        },
    )
    response = optimize_week(request)
    assert response.status == PlanningStatus.INFEASIBLE
    assert response.schedule == []
    assert response.objectiveScore is None


def test_max_hard_sessions_respected(base_planning_request: PlanningRequest) -> None:
    request = make_request(base_planning_request, constraints={"maxHardSessions": 1})
    response = optimize_week(request)
    hard_count = sum(
        1
        for entry in response.schedule
        if entry.intensity.value in {"HARD", "RACE_SPECIFIC"}
    )
    assert hard_count <= 1


def test_no_consecutive_hard_days(base_planning_request: PlanningRequest) -> None:
    response = optimize_week(base_planning_request)
    hard_flags = [
        entry.intensity.value in {"HARD", "RACE_SPECIFIC"} for entry in response.schedule
    ]
    for index in range(len(hard_flags) - 1):
        assert not (hard_flags[index] and hard_flags[index + 1])


def test_each_workout_candidate_scheduled_at_most_once(
    base_planning_request: PlanningRequest,
) -> None:
    response = optimize_week(base_planning_request)
    non_rest_ids = [
        entry.candidateId for entry in response.schedule if entry.candidateId != "REST"
    ]
    assert len(non_rest_ids) == len(set(non_rest_ids))


def test_at_most_one_long_bike_per_week(base_planning_request: PlanningRequest) -> None:
    response = optimize_week(base_planning_request)
    long_bike_count = sum(
        1 for entry in response.schedule if entry.candidateId == "BIKE_LONG_120"
    )
    assert long_bike_count <= 1


def test_includes_multiple_sports_on_balanced_week(base_planning_request: PlanningRequest) -> None:
    response = optimize_week(base_planning_request)
    sports = {entry.sport.value for entry in response.schedule if entry.sport.value != "REST"}
    assert "RUN" in sports
    assert "BIKE" in sports
    assert "SWIM" in sports


def test_swim_only_on_swim_days(base_planning_request: PlanningRequest) -> None:
    response = optimize_week(base_planning_request)
    swim_days = set(base_planning_request.constraints.swimDays)
    for entry in response.schedule:
        if entry.sport.value == "SWIM":
            weekday = _weekday_for_date(entry.date)
            assert weekday in swim_days


def test_max_sessions_per_sport_respected(base_planning_request: PlanningRequest) -> None:
    request = make_request(
        base_planning_request,
        constraints={"maxRunSessions": 2, "maxBikeSessions": 2, "maxSwimSessions": 1},
    )
    response = optimize_week(request)
    counts = {"RUN": 0, "BIKE": 0, "SWIM": 0}
    for entry in response.schedule:
        if entry.sport.value in counts:
            counts[entry.sport.value] += 1
    assert counts["RUN"] <= 2
    assert counts["BIKE"] <= 2
    assert counts["SWIM"] <= 1


def test_at_least_one_recovery_day(base_planning_request: PlanningRequest) -> None:
    response = optimize_week(base_planning_request)
    assert any(
        entry.candidateId == "REST" or "recovery" in entry.purpose.lower()
        for entry in response.schedule
    )


def test_no_hard_run_after_long_run(base_planning_request: PlanningRequest) -> None:
    response = optimize_week(base_planning_request)
    for previous, current in zip(response.schedule, response.schedule[1:]):
        if previous.candidateId == "RUN_LONG_90" and current.candidateId == "RUN_HARD_50":
            pytest.fail("Hard run scheduled after long run")


def _preferred_long_workout_weights(preferred_long_workout_days: float) -> dict[str, float]:
    return {
        "preferredLongWorkoutDays": preferred_long_workout_days,
        "volumeCloseness": 1,
        "sportDistribution": 1,
        "variety": 1,
        "loadSmoothing": 1,
        "fatigueAvoidance": 1,
    }


def test_preferred_long_bike_day_influences_choice(base_planning_request: PlanningRequest) -> None:
    constraints = {
        "preferredLongBikeDay": "SATURDAY",
        "unavailableDates": [],
        "restDates": [],
        "maxBikeSessions": 2,
        "maxRunSessions": 2,
        "maxSwimSessions": 1,
        "maxHardSessions": 2,
    }
    low_weight = optimize_week(
        make_request(
            base_planning_request,
            constraints=constraints,
            objectiveWeights=_preferred_long_workout_weights(0),
        )
    )
    high_weight = optimize_week(
        make_request(
            base_planning_request,
            constraints=constraints,
            objectiveWeights=_preferred_long_workout_weights(500),
        )
    )
    for response in (low_weight, high_weight):
        assert response.status in {PlanningStatus.OPTIMAL, PlanningStatus.FEASIBLE}
    low_dates = [
        entry.date for entry in low_weight.schedule if entry.candidateId == "BIKE_LONG_120"
    ]
    high_dates = [
        entry.date for entry in high_weight.schedule if entry.candidateId == "BIKE_LONG_120"
    ]
    if low_dates and high_dates:
        assert low_dates != high_dates


def test_preferred_long_run_day_influences_choice(base_planning_request: PlanningRequest) -> None:
    constraints = {
        "preferredLongRunDay": "SUNDAY",
        "unavailableDates": [],
        "restDates": [],
        "maxBikeSessions": 2,
        "maxRunSessions": 2,
        "maxSwimSessions": 0,
        "maxHardSessions": 2,
        "swimDays": [],
    }
    low_weight = optimize_week(
        make_request(
            base_planning_request,
            constraints=constraints,
            objectiveWeights=_preferred_long_workout_weights(0),
        )
    )
    high_weight = optimize_week(
        make_request(
            base_planning_request,
            constraints=constraints,
            objectiveWeights=_preferred_long_workout_weights(500),
        )
    )
    for response in (low_weight, high_weight):
        assert response.status in {PlanningStatus.OPTIMAL, PlanningStatus.FEASIBLE}
    low_dates = [
        entry.date for entry in low_weight.schedule if entry.candidateId == "RUN_LONG_90"
    ]
    high_dates = [
        entry.date for entry in high_weight.schedule if entry.candidateId == "RUN_LONG_90"
    ]
    if low_dates and high_dates:
        assert low_dates != high_dates


def test_high_fatigue_avoids_hard_workout_when_possible(
    base_planning_request: PlanningRequest,
) -> None:
    request = make_request(
        base_planning_request,
        context={
            "wellness": [
                {
                    "date": "2026-05-20",
                    "fatigueScore": 5,
                    "sorenessScore": 5,
                    "sleepHours": 6,
                    "hrv": None,
                }
            ]
        },
        constraints={"maxHardSessions": 1, "maxWeeklyMinutes": 300},
        objectiveWeights={
            "fatigueAvoidance": 200,
            "volumeCloseness": 1,
            "sportDistribution": 1,
            "preferredLongWorkoutDays": 1,
            "variety": 1,
            "loadSmoothing": 1,
        },
    )
    response = optimize_week(request)
    fatigue_day = next(entry for entry in response.schedule if entry.date == "2026-05-20")
    assert fatigue_day.intensity.value not in {"HARD", "RACE_SPECIFIC"}


def test_infeasible_response_shape(base_planning_request: PlanningRequest) -> None:
    request = make_request(
        base_planning_request,
        constraints={
            "enforceMinimumVolume": True,
            "minWeeklyMinutes": 900,
            "maxWeeklyMinutes": 100,
        },
    )
    response = optimize_week(request)
    assert response.status == PlanningStatus.INFEASIBLE
    assert response.schedule == []
    assert response.validation.feasible is False
    assert response.objectiveScore is None
    assert response.validation.hardViolations


def test_deterministic_output(base_planning_request: PlanningRequest) -> None:
    first = optimize_week(base_planning_request)
    second = optimize_week(base_planning_request)
    assert _candidate_ids(first) == _candidate_ids(second)
    assert first.objectiveScore == second.objectiveScore


def test_strength_sessions_respect_caps(base_planning_request: PlanningRequest) -> None:
    strength_candidate = {
        "id": "CORE_MOBILITY_25",
        "sport": "STRENGTH",
        "title": "Core and Mobility",
        "durationMinutes": 25,
        "intensity": "EASY",
        "purpose": "Core stability",
        "tags": ["core", "mobility"],
        "isKeyWorkout": False,
        "isLongWorkout": False,
        "allowedWeekdays": None,
    }
    candidates = list(base_planning_request.candidates) + [
        type(base_planning_request.candidates[0]).model_validate(strength_candidate)
    ]
    request = make_request(
        base_planning_request,
        candidates=candidates,
        constraints={
            "maxStrengthSessions": 1,
            "strengthDays": ["MONDAY", "WEDNESDAY", "FRIDAY"],
            "requiredStrengthSessionsMin": 1,
        },
    )
    response = optimize_week(request)
    assert response.status in {PlanningStatus.OPTIMAL, PlanningStatus.FEASIBLE}
    strength_days = {
        entry.date
        for entry in response.schedule
        if entry.candidateId == "CORE_MOBILITY_25"
    }
    assert len(strength_days) <= 1
    for iso_date in strength_days:
        assert _weekday_for_date(iso_date) in {"MONDAY", "WEDNESDAY", "FRIDAY"}


def test_contract_fixture_with_week_library() -> None:
    payload = json.loads(
        (CONTRACT_FIXTURES_DIR / "planning-request.valid.json").read_text(encoding="utf-8")
    )
    library = json.loads((FIXTURES_DIR / "week_library.json").read_text(encoding="utf-8"))
    payload["candidates"] = library["candidates"]
    request = PlanningRequest.model_validate(payload)
    response = optimize_week(request)
    assert response.status in {PlanningStatus.OPTIMAL, PlanningStatus.FEASIBLE}


def _weekday_for_date(iso_date: str) -> str:
    from datetime import date

    from app.models import Weekday
    from app.optimizer.candidates import weekday_from_date

    parsed = date.fromisoformat(iso_date)
    return weekday_from_date(parsed).value
