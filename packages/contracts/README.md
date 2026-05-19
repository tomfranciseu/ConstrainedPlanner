# @constrained-planner/contracts

Shared planning contract artifacts aligned with `docs/planning_contract.md`.

| File | Purpose |
|------|---------|
| `planning-request.schema.json` | JSON Schema for `PlanningRequest` v1.1 |
| `planning-response.schema.json` | JSON Schema for `PlanningResponse` v1.1 |
| `season-plan.schema.json` | JSON Schema for season blueprint (web-only, not sent to planner) |
| `fixtures/` | Golden JSON fixtures for tests |

Runtime validation:

- TypeScript: `apps/web/lib/contracts/planning.ts` (Zod)
- Python: `apps/planner/app/models.py` (Pydantic)
