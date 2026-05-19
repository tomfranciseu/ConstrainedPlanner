from __future__ import annotations

from dataclasses import dataclass

from app.models import PlanningConstraints, PlanningRequest, ValidationIssue, ValidationSeverity
from app.optimizer.candidates import (
    CandidateIndex,
    DayInfo,
    build_candidate_index,
    build_day_infos,
)


@dataclass
class DiagnosticResult:
    issues: list[ValidationIssue]
    blocking: bool


def _issue(
    code: str,
    message: str,
    *,
    dates: list[str] | None = None,
    values: dict | None = None,
) -> ValidationIssue:
    return ValidationIssue(
        code=code,
        severity=ValidationSeverity.ERROR,
        message=message,
        dates=dates or [],
        values=values,
    )


def run_pre_solve_diagnostics(request: PlanningRequest) -> DiagnosticResult:
    issues: list[ValidationIssue] = []
    constraints = request.constraints
    index = build_candidate_index(
        request.candidates,
        constraints.forbiddenCandidateIds,
    )
    days = build_day_infos(request.horizon.startDate, request.horizon.days)

    if not index.rest_indices:
        issues.append(
            _issue(
                "MISSING_REST_CANDIDATE",
                "Candidate library must include a REST candidate.",
            )
        )

    trainable_days = _trainable_days(days, constraints, index)
    if not trainable_days:
        issues.append(
            _issue(
                "NO_AVAILABLE_TRAINING_DAYS",
                "No available days can accept non-rest workouts.",
                dates=[day.iso_date for day in days],
            )
        )

    non_rest_candidates = [
        candidate_index
        for candidate_index, candidate in enumerate(index.candidates)
        if candidate_index not in index.rest_indices
        and candidate_index not in index.forbidden_indices
    ]
    if trainable_days and not non_rest_candidates:
        issues.append(
            _issue(
                "NO_TRAINABLE_CANDIDATES",
                "All non-REST candidates are forbidden or missing.",
            )
        )

    if constraints.enforceMinimumVolume and constraints.minWeeklyMinutes > constraints.maxWeeklyMinutes:
        issues.append(
            _issue(
                "MIN_MAX_WEEKLY_CONFLICT",
                "Minimum weekly volume exceeds maximum weekly volume.",
                values={
                    "minWeeklyMinutes": constraints.minWeeklyMinutes,
                    "maxWeeklyMinutes": constraints.maxWeeklyMinutes,
                },
            )
        )

    swim_required = constraints.maxSwimSessions > 0
    if index.swim_indices and swim_required:
        if not constraints.swimDays:
            issues.append(
                _issue(
                    "NO_SWIM_DAYS",
                    "Swim sessions are allowed but swimDays is empty.",
                )
            )
        else:
            swim_day_count = sum(
                1 for day in days if day.weekday in set(constraints.swimDays)
            )
            if swim_day_count == 0:
                issues.append(
                    _issue(
                        "NO_SWIM_DAYS",
                        "Swim candidates exist but no horizon day matches swimDays.",
                    )
                )

    min_non_rest_duration = _minimum_non_rest_duration(index)
    if (
        constraints.enforceMinimumVolume
        and trainable_days
        and min_non_rest_duration * len(trainable_days) < constraints.minWeeklyMinutes
    ):
        issues.append(
            _issue(
                "MIN_WEEKLY_VOLUME_IMPOSSIBLE",
                "Minimum weekly volume cannot be met with available trainable days.",
                values={
                    "minWeeklyMinutes": constraints.minWeeklyMinutes,
                    "maxPossibleMinutes": min_non_rest_duration * len(trainable_days),
                },
            )
        )

    return DiagnosticResult(issues=issues, blocking=len(issues) > 0)


def _trainable_days(
    days: list[DayInfo],
    constraints: PlanningConstraints,
    index: CandidateIndex,
) -> list[DayInfo]:
    available = set(constraints.availableDays)
    unavailable = set(constraints.unavailableDates)
    rest_dates = set(constraints.restDates)
    trainable: list[DayInfo] = []
    for day in days:
        if day.iso_date in unavailable or day.iso_date in rest_dates:
            continue
        if day.weekday not in available:
            continue
        trainable.append(day)
    return trainable


def _minimum_non_rest_duration(index: CandidateIndex) -> int:
    durations = [
        index.duration(candidate_index)
        for candidate_index, candidate in enumerate(index.candidates)
        if candidate_index not in index.rest_indices
        and candidate_index not in index.forbidden_indices
    ]
    return min(durations) if durations else 0
