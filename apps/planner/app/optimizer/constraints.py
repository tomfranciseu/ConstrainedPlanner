from __future__ import annotations

from ortools.sat.python import cp_model

from app.models import PlanningConstraints, PlanningRequest, Sport
from app.optimizer.candidates import (
    CandidateIndex,
    DayInfo,
    minimum_sport_sessions,
    is_hard_candidate,
)


def add_assignment_constraints(
    model: cp_model.CpModel,
    x: dict[tuple[int, int], cp_model.IntVar],
    day_count: int,
    candidate_count: int,
) -> None:
    for day_index in range(day_count):
        model.Add(
            sum(x[day_index, candidate_index] for candidate_index in range(candidate_count))
            == 1
        )


def add_hard_constraints(
    model: cp_model.CpModel,
    x: dict[tuple[int, int], cp_model.IntVar],
    request: PlanningRequest,
    days: list[DayInfo],
    index: CandidateIndex,
    day_minutes: dict[int, cp_model.IntVar],
) -> None:
    constraints = request.constraints
    available_days = set(constraints.availableDays)
    unavailable_dates = set(constraints.unavailableDates)
    rest_dates = set(constraints.restDates)
    swim_days = set(constraints.swimDays)
    strength_days = set(constraints.strengthDays)

    for candidate_index in index.forbidden_indices:
        for day in days:
            model.Add(x[day.index, candidate_index] == 0)

    for day in days:
        force_rest = (
            day.iso_date in unavailable_dates
            or day.iso_date in rest_dates
            or day.weekday not in available_days
        )
        if force_rest:
            _force_rest_day(model, x, day.index, index)
            continue

        for candidate_index, candidate in enumerate(index.candidates):
            if candidate.allowedWeekdays is not None:
                allowed = set(candidate.allowedWeekdays)
                if day.weekday not in allowed:
                    model.Add(x[day.index, candidate_index] == 0)

            if candidate.sport == Sport.SWIM and day.weekday not in swim_days:
                model.Add(x[day.index, candidate_index] == 0)

            if (
                candidate.sport == Sport.STRENGTH
                and strength_days
                and day.weekday not in strength_days
            ):
                model.Add(x[day.index, candidate_index] == 0)

        day_cap = constraints.maxMinutesPerDate.get(
            day.iso_date,
            constraints.defaultMaxMinutesPerDay,
        )
        model.Add(day_minutes[day.index] <= day_cap)

    model.Add(
        sum(day_minutes[day.index] for day in days) <= constraints.maxWeeklyMinutes
    )

    if constraints.enforceMinimumVolume:
        model.Add(
            sum(day_minutes[day.index] for day in days) >= constraints.minWeeklyMinutes
        )

    if index.hard_indices:
        model.Add(
            sum(
                x[day.index, candidate_index]
                for day in days
                for candidate_index in index.hard_indices
            )
            <= constraints.maxHardSessions
        )

    for day_index in range(len(days) - 1):
        hard_today = sum(
            x[day_index, candidate_index] for candidate_index in index.hard_indices
        )
        hard_next = sum(
            x[day_index + 1, candidate_index]
            for candidate_index in index.hard_indices
        )
        model.Add(hard_today + hard_next <= 1)

    model.Add(
        sum(
            x[day.index, candidate_index]
            for day in days
            for candidate_index in index.run_indices
        )
        <= constraints.maxRunSessions
    )
    model.Add(
        sum(
            x[day.index, candidate_index]
            for day in days
            for candidate_index in index.bike_indices
        )
        <= constraints.maxBikeSessions
    )
    model.Add(
        sum(
            x[day.index, candidate_index]
            for day in days
            for candidate_index in index.swim_indices
        )
        <= constraints.maxSwimSessions
    )

    if index.strength_indices:
        model.Add(
            sum(
                x[day.index, candidate_index]
                for day in days
                for candidate_index in index.strength_indices
            )
            <= constraints.maxStrengthSessions
        )
        if constraints.requiredStrengthSessionsMin > 0:
            model.Add(
                sum(
                    x[day.index, candidate_index]
                    for day in days
                    for candidate_index in index.strength_indices
                )
                >= constraints.requiredStrengthSessionsMin
            )

    sport_minimums = minimum_sport_sessions(
        constraints.maxRunSessions,
        constraints.maxBikeSessions,
        constraints.maxSwimSessions,
        has_swim_days=bool(swim_days),
    )
    if index.run_indices and sport_minimums[Sport.RUN] > 0:
        model.Add(
            sum(
                x[day.index, candidate_index]
                for day in days
                for candidate_index in index.run_indices
            )
            >= sport_minimums[Sport.RUN]
        )
    if index.bike_indices and sport_minimums[Sport.BIKE] > 0:
        model.Add(
            sum(
                x[day.index, candidate_index]
                for day in days
                for candidate_index in index.bike_indices
            )
            >= sport_minimums[Sport.BIKE]
        )
    if index.swim_indices and sport_minimums[Sport.SWIM] > 0:
        model.Add(
            sum(
                x[day.index, candidate_index]
                for day in days
                for candidate_index in index.swim_indices
            )
            >= sport_minimums[Sport.SWIM]
        )

    for candidate_index, candidate in enumerate(index.candidates):
        if candidate_index in index.rest_indices:
            continue
        model.Add(
            sum(x[day.index, candidate_index] for day in days) <= 1
        )

    if index.long_bike_indices:
        model.Add(
            sum(
                x[day.index, candidate_index]
                for day in days
                for candidate_index in index.long_bike_indices
            )
            <= 1
        )
    if index.long_run_indices:
        model.Add(
            sum(
                x[day.index, candidate_index]
                for day in days
                for candidate_index in index.long_run_indices
            )
            <= 1
        )

    if index.recovery_indices:
        model.Add(
            sum(
                x[day.index, candidate_index]
                for day in days
                for candidate_index in index.recovery_indices
            )
            >= 1
        )

    for day_index in range(1, len(days)):
        for previous_index in index.long_run_indices:
            for current_index in index.hard_run_indices:
                model.Add(
                    x[day_index - 1, previous_index] + x[day_index, current_index] <= 1
                )


def _force_rest_day(
    model: cp_model.CpModel,
    x: dict[tuple[int, int], cp_model.IntVar],
    day_index: int,
    index: CandidateIndex,
) -> None:
    if not index.rest_indices:
        return
    model.Add(
        sum(x[day_index, candidate_index] for candidate_index in index.rest_indices)
        == 1
    )
    for candidate_index in range(len(index.candidates)):
        if candidate_index not in index.rest_indices:
            model.Add(x[day_index, candidate_index] == 0)


def bind_day_minutes(
    model: cp_model.CpModel,
    x: dict[tuple[int, int], cp_model.IntVar],
    day_minutes: dict[int, cp_model.IntVar],
    days: list[DayInfo],
    index: CandidateIndex,
    max_weekly_minutes: int,
) -> None:
    for day in days:
        model.Add(
            day_minutes[day.index]
            == sum(
                x[day.index, candidate_index] * index.duration(candidate_index)
                for candidate_index in range(len(index.candidates))
            )
        )
        model.Add(day_minutes[day.index] >= 0)
        model.Add(day_minutes[day.index] <= max_weekly_minutes)
