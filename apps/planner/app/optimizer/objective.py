from __future__ import annotations

from dataclasses import dataclass

from ortools.sat.python import cp_model

from app.models import ObjectiveWeights, PlanningRequest, Sport
from app.optimizer.candidates import CandidateIndex, DayInfo, default_sport_targets

DEFAULT_WEIGHTS = {
    "volumeCloseness": 8,
    "sportDistribution": 14,
    "preferredLongWorkoutDays": 8,
    "loadSmoothing": 3,
    "fatigueAvoidance": 6,
    "variety": 4,
}

FATIGUE_THRESHOLD = 4.0


@dataclass
class WeightedPenalty:
    variable: cp_model.IntVar
    weight: int
    code: str
    meta: dict


def resolve_weights(weights: ObjectiveWeights | None) -> dict[str, int]:
    resolved = dict(DEFAULT_WEIGHTS)
    if weights is None:
        return resolved
    for key in resolved:
        value = getattr(weights, key, None)
        if value is not None:
            resolved[key] = int(value)
    # Stale DB weights (e.g. low sportDistribution) should not undo balancing defaults.
    for key in ("sportDistribution", "variety"):
        resolved[key] = max(resolved[key], DEFAULT_WEIGHTS[key])
    return resolved


def add_soft_objectives(
    model: cp_model.CpModel,
    x: dict[tuple[int, int], cp_model.IntVar],
    request: PlanningRequest,
    days: list[DayInfo],
    index: CandidateIndex,
    day_minutes: dict[int, cp_model.IntVar],
    max_weekly_minutes: int,
) -> list[WeightedPenalty]:
    weights = resolve_weights(request.objectiveWeights)
    penalties: list[WeightedPenalty] = []

    total_minutes = model.NewIntVar(0, max_weekly_minutes, "total_minutes")
    model.Add(total_minutes == sum(day_minutes[day.index] for day in days))

    penalties.append(
        WeightedPenalty(
            variable=_add_abs_diff(
                model,
                total_minutes,
                request.constraints.targetWeeklyMinutes,
                max_weekly_minutes,
                "volume_penalty",
            ),
            weight=weights["volumeCloseness"],
            code="VOLUME_CLOSENESS",
            meta={"targetWeeklyMinutes": request.constraints.targetWeeklyMinutes},
        )
    )

    sport_targets = default_sport_targets(
        request.constraints.maxRunSessions,
        request.constraints.maxBikeSessions,
        request.constraints.maxSwimSessions,
    )
    for sport in (Sport.SWIM, Sport.BIKE, Sport.RUN):
        sport_indices = _sport_indices(index, sport)
        if not sport_indices:
            continue
        sport_count = model.NewIntVar(0, len(days), f"sport_count_{sport.value}")
        model.Add(
            sport_count
            == sum(
                x[day.index, candidate_index]
                for day in days
                for candidate_index in sport_indices
            )
        )
        penalties.append(
            WeightedPenalty(
                variable=_add_abs_diff(
                    model,
                    sport_count,
                    sport_targets[sport],
                    len(days),
                    f"sport_penalty_{sport.value}",
                ),
                weight=weights["sportDistribution"],
                code="SPORT_TARGET_GAP",
                meta={"sport": sport.value, "target": sport_targets[sport]},
            )
        )

    preferred_bike = request.constraints.preferredLongBikeDay
    if preferred_bike and index.long_bike_indices:
        for day in days:
            if day.weekday == preferred_bike:
                continue
            for candidate_index in index.long_bike_indices:
                penalty = model.NewIntVar(
                    0,
                    1,
                    f"long_bike_penalty_{day.index}_{candidate_index}",
                )
                model.Add(penalty == x[day.index, candidate_index])
                penalties.append(
                    WeightedPenalty(
                        variable=penalty,
                        weight=weights["preferredLongWorkoutDays"],
                        code="PREFERRED_LONG_BIKE_DAY",
                        meta={"preferredDay": preferred_bike.value},
                    )
                )

    preferred_run = request.constraints.preferredLongRunDay
    if preferred_run and index.long_run_indices:
        for day in days:
            if day.weekday == preferred_run:
                continue
            for candidate_index in index.long_run_indices:
                penalty = model.NewIntVar(
                    0,
                    1,
                    f"long_run_penalty_{day.index}_{candidate_index}",
                )
                model.Add(penalty == x[day.index, candidate_index])
                penalties.append(
                    WeightedPenalty(
                        variable=penalty,
                        weight=weights["preferredLongWorkoutDays"],
                        code="PREFERRED_LONG_RUN_DAY",
                        meta={"preferredDay": preferred_run.value},
                    )
                )

    for candidate_index, candidate in enumerate(index.candidates):
        if candidate_index in index.rest_indices:
            continue
        usage = model.NewIntVar(0, len(days), f"usage_{candidate_index}")
        model.Add(usage == sum(x[day.index, candidate_index] for day in days))
        repeat_penalty = model.NewIntVar(0, len(days), f"repeat_{candidate_index}")
        model.Add(repeat_penalty >= usage - 1)
        model.Add(repeat_penalty >= 0)
        penalties.append(
            WeightedPenalty(
                variable=repeat_penalty,
                weight=weights["variety"],
                code="REPEATED_CANDIDATE_PENALTY",
                meta={"candidateId": candidate.id},
            )
        )

    if len(days) > 1:
        for day_index in range(len(days) - 1):
            penalties.append(
                WeightedPenalty(
                    variable=_add_abs_diff_between(
                        model,
                        day_minutes[day_index],
                        day_minutes[day_index + 1],
                        max_weekly_minutes,
                        f"jump_{day_index}",
                    ),
                    weight=weights["loadSmoothing"],
                    code="LOAD_SMOOTHING",
                    meta={},
                )
            )

    high_fatigue_dates = _high_fatigue_dates(request, days)
    for day in days:
        if day.iso_date not in high_fatigue_dates:
            continue
        for candidate_index, candidate in enumerate(index.candidates):
            if not (
                candidate.isKeyWorkout
                or candidate.intensity.value in {"HARD", "RACE_SPECIFIC"}
            ):
                continue
            penalty = model.NewIntVar(0, 1, f"fatigue_{day.index}_{candidate_index}")
            model.Add(penalty == x[day.index, candidate_index])
            penalties.append(
                WeightedPenalty(
                    variable=penalty,
                    weight=weights["fatigueAvoidance"],
                    code="HIGH_FATIGUE_AVOIDED",
                    meta={"date": day.iso_date},
                )
            )

    if penalties:
        model.Minimize(
            sum(weighted.weight * weighted.variable for weighted in penalties)
        )
    else:
        model.Minimize(0)

    return penalties


