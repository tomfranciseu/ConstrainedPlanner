from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

from app.models import Intensity, Sport, Weekday, WorkoutCandidate


@dataclass(frozen=True)
class DayInfo:
    index: int
    iso_date: str
    weekday: Weekday


@dataclass
class CandidateIndex:
    candidates: list[WorkoutCandidate]
    rest_indices: list[int]
    hard_indices: list[int]
    swim_indices: list[int]
    run_indices: list[int]
    bike_indices: list[int]
    long_run_indices: list[int]
    long_bike_indices: list[int]
    hard_run_indices: list[int]
    strength_indices: list[int]
    recovery_indices: list[int]
    forbidden_indices: set[int]
    id_to_index: dict[str, int]

    def duration(self, index: int) -> int:
        return self.candidates[index].durationMinutes

    def candidate(self, index: int) -> WorkoutCandidate:
        return self.candidates[index]


def parse_iso_date(value: str) -> date:
    year, month, day = value.split("-")
    return date(int(year), int(month), int(day))


def weekday_from_date(value: date) -> Weekday:
    names = [
        Weekday.MONDAY,
        Weekday.TUESDAY,
        Weekday.WEDNESDAY,
        Weekday.THURSDAY,
        Weekday.FRIDAY,
        Weekday.SATURDAY,
        Weekday.SUNDAY,
    ]
    return names[value.weekday()]


def build_day_infos(start_date: str, days: int) -> list[DayInfo]:
    start = parse_iso_date(start_date)
    infos: list[DayInfo] = []
    for index in range(days):
        current = start + timedelta(days=index)
        infos.append(
            DayInfo(
                index=index,
                iso_date=current.isoformat(),
                weekday=weekday_from_date(current),
            )
        )
    return infos


def is_hard_candidate(candidate: WorkoutCandidate) -> bool:
    return candidate.intensity in {Intensity.HARD, Intensity.RACE_SPECIFIC}


def is_recovery_candidate(candidate: WorkoutCandidate) -> bool:
    if candidate.sport == Sport.REST or candidate.intensity == Intensity.REST:
        return True
    tags = {tag.lower() for tag in candidate.tags}
    return "recovery" in tags


def sort_candidates(candidates: list[WorkoutCandidate]) -> list[WorkoutCandidate]:
    return sorted(candidates, key=lambda candidate: candidate.id)


def build_candidate_index(
    candidates: list[WorkoutCandidate],
    forbidden_ids: list[str],
) -> CandidateIndex:
    sorted_candidates = sort_candidates(candidates)
    id_to_index = {candidate.id: index for index, candidate in enumerate(sorted_candidates)}
    forbidden_indices = {
        id_to_index[candidate_id]
        for candidate_id in forbidden_ids
        if candidate_id in id_to_index
    }

    rest_indices: list[int] = []
    hard_indices: list[int] = []
    swim_indices: list[int] = []
    run_indices: list[int] = []
    bike_indices: list[int] = []
    long_run_indices: list[int] = []
    long_bike_indices: list[int] = []
    hard_run_indices: list[int] = []
    strength_indices: list[int] = []
    recovery_indices: list[int] = []

    for index, candidate in enumerate(sorted_candidates):
        if (
            candidate.sport == Sport.REST
            and candidate.intensity == Intensity.REST
            and candidate.durationMinutes == 0
        ):
            rest_indices.append(index)
        if is_hard_candidate(candidate):
            hard_indices.append(index)
        if candidate.sport == Sport.SWIM:
            swim_indices.append(index)
        if candidate.sport == Sport.RUN:
            run_indices.append(index)
            if candidate.isLongWorkout:
                long_run_indices.append(index)
            if candidate.intensity == Intensity.HARD:
                hard_run_indices.append(index)
        if candidate.sport == Sport.BIKE:
            bike_indices.append(index)
            if candidate.isLongWorkout:
                long_bike_indices.append(index)
        if candidate.sport == Sport.STRENGTH:
            strength_indices.append(index)
        if is_recovery_candidate(candidate):
            recovery_indices.append(index)

    return CandidateIndex(
        candidates=sorted_candidates,
        rest_indices=rest_indices,
        hard_indices=hard_indices,
        swim_indices=swim_indices,
        run_indices=run_indices,
        bike_indices=bike_indices,
        long_run_indices=long_run_indices,
        long_bike_indices=long_bike_indices,
        hard_run_indices=hard_run_indices,
        strength_indices=strength_indices,
        recovery_indices=recovery_indices,
        forbidden_indices=forbidden_indices,
        id_to_index=id_to_index,
    )


def default_sport_targets(max_run: int, max_bike: int, max_swim: int) -> dict[Sport, int]:
    return {
        Sport.RUN: min(3, max_run),
        Sport.BIKE: min(2, max_bike),
        Sport.SWIM: min(2, max_swim),
    }


def minimum_sport_sessions(
    max_run: int,
    max_bike: int,
    max_swim: int,
    *,
    has_swim_days: bool,
) -> dict[Sport, int]:
    """Hard weekly floors so the solver cannot satisfy volume with a single sport."""
    minimums: dict[Sport, int] = {
        Sport.RUN: 1 if max_run >= 1 else 0,
        Sport.BIKE: 1 if max_bike >= 1 else 0,
        Sport.SWIM: 1 if max_swim >= 1 and has_swim_days else 0,
    }
    return minimums
