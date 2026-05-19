from __future__ import annotations

from ortools.sat.python import cp_model

from app.models import ExplanationFact, PlanningConstraints, PlanningRequest, ValidationSeverity
from app.optimizer.candidates import CandidateIndex, DayInfo, is_recovery_candidate
from app.optimizer.objective import WeightedPenalty
from app.optimizer.types import Assignment


def build_explanation_facts(
    request: PlanningRequest,
    days: list[DayInfo],
    index: CandidateIndex,
    assignment: Assignment,
    *,
    weighted_penalties: list[WeightedPenalty],
    solver: cp_model.CpSolver,
) -> list[ExplanationFact]:
    facts: list[ExplanationFact] = []
    constraints = request.constraints
    unavailable_dates = set(constraints.unavailableDates)
    rest_dates = set(constraints.restDates)
    available_days = set(constraints.availableDays)

    total_minutes = 0
    sport_counts = {"RUN": 0, "BIKE": 0, "SWIM": 0}

    for day in days:
        candidate_index = assignment.by_day[day.index]
        candidate = index.candidate(candidate_index)
        total_minutes += candidate.durationMinutes

        if candidate_index in index.rest_indices:
            if day.iso_date in unavailable_dates:
                facts.append(
                    _fact(
                        "UNAVAILABLE_DATE_REST",
                        "REST selected because date was unavailable.",
                        date=day.iso_date,
                        candidateId=candidate.id,
                    )
                )
            elif day.iso_date in rest_dates:
                facts.append(
                    _fact(
                        "EXPLICIT_REST_DATE_USED",
                        "Explicit rest date scheduled.",
                        date=day.iso_date,
                        candidateId=candidate.id,
                    )
                )
            elif day.weekday not in available_days:
                facts.append(
                    _fact(
                        "REST_DAY_SCHEDULED",
                        "REST selected because weekday is not available.",
                        date=day.iso_date,
                        candidateId=candidate.id,
                    )
                )
            else:
                facts.append(
                    _fact(
                        "REST_DAY_SCHEDULED",
                        "Recovery day scheduled.",
                        date=day.iso_date,
                        candidateId=candidate.id,
                    )
                )

        if candidate.sport.value in sport_counts:
            sport_counts[candidate.sport.value] += 1

        preferred_bike = constraints.preferredLongBikeDay
        if (
            preferred_bike
            and candidate_index in index.long_bike_indices
            and day.weekday == preferred_bike
        ):
            facts.append(
                _fact(
                    "PREFERRED_LONG_BIKE_DAY_USED",
                    "Long bike placed on preferred day.",
                    date=day.iso_date,
                    candidateId=candidate.id,
                    values={"preferredDay": preferred_bike.value},
                )
            )

        preferred_run = constraints.preferredLongRunDay
        if (
            preferred_run
            and candidate_index in index.long_run_indices
            and day.weekday == preferred_run
        ):
            facts.append(
                _fact(
                    "PREFERRED_LONG_RUN_DAY_USED",
                    "Long run placed on preferred day.",
                    date=day.iso_date,
                    candidateId=candidate.id,
                    values={"preferredDay": preferred_run.value},
                )
            )

    if total_minutes < constraints.targetWeeklyMinutes:
        facts.append(
            _fact(
                "VOLUME_BELOW_TARGET",
                "Scheduled volume is below the weekly target.",
                values={
                    "scheduledMinutes": total_minutes,
                    "targetWeeklyMinutes": constraints.targetWeeklyMinutes,
                },
            )
        )
    elif total_minutes > constraints.targetWeeklyMinutes:
        facts.append(
            _fact(
                "VOLUME_ABOVE_TARGET",
                "Scheduled volume is above the weekly target.",
                values={
                    "scheduledMinutes": total_minutes,
                    "targetWeeklyMinutes": constraints.targetWeeklyMinutes,
                },
            )
        )

    for sport, count in sport_counts.items():
        facts.append(
            _fact(
                "SPORT_TARGET_GAP",
                f"Scheduled {count} {sport} sessions.",
                values={"sport": sport, "scheduled": count},
            )
        )

    for weighted in weighted_penalties:
        if weighted.code != "REPEATED_CANDIDATE_PENALTY":
            continue
        penalty_value = solver.Value(weighted.variable)
        if penalty_value > 0:
            facts.append(
                _fact(
                    "REPEATED_CANDIDATE_PENALTY",
                    "Candidate repeated in the week.",
                    candidateId=weighted.meta.get("candidateId"),
                    values={"penalty": penalty_value},
                )
            )

    high_fatigue_dates = {
        item.date
        for item in request.context.wellness
        if max(item.fatigueScore, item.sorenessScore) >= 4
    }
    for day in days:
        if day.iso_date not in high_fatigue_dates:
            continue
        candidate = index.candidate(assignment.by_day[day.index])
        if is_recovery_candidate(candidate) or not (
            candidate.isKeyWorkout
            or candidate.intensity.value in {"HARD", "RACE_SPECIFIC"}
        ):
            facts.append(
                _fact(
                    "HIGH_FATIGUE_AVOIDED",
                    "Hard or key workout avoided on high-fatigue date.",
                    date=day.iso_date,
                )
            )

    return facts


def build_infeasible_facts(issues: list) -> list[ExplanationFact]:
    facts: list[ExplanationFact] = []
    for issue in issues:
        facts.append(
            ExplanationFact(
                code="INFEASIBLE_REASON",
                severity=ValidationSeverity.ERROR,
                message=issue.message,
                values={"reason": issue.code},
            )
        )
    if not facts:
        facts.append(
            ExplanationFact(
                code="INFEASIBLE_REASON",
                severity=ValidationSeverity.ERROR,
                message="No feasible schedule satisfies the hard constraints.",
                values={},
            )
        )
    return facts


def _fact(
    code: str,
    message: str,
    *,
    date: str | None = None,
    candidateId: str | None = None,
    values: dict | None = None,
) -> ExplanationFact:
    return ExplanationFact(
        code=code,
        severity=ValidationSeverity.INFO,
        message=message,
        date=date,
        candidateId=candidateId,
        values=values,
    )
