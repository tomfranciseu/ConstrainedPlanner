from ortools.sat.python import cp_model

from app.models import PlanningStatus
from app.optimizer.solver import _map_solver_status, solver_status_name


def test_unknown_maps_to_error() -> None:
    assert _map_solver_status(cp_model.UNKNOWN) == PlanningStatus.ERROR


def test_model_invalid_maps_to_error() -> None:
    assert _map_solver_status(cp_model.MODEL_INVALID) == PlanningStatus.ERROR


def test_infeasible_maps_to_infeasible() -> None:
    assert _map_solver_status(cp_model.INFEASIBLE) == PlanningStatus.INFEASIBLE


def test_status_name_does_not_map_unknown_to_infeasible() -> None:
    assert solver_status_name(cp_model.UNKNOWN) == "UNKNOWN"
