# API Contracts (Next.js)

HTTP API surface for the web application. All routes are **Next.js App Router Route Handlers** unless noted. Request and response bodies are validated with **Zod**.

Authentication is stubbed for MVP. The MVP assumes a single active athlete. When authentication is introduced, all athlete-owned data must be scoped by authenticated user.

## Conventions

- Base path: `/api`
- JSON request and response bodies
- Success response pattern: `{ "data": T }`
- Error response pattern:

```json
{
  "error": {
    "code": "string",
    "message": "string",
    "details": {}
  }
}
```

- Public API routes are exposed by the Next.js app.
- The planner service is internal and must not be called from the browser.
- Intervals.icu is called server-side only.

## Status Values

Planner and plan statuses use uppercase enum values:

```text
OPTIMAL | FEASIBLE | INFEASIBLE | ERROR
```

HTTP status does not equal solver status.

- `OPTIMAL`, `FEASIBLE`, and `INFEASIBLE` planner results return HTTP `200` from app routes when the request itself is valid.
- Invalid app request bodies return HTTP `422`.
- Planner unreachable, invalid planner response, or planner runtime failure returns HTTP `502` unless a valid `ERROR` planner response is returned.

---

## Athlete

### `GET /api/athlete`

Return the active MVP athlete.

**Response 200**

```json
{
  "data": {
    "id": "cuid",
    "name": "Tom",
    "timezone": "Europe/Brussels"
  }
}
```

### `PUT /api/athlete`

Create or update the active MVP athlete.

**Request**

```json
{
  "name": "Tom",
  "timezone": "Europe/Brussels"
}
```

**Response 200**

```json
{
  "data": {
    "id": "cuid",
    "name": "Tom",
    "timezone": "Europe/Brussels"
  }
}
```

---

## Constraints

### `GET /api/athlete/constraints`

Return active `AthleteConstraints`.

**Response 200**

```json
{
  "data": {
    "athleteId": "cuid",
    "targetWeeklyMinutes": 480,
    "minWeeklyMinutes": 360,
    "maxWeeklyMinutes": 600,
    "maxHardSessions": 2,
    "maxRunSessions": 4,
    "maxBikeSessions": 4,
    "maxSwimSessions": 3,
    "availableDays": ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "SATURDAY", "SUNDAY"],
    "swimDays": ["TUESDAY", "FRIDAY"],
    "preferredLongBikeDay": "SATURDAY",
    "preferredLongRunDay": "SUNDAY",
    "unavailableDates": [],
    "objectiveWeights": {
      "volumeCloseness": 10,
      "sportDistribution": 5,
      "preferredLongWorkoutDays": 8,
      "loadSmoothing": 3,
      "fatigueAvoidance": 6
    }
  }
}
```

### `PUT /api/athlete/constraints`

Upsert active `AthleteConstraints`.

**Request**

```json
{
  "targetWeeklyMinutes": 480,
  "minWeeklyMinutes": 360,
  "maxWeeklyMinutes": 600,
  "enforceMinimumVolume": false,
  "maxHardSessions": 2,
  "maxRunSessions": 4,
  "maxBikeSessions": 4,
  "maxSwimSessions": 3,
  "availableDays": ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "SATURDAY", "SUNDAY"],
  "swimDays": ["TUESDAY", "FRIDAY"],
  "preferredLongBikeDay": "SATURDAY",
  "preferredLongRunDay": "SUNDAY",
  "unavailableDates": ["2026-05-20"],
  "objectiveWeights": {
    "volumeCloseness": 10,
    "sportDistribution": 5,
    "preferredLongWorkoutDays": 8,
    "loadSmoothing": 3,
    "fatigueAvoidance": 6
  }
}
```

---

## Plans

### `POST /api/plans/generate-week`

Generate a 7-day plan via the internal planner service and persist the stored plan.

**Request**

```json
{
  "horizonStartDate": "2026-05-19"
}
```

**Server steps**

1. Load active athlete, constraints, normalized activities, and wellness from Prisma.
2. Build `PlanningRequest` according to [`planning_contract.md`](./planning_contract.md).
3. Validate `PlanningRequest` with Zod.
4. Server-side `POST` to planner endpoint `{PLANNER_URL}/optimize/week`.
5. Validate `PlanningResponse` with Zod.
6. Persist:
   - `TrainingPlan`
   - `PlannedWorkout[]`
   - `PlanValidationResult[]`
7. Return the stored plan view.

**Response 200 — feasible or optimal**

```json
{
  "data": {
    "planId": "cuid",
    "status": "OPTIMAL",
    "startDate": "2026-05-19",
    "endDate": "2026-05-25",
    "objectiveScore": 247,
    "schedule": [
      {
        "id": "cuid",
        "date": "2026-05-19",
        "candidateId": "RUN_EASY_45",
        "sport": "RUN",
        "title": "Easy Run",
        "durationMinutes": 45,
        "intensity": "EASY",
        "purpose": "Aerobic maintenance",
        "isKeyWorkout": false
      }
    ],
    "validation": {
      "feasible": true,
      "hardViolations": [],
      "warnings": []
    },
    "explanationFacts": []
  }
}
```

