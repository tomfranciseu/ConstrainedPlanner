"""Pydantic models for PlanningRequest / PlanningResponse (contract v1.1)."""

from __future__ import annotations

from enum import Enum
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

CONTRACT_VERSION = "1.1"


class PlanningStatus(str, Enum):
    OPTIMAL = "OPTIMAL"
    FEASIBLE = "FEASIBLE"
    INFEASIBLE = "INFEASIBLE"
    ERROR = "ERROR"


class Sport(str, Enum):
    SWIM = "SWIM"
    BIKE = "BIKE"
    RUN = "RUN"
    STRENGTH = "STRENGTH"
    REST = "REST"
    OTHER = "OTHER"


class Intensity(str, Enum):
    REST = "REST"
    EASY = "EASY"
    MODERATE = "MODERATE"
    HARD = "HARD"
    RACE_SPECIFIC = "RACE_SPECIFIC"


class ValidationSeverity(str, Enum):
    INFO = "INFO"
    WARNING = "WARNING"
    ERROR = "ERROR"


class Weekday(str, Enum):
    MONDAY = "MONDAY"
    TUESDAY = "TUESDAY"
    WEDNESDAY = "WEDNESDAY"
    THURSDAY = "THURSDAY"
    FRIDAY = "FRIDAY"
    SATURDAY = "SATURDAY"
    SUNDAY = "SUNDAY"


class AthleteContext(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1)
    timezone: str = Field(min_length=1)


class Horizon(BaseModel):
    model_config = ConfigDict(extra="forbid")

    startDate: str
    days: int

    @field_validator("startDate")
    @classmethod
    def validate_start_date(cls, value: str) -> str:
        _validate_iso_date(value)
        return value

    @field_validator("days")
    @classmethod
    def validate_days(cls, value: int) -> int:
        if value != 7:
            raise ValueError("horizon.days must be 7 for MVP")
        return value


class PlanningConstraints(BaseModel):
    model_config = ConfigDict(extra="forbid")

    availableDays: list[Weekday]
    unavailableDates: list[str]
    restDates: list[str]
    swimDays: list[Weekday]
    targetWeeklyMinutes: int = Field(ge=0)
    minWeeklyMinutes: int = Field(ge=0)
    maxWeeklyMinutes: int = Field(ge=0)
    enforceMinimumVolume: bool
    defaultMaxMinutesPerDay: int = Field(ge=0)
    maxMinutesPerDate: dict[str, int]
    maxHardSessions: int = Field(ge=0)
    maxRunSessions: int = Field(ge=0)
    maxBikeSessions: int = Field(ge=0)
    maxSwimSessions: int = Field(ge=0)
    preferredLongBikeDay: Weekday | None = None
    preferredLongRunDay: Weekday | None = None
    forbiddenCandidateIds: list[str]
    maxStrengthSessions: int = Field(default=2, ge=0)
    strengthDays: list[Weekday] = Field(default_factory=list)
    requiredStrengthSessionsMin: int = Field(default=0, ge=0)

    @field_validator("unavailableDates", "restDates")
    @classmethod
    def validate_date_lists(cls, values: list[str]) -> list[str]:
        for value in values:
            _validate_iso_date(value)
        return values

    @field_validator("maxMinutesPerDate")
    @classmethod
    def validate_max_minutes_per_date(cls, value: dict[str, int]) -> dict[str, int]:
        for date_key, minutes in value.items():
            _validate_iso_date(date_key)
            if minutes < 0:
                raise ValueError("maxMinutesPerDate values must be non-negative")
        return value


class WorkoutCandidate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1)
    sport: Sport
    title: str = Field(min_length=1)
    durationMinutes: int = Field(ge=0)
    intensity: Intensity
    purpose: str
    tags: list[str]
    isKeyWorkout: bool
    isLongWorkout: bool
    allowedWeekdays: list[Weekday] | None


class RecentTrainingItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    sport: Sport
    date: str
    durationMinutes: int = Field(ge=0)
    intensity: Intensity
    trainingLoad: float = Field(ge=0)

    @field_validator("date")
    @classmethod
    def validate_date(cls, value: str) -> str:
        _validate_iso_date(value)
        return value


class RecentLoad(BaseModel):
    model_config = ConfigDict(extra="forbid")

    runMinutes7d: int = Field(ge=0)
    bikeMinutes7d: int = Field(ge=0)
    swimMinutes7d: int = Field(ge=0)
    totalMinutes7d: int = Field(ge=0)


class WellnessItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    date: str
    fatigueScore: float
    sorenessScore: float
    sleepHours: float = Field(ge=0)
    hrv: float | None

    @field_validator("date")
    @classmethod
    def validate_date(cls, value: str) -> str:
        _validate_iso_date(value)
        return value


class NearestRaceContext(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1)
    date: str
    priority: str
    daysUntil: int

    @field_validator("date")
    @classmethod
    def validate_date(cls, value: str) -> str:
        _validate_iso_date(value)
        return value

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, value: str) -> str:
        if value not in {"A", "B", "C"}:
            raise ValueError("priority must be A, B, or C")
        return value


class SeasonWeekContext(BaseModel):
    model_config = ConfigDict(extra="forbid")

    seasonPlanId: str = Field(min_length=1)
    phaseId: str = Field(min_length=1)
    phaseName: str = Field(min_length=1)
    weekIndexInPhase: int = Field(ge=0)
    nearestRace: NearestRaceContext | None = None


