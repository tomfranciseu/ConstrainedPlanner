from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.models import PlanningRequest, PlanningResponse
from app.optimizer import optimize_week

app = FastAPI(
    title="ConstrainedPlanner",
    description="Stateless constraint-based triathlon week planner",
    version="0.0.0",
)


@app.exception_handler(RequestValidationError)
async def request_validation_handler(
    _request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Invalid PlanningRequest payload.",
                "details": exc.errors(),
            }
        },
    )


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "planner"}


@app.post("/optimize/week", response_model=PlanningResponse)
def optimize_week_endpoint(payload: PlanningRequest) -> PlanningResponse:
    return optimize_week(payload)
