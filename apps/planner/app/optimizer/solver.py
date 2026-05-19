from __future__ import annotations

import time
from ortools.sat.python import cp_model

from app.models import PlanningRequest, PlanningResponse, PlanningStatus
from app.optimizer.candidates import build_candidate_index, build_day_infos
from app.optimizer.constraints import (
    add_assignment_constraints,
    add_hard_constraints,
    bind_day_minutes,
)
from app.optimizer.diagnostics import run_pre_solve_diagnostics
from app.optimizer.objective import add_soft_objectives
from app.optimizer.response_builder import (
    build_error_response,
    build_infeasible_response,
    build_success_response,
)
from app.optimizer.types import Assignment

SOLVER_TIME_LIMIT_SECONDS = 8.0


def optimize_week(request: PlanningRequest) -> PlanningResponse:
    diagnostics = run_pre_solve_diagnostics(request)
    if diagnostics.blocking:
        return build_infeasible_response(request, diagnostics.issues)

    days = build_day_infos(request.horizon.startDate, request.horizon.days)
    index = build_candidate_index(
        request.candidates,
        request.constraints.forbiddenCandidateIds,
    )
    day_count = len(days)
    candidate_count = len(index.candidates)

    model = cp_model.CpModel()
    x: dict[tuple[int, int], cp_model.IntVar] = {}
    for day in days:
        for candidate_index in range(candidate_count):
            x[day.index, candidate_index] = model.NewBoolVar(
                f"x_{day.index}_{candidate_index}"
            )

    day_minutes: dict[int, cp_model.IntVar] = {
        day.index: model.NewIntVar(
            0,
            request.constraints.maxWeeklyMinutes,
            f"day_minutes_{day.index}",
        )
        for day in days
    }

    add_assignment_constraints(model, x, day_count, candidate_count)
    bind_day_minutes(
        model,
        x,
        day_minutes,
        days,
        index,
        request.constraints.maxWeeklyMinutes,
    )
    add_hard_constraints(model, x, request, days, index, day_minutes)
    weighted_penalties = add_soft_objectives(
        model,
        x,
        request,
        days,
        index,
        day_minutes,
        request.constraints.maxWeeklyMinutes,
    )

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = SOLVER_TIME_LIMIT_SECONDS
    solver.parameters.num_search_workers = 1
    solver.parameters.random_seed = 1

    started = time.perf_counter()
    raw_status = solver.Solve(model)
    solve_time_ms = int((time.perf_counter() - started) * 1000)

    status = _map_solver_status(raw_status)
    if status == PlanningStatus.INFEASIBLE:
        post_issues = diagnostics.issues or []
        return build_infeasible_response(request, post_issues)

    if status == PlanningStatus.ERROR:
        return build_error_response(
            request,
            raw_status_name=_status_name(raw_status),
            solve_time_ms=solve_time_ms,
        )

    assignment = _extract_assignment(solver, x, days, index)
    objective_value = int(solver.ObjectiveValue())

    return build_success_response(
        request=request,
        days=days,
        index=index,
        assignment=assignment,
        status=status,
        objective_value=objective_value,
        solve_time_ms=solve_time_ms,
        raw_status=_status_name(raw_status),
        weighted_penalties=weighted_penalties,
        solver=solver,
    )


def _map_solver_status(raw_status: cp_model.CpSolverStatus) -> PlanningStatus:
    if raw_status == cp_model.OPTIMAL:
        return PlanningStatus.OPTIMAL
    if raw_status == cp_model.FEASIBLE:
        return PlanningStatus.FEASIBLE
    if raw_status == cp_model.INFEASIBLE:
        return PlanningStatus.INFEASIBLE
    return PlanningStatus.ERROR


def _status_name(raw_status: cp_model.CpSolverStatus) -> str:
    return solver_status_name(raw_status)


def solver_status_name(raw_status: cp_model.CpSolverStatus) -> str:
    mapping = {
        cp_model.OPTIMAL: "OPTIMAL",
        cp_model.FEASIBLE: "FEASIBLE",
        cp_model.INFEASIBLE: "INFEASIBLE",
        cp_model.UNKNOWN: "UNKNOWN",
        cp_model.MODEL_INVALID: "MODEL_INVALID",
    }
    return mapping.get(raw_status, "UNKNOWN")


def _extract_assignment(
    solver: cp_model.CpSolver,
    x: dict[tuple[int, int], cp_model.IntVar],
    days,
    index,
) -> Assignment:
    by_day: dict[int, int] = {}
    for day in days:
        selected = index.rest_indices[0] if index.rest_indices else 0
        for candidate_index in range(len(index.candidates)):
            if solver.Value(x[day.index, candidate_index]) == 1:
                selected = candidate_index
                break
        by_day[day.index] = selected
    return Assignment(by_day=by_day)
