from __future__ import annotations

from ortools.sat.python import cp_model

from app.models import (
    CONTRACT_VERSION,
    ExplanationFact,
    PlanningRequest,
    PlanningResponse,
    PlanningStatus,
    PlanningValidation,
    ScheduledWorkout,
    SoftScore,
    SolverMeta,
    ValidationIssue,
    ValidationSeverity,
)
from app.explanations.facts import build_explanation_facts, build_infeasible_facts
from app.optimizer.candidates import CandidateIndex, DayInfo
from app.optimizer.objective import WeightedPenalty
from app.optimizer.types import Assignment
from app.validation.hard_checks import verify_hard_constraints


def build_success_response(
    *,
    request: PlanningRequest,
    days: list[DayInfo],
    index: CandidateIndex,
    assignment: Assignment,
    status: PlanningStatus,
    objective_value: int,
    solve_time_ms: int,
    raw_status: str,
    weighted_penalties: list[WeightedPenalty],
    solver: cp_model.CpSolver,
) -> PlanningResponse:
    schedule = _build_schedule(days, index, assignment)
    hard_violations = verify_hard_constraints(request, days, index, assignment)
    if hard_violations:
        return build_infeasible_response(request, hard_violations)

    soft_scores = _build_soft_scores(weighted_penalties, solver)
    explanation_facts = build_explanation_facts(
        request,
        days,
        index,
        assignment,
        weighted_penalties=weighted_penalties,
        solver=solver,
    )
    selected_ids = [schedule_entry.candidateId for schedule_entry in schedule]

    return PlanningResponse(
        version=CONTRACT_VERSION,
        requestId=request.requestId,
        status=status,
        schedule=schedule,
        validation=PlanningValidation(
            feasible=True,
            hardViolations=[],
            warnings=[],
            softScores=soft_scores,
        ),
        objectiveScore=float(objective_value),
        explanationFacts=explanation_facts,
        solverMeta=SolverMeta(
            rawStatus=raw_status,
            solveTimeMs=solve_time_ms,
            objectiveValue=float(objective_value),
            selectedCandidateIds=selected_ids,
        ),
    )


def build_infeasible_response(
    request: PlanningRequest,
    issues: list[ValidationIssue],
) -> PlanningResponse:
    return PlanningResponse(
        version=CONTRACT_VERSION,
        requestId=request.requestId,
        status=PlanningStatus.INFEASIBLE,
        schedule=[],
        validation=PlanningValidation(
            feasible=False,
            hardViolations=issues,
            warnings=[],
            softScores=[],
        ),
        objectiveScore=None,
        explanationFacts=build_infeasible_facts(issues),
        solverMeta=SolverMeta(
            rawStatus="INFEASIBLE",
            solveTimeMs=0,
            objectiveValue=None,
            selectedCandidateIds=[],
        ),
    )


def build_error_response(
    request: PlanningRequest,
    *,
    raw_status_name: str,
    solve_time_ms: int,
) -> PlanningResponse:
    return PlanningResponse(
        version=CONTRACT_VERSION,
        requestId=request.requestId,
        status=PlanningStatus.ERROR,
        schedule=[],
        validation=PlanningValidation(
            feasible=False,
            hardViolations=[
                ValidationIssue(
                    code="SOLVER_ERROR",
                    severity=ValidationSeverity.ERROR,
                    message=f"Solver ended with status {raw_status_name}.",
                    values={"rawStatus": raw_status_name},
                )
            ],
            warnings=[],
            softScores=[],
        ),
        objectiveScore=None,
        explanationFacts=[
            ExplanationFact(
                code="INFEASIBLE_REASON",
                severity=ValidationSeverity.ERROR,
                message=f"Planner could not produce a valid schedule ({raw_status_name}).",
                values={"reason": raw_status_name},
            )
        ],
        solverMeta=SolverMeta(
            rawStatus=raw_status_name,
            solveTimeMs=solve_time_ms,
            objectiveValue=None,
            selectedCandidateIds=[],
        ),
    )


def _build_schedule(
    days: list[DayInfo],
    index: CandidateIndex,
    assignment: Assignment,
) -> list[ScheduledWorkout]:
    schedule: list[ScheduledWorkout] = []
    for day in days:
        candidate = index.candidate(assignment.by_day[day.index])
        schedule.append(
            ScheduledWorkout(
                date=day.iso_date,
                candidateId=candidate.id,
                sport=candidate.sport,
                title=candidate.title,
                durationMinutes=candidate.durationMinutes,
                intensity=candidate.intensity,
                purpose=candidate.purpose,
                isKeyWorkout=candidate.isKeyWorkout,
            )
        )
    return schedule


def _build_soft_scores(
    weighted_penalties: list[WeightedPenalty],
    solver: cp_model.CpSolver,
) -> list[SoftScore]:
    aggregated: dict[str, dict] = {}
    for weighted in weighted_penalties:
        penalty = float(solver.Value(weighted.variable))
        contribution = float(weighted.weight * penalty)
        bucket = aggregated.setdefault(
            weighted.code,
            {"weight": float(weighted.weight), "penalty": 0.0, "contribution": 0.0},
        )
        bucket["penalty"] += penalty
        bucket["contribution"] += contribution

    return [
        SoftScore(
            code=code,
            weight=values["weight"],
            penalty=values["penalty"],
            contribution=values["contribution"],
        )
        for code, values in sorted(aggregated.items())
    ]
