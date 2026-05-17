from fastapi import FastAPI, HTTPException

app = FastAPI(
    title="ConstrainedPlanner",
    description="Stateless constraint-based triathlon week planner",
    version="0.0.0",
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "planner"}


@app.post("/optimize/week")
def optimize_week() -> None:
    # Scaffold placeholder — implement CP-SAT optimizer in a later task.
    raise HTTPException(
        status_code=501,
        detail="POST /optimize/week is not implemented yet",
    )