**Response 200 — infeasible**

```json
{
  "data": {
    "planId": "cuid",
    "status": "INFEASIBLE",
    "startDate": "2026-05-19",
    "endDate": "2026-05-25",
    "objectiveScore": null,
    "schedule": [],
    "validation": {
      "feasible": false,
      "hardViolations": [
        {
          "code": "NO_AVAILABLE_TRAINING_DAYS",
          "message": "No available days can accept non-rest workouts."
        }
      ],
      "warnings": []
    },
    "explanationFacts": []
  }
}
```

**Response 422**

Invalid request body.

**Response 502**

Planner unreachable, planner timeout, or planner returned an invalid response.

### `GET /api/plans/:planId`

Return a stored plan by ID.

**Response 200**

```json
{
  "data": {
    "planId": "cuid",
    "status": "OPTIMAL",
    "startDate": "2026-05-19",
    "endDate": "2026-05-25",
    "objectiveScore": 247,
    "schedule": [],
    "validation": {
      "feasible": true,
      "hardViolations": [],
      "warnings": []
    },
    "explanationFacts": []
  }
}
```

### `GET /api/plans/latest`

Return the most recently generated stored plan for the active athlete.

---

## Plan Explanation

### `POST /api/plans/:planId/explain`

Generate a user-facing explanation for a stored plan.

**Request**

```json
{
  "mode": "deterministic"
}
```

`mode` may later support `"llm"`, but MVP should implement deterministic explanation first.

**Behavior**

- Load stored plan, planned workouts, validation, objective score, and explanation facts.
- Generate explanation text from stored facts.
- Do not mutate the schedule.
- Do not create candidate IDs.
- Do not generate workouts.
- Any requested schedule change must go through `/api/plans/generate-week` or a future replan endpoint.

**Response 200**

```json
{
  "data": {
    "message": "Your long bike was placed on Saturday because it matches your preferred long bike day and avoids a hard run the next day."
  }
}
```

---

## Intervals.icu

### `POST /api/intervals/sync`

Trigger import of recent completed activities.

**Request**

```json
{
  "daysBack": 90
}
```

If omitted, `daysBack` defaults to `90`.

**Response 200**

```json
{
  "data": {
    "imported": 12,
    "updated": 3,
    "skipped": 1,
    "lastSyncAt": "2026-05-17T10:00:00Z"
  }
}
```

**Response 502**

Intervals.icu unreachable, rate-limited after retry, or invalid response.

### `GET /api/intervals/status`

Connection status and `lastSyncAt`.

**Response 200**

```json
{
  "data": {
    "connected": true,
    "lastSyncAt": "2026-05-17T10:00:00Z"
  }
}
```

---

## Activities

### `GET /api/activities`

List normalized imported activities for the active athlete.

Query parameters:

```text
since=ISO date string
sport=SWIM|BIKE|RUN|STRENGTH|OTHER
limit=50
cursor=cuid
```

**Response 200**

```json
{
  "data": {
    "items": [
      {
        "id": "cuid",
        "sport": "RUN",
        "startTime": "2026-05-16T07:30:00Z",
        "durationMinutes": 45,
        "distanceMeters": 9000,
        "trainingLoad": 52,
        "intensity": "EASY"
      }
    ],
    "nextCursor": null
  }
}
```

---

## Season planning

See [`season_planning.md`](./season_planning.md). Season blueprints are web-only; weekly generation calls the planner per week.

| Method | Path | Notes |
|--------|------|-------|
| POST | `/api/seasons` | Create season; optional `templateId` |
| GET | `/api/seasons` | List seasons for active athlete |
| GET | `/api/seasons/:id` | Full blueprint |
| PUT | `/api/seasons/:id` | Update metadata / status |
| PUT | `/api/seasons/:id/phases` | Replace phase array |
| PUT | `/api/seasons/:id/races` | Replace races |
| PUT | `/api/seasons/:id/supplements` | Replace supplement schedules |
| POST | `/api/seasons/:id/generate-weeks` | Body: `{ horizonStartDate?, weeks: 1..4 }` |
| GET | `/api/seasons/:id/plans` | Training plans linked to season |

---

## Planner Service — Internal Only

The planner service is not exposed to the browser.

| Method | Path | Body |
|--------|------|------|
| POST | `{PLANNER_URL}/optimize/week` | `PlanningRequest` |
| GET | `{PLANNER_URL}/health` | — |

The web app uses server-side environment variables:

```text
PLANNER_URL
PLANNER_API_SECRET optional
```

Never expose these variables to the browser.

---

## Type Sharing

| Artifact | Location |
|----------|----------|
| Shared JSON schemas | `packages/contracts/` |
| Zod planning schemas | `apps/web/lib/contracts/planning.ts` |
| API DTOs | colocated with route handlers or `apps/web/lib/api/types.ts` |
| Pydantic models | `apps/planner/app/models.py` |

Keep field names identical to [`planning_contract.md`](./planning_contract.md).

---

## Rate Limiting — Post-MVP

- `/api/plans/generate-week` is expensive; limit per user or active athlete per hour.
- `/api/intervals/sync` should be rate-limited and debounced.