class PlanningContext(BaseModel):
    model_config = ConfigDict(extra="forbid")

    recentTraining: list[RecentTrainingItem]
    recentLoad: RecentLoad
    wellness: list[WellnessItem]
    season: SeasonWeekContext | None = None


class ObjectiveWeights(BaseModel):
    model_config = ConfigDict(extra="forbid")

    volumeCloseness: float | None = None
    sportDistribution: float | None = None
    preferredLongWorkoutDays: float | None = None
    loadSmoothing: float | None = None
    fatigueAvoidance: float | None = None
    variety: float | None = None


class PlanningRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    version: str
    requestId: UUID
    athlete: AthleteContext
    horizon: Horizon
    constraints: PlanningConstraints
    candidates: list[WorkoutCandidate]
    context: PlanningContext
    objectiveWeights: ObjectiveWeights | None = None

    @field_validator("version")
    @classmethod
    def validate_version(cls, value: str) -> str:
        if value != CONTRACT_VERSION:
            raise ValueError(f"version must be {CONTRACT_VERSION}")
        return value

    @model_validator(mode="after")
    def validate_candidates(self) -> PlanningRequest:
        candidate_ids = [candidate.id for candidate in self.candidates]
        if len(candidate_ids) != len(set(candidate_ids)):
            raise ValueError("Candidate IDs must be unique")

        has_rest_candidate = any(
            candidate.sport == Sport.REST
            and candidate.intensity == Intensity.REST
            and candidate.durationMinutes == 0
            for candidate in self.candidates
        )
        if not has_rest_candidate:
            raise ValueError(
                "candidates must include a REST candidate with sport REST, "
                "intensity REST, and durationMinutes 0"
            )

        for candidate in self.candidates:
            if candidate.sport == Sport.REST and candidate.intensity != Intensity.REST:
                raise ValueError("REST sport candidates must use intensity REST")
            if candidate.sport == Sport.REST and candidate.durationMinutes != 0:
                raise ValueError("REST sport candidates must have durationMinutes 0")

        return self


class ScheduledWorkout(BaseModel):
    model_config = ConfigDict(extra="forbid")

    date: str
    candidateId: str = Field(min_length=1)
    sport: Sport
    title: str = Field(min_length=1)
    durationMinutes: int = Field(ge=0)
    intensity: Intensity
    purpose: str
    isKeyWorkout: bool

    @field_validator("date")
    @classmethod
    def validate_date(cls, value: str) -> str:
        _validate_iso_date(value)
        return value


class ValidationIssue(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=1)
    severity: ValidationSeverity
    message: str = Field(min_length=1)
    dates: list[str] = Field(default_factory=list)
    candidateId: str | None = None
    values: dict[str, Any] | None = None

    @field_validator("dates")
    @classmethod
    def validate_dates(cls, values: list[str]) -> list[str]:
        for value in values:
            _validate_iso_date(value)
        return values


class SoftScore(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=1)
    weight: float
    penalty: float
    contribution: float


class PlanningValidation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    feasible: bool
    hardViolations: list[ValidationIssue]
    warnings: list[ValidationIssue]
    softScores: list[SoftScore]


class ExplanationFact(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=1)
    severity: ValidationSeverity
    message: str = Field(min_length=1)
    date: str | None = None
    candidateId: str | None = None
    values: dict[str, Any] | None = None

    @field_validator("date")
    @classmethod
    def validate_date(cls, value: str | None) -> str | None:
        if value is not None:
            _validate_iso_date(value)
        return value


class SolverMeta(BaseModel):
    model_config = ConfigDict(extra="forbid")

    rawStatus: str = Field(min_length=1)
    solveTimeMs: int = Field(ge=0)
    objectiveValue: float | None
    selectedCandidateIds: list[str]


class PlanningResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    version: str
    requestId: UUID
    status: PlanningStatus
    schedule: list[ScheduledWorkout]
    validation: PlanningValidation
    objectiveScore: float | None
    explanationFacts: list[ExplanationFact]
    solverMeta: SolverMeta

    @field_validator("version")
    @classmethod
    def validate_version(cls, value: str) -> str:
        if value != CONTRACT_VERSION:
            raise ValueError(f"version must be {CONTRACT_VERSION}")
        return value

    @model_validator(mode="after")
    def validate_status_semantics(self) -> PlanningResponse:
        if self.status in {PlanningStatus.OPTIMAL, PlanningStatus.FEASIBLE}:
            if not self.validation.feasible:
                raise ValueError("validation.feasible must be true for OPTIMAL and FEASIBLE")
            if self.objectiveScore is None:
                raise ValueError("objectiveScore must be a number for OPTIMAL and FEASIBLE")

        if self.status in {PlanningStatus.INFEASIBLE, PlanningStatus.ERROR}:
            if self.validation.feasible:
                raise ValueError("validation.feasible must be false for INFEASIBLE and ERROR")
            if self.objectiveScore is not None:
                raise ValueError("objectiveScore must be null for INFEASIBLE and ERROR")
            if self.schedule:
                raise ValueError("schedule must be empty for INFEASIBLE and ERROR")

        return self


def _validate_iso_date(value: str) -> None:
    if len(value) != 10 or value[4] != "-" or value[7] != "-":
        raise ValueError("Expected ISO date YYYY-MM-DD")
    year, month, day = value.split("-")
    if not (year.isdigit() and month.isdigit() and day.isdigit()):
        raise ValueError("Expected ISO date YYYY-MM-DD")
