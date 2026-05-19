from __future__ import annotations

from app.models import PlanningConstraints, PlanningRequest, ValidationIssue, ValidationSeverity
from app.optimizer.candidates import CandidateIndex, DayInfo, is_hard_candidate
from app.optimizer.types import Assignment


def verify_hard_constraints(
    request: PlanningRequest,
    days: list[DayInfo],
    index: CandidateIndex,
    assignment: Assignment,
) -> list[ValidationIssue]:
    violations: list[ValidationIssue] = []
    constraints = request.constraints
    available_days = set(constraints.availableDays)
    unavailable_dates = set(constraints.unavailableDates)
    rest_dates = set(constraints.restDates)
    swim_days = set(constraints.swimDays)
    strength_days = set(constraints.strengthDays)

    total_minutes = 0
    hard_sessions = 0
    strength_sessions = 0
    sport_counts = {"RUN": 0, "BIKE": 0, "SWIM": 0}
    recovery_days = 0
    previous_long_run = False

    for day in days:
        candidate_index = assignment.by_day[day.index]
        candidate = index.candidate(candidate_index)
        total_minutes += candidate.durationMinutes

        force_rest = (
            day.iso_date in unavailable_dates
            or day.iso_date in rest_dates
            or day.weekday not in available_days
        )
        if force_rest and candidate_index not in index.rest_indices:
            violations.append(
                _violation(
                    "REST_REQUIRED",
                    f"Day {day.iso_date} must be REST.",
                    dates=[day.iso_date],
                )
            )

        if candidate_index in index.forbidden_indices:
            violations.append(
                _violation(
                    "FORBIDDEN_CANDIDATE",
                    f"Forbidden candidate {candidate.id} selected.",
                    dates=[day.iso_date],
                    candidateId=candidate.id,
                )
            )

        if candidate.sport.value == "SWIM" and day.weekday not in swim_days:
            violations.append(
                _violation(
                    "SWIM_DAY_VIOLATION",
                    f"Swim workout on non-swim day {day.iso_date}.",
                    dates=[day.iso_date],
                )
            )

        if (
            candidate.sport.value == "STRENGTH"
            and strength_days
            and day.weekday not in strength_days
        ):
            violations.append(
                _violation(
                    "STRENGTH_DAY_VIOLATION",
                    f"Strength workout on non-strength day {day.iso_date}.",
                    dates=[day.iso_date],
                )
            )

        if candidate_index in index.strength_indices:
            strength_sessions += 1

        day_cap = constraints.maxMinutesPerDate.get(
            day.iso_date,
            constraints.defaultMaxMinutesPerDay,
        )
        if candidate.durationMinutes > day_cap:
            violations.append(
                _violation(
                    "MAX_MINUTES_PER_DAY",
                    f"Duration exceeds cap on {day.iso_date}.",
                    dates=[day.iso_date],
                )
            )

        if is_hard_candidate(candidate):
            hard_sessions += 1

        if candidate.sport.value in sport_counts:
            sport_counts[candidate.sport.value] += 1

        if candidate_index in index.recovery_indices:
            recovery_days += 1

        if (
            previous_long_run
            and candidate.sport.value == "RUN"
            and candidate.intensity.value == "HARD"
        ):
            violations.append(
                _violation(
                    "HARD_RUN_AFTER_LONG_RUN",
                    f"Hard run after long run on {day.iso_date}.",
                    dates=[day.iso_date],
                )
            )
        previous_long_run = candidate_index in index.long_run_indices

    if total_minutes > constraints.maxWeeklyMinutes:
        violations.append(
            _violation(
                "MAX_WEEKLY_MINUTES",
                "Weekly duration exceeds maximum.",
                values={"totalMinutes": total_minutes},
            )
        )

    if constraints.enforceMinimumVolume and total_minutes < constraints.minWeeklyMinutes:
        violations.append(
            _violation(
                "MIN_WEEKLY_MINUTES",
                "Weekly duration below enforced minimum.",
                values={"totalMinutes": total_minutes},
            )
        )

    if hard_sessions > constraints.maxHardSessions:
        violations.append(
            _violation(
                "MAX_HARD_SESSIONS",
                "Too many hard sessions scheduled.",
                values={"hardSessions": hard_sessions},
            )
        )

    if sport_counts["RUN"] > constraints.maxRunSessions:
        violations.append(_violation("MAX_RUN_SESSIONS", "Too many run sessions."))
    if sport_counts["BIKE"] > constraints.maxBikeSessions:
        violations.append(_violation("MAX_BIKE_SESSIONS", "Too many bike sessions."))
    if sport_counts["SWIM"] > constraints.maxSwimSessions:
        violations.append(_violation("MAX_SWIM_SESSIONS", "Too many swim sessions."))

    if recovery_days < 1:
        violations.append(
            _violation("MIN_RECOVERY_DAYS", "At least one recovery day is required.")
        )

    if strength_sessions > constraints.maxStrengthSessions:
        violations.append(
            _violation(
                "MAX_STRENGTH_SESSIONS",
                "Too many strength sessions scheduled.",
                values={"strengthSessions": strength_sessions},
            )
        )

    if (
        constraints.requiredStrengthSessionsMin > 0
        and strength_sessions < constraints.requiredStrengthSessionsMin
    ):
        violations.append(
            _violation(
                "MIN_STRENGTH_SESSIONS",
                "Not enough strength sessions scheduled.",
                values={
                    "strengthSessions": strength_sessions,
                    "required": constraints.requiredStrengthSessionsMin,
                },
            )
        )

    return violations


def _violation(
    code: str,
    message: str,
    *,
    dates: list[str] | None = None,
    candidateId: str | None = None,
    values: dict | None = None,
) -> ValidationIssue:
    return ValidationIssue(
        code=code,
        severity=ValidationSeverity.ERROR,
        message=message,
        dates=dates or [],
        candidateId=candidateId,
        values=values,
    )