def _sport_indices(index: CandidateIndex, sport: Sport) -> list[int]:
    if sport == Sport.RUN:
        return index.run_indices
    if sport == Sport.BIKE:
        return index.bike_indices
    if sport == Sport.SWIM:
        return index.swim_indices
    return []


def _add_abs_diff(
    model: cp_model.CpModel,
    source: cp_model.IntVar,
    target: int,
    upper_bound: int,
    name: str,
) -> cp_model.IntVar:
    diff = model.NewIntVar(0, upper_bound, name)
    model.Add(diff >= source - target)
    model.Add(diff >= target - source)
    return diff


def _add_abs_diff_between(
    model: cp_model.CpModel,
    left: cp_model.IntVar,
    right: cp_model.IntVar,
    upper_bound: int,
    name: str,
) -> cp_model.IntVar:
    diff = model.NewIntVar(0, upper_bound, name)
    model.Add(diff >= left - right)
    model.Add(diff >= right - left)
    return diff


def _high_fatigue_dates(request: PlanningRequest, days: list[DayInfo]) -> set[str]:
    fatigue_by_date = {
        item.date: max(item.fatigueScore, item.sorenessScore)
        for item in request.context.wellness
    }
    return {
        day.iso_date
        for day in days
        if fatigue_by_date.get(day.iso_date, 0) >= FATIGUE_THRESHOLD
    }
