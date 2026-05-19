# Planning Contract

Versioned JSON contract between the Next.js web app and the Python planner service.

The web app **builds** `PlanningRequest`.  
The planner **returns** `PlanningResponse`.  
Neither side should use ad-hoc fields outside this contract.

**Current version:** `1.1` (weekly planner). Season blueprints use a separate contract — see `docs/season_planning.md`.

## Contract Principles

- Field names must match across:
  - shared JSON schema
  - TypeScript Zod schemas
  - Python Pydantic models
- The planner receives normalized planning context only.
- The planner must not receive raw Intervals.icu payloads.
- The planner must not invent candidates.
- REST/recovery is represented as a candidate.
- The planner selects exactly one candidate per day.
- Infeasible planning is a valid response, not an HTTP error.

---

## Shared Enums

### `PlanStatus`

```text
OPTIMAL | FEASIBLE | INFEASIBLE | ERROR
```

### `Sport`

```text
SWIM | BIKE | RUN | STRENGTH | REST | OTHER
```

### `Intensity`

```text
REST | EASY | MODERATE | HARD | RACE_SPECIFIC
```

### `ValidationSeverity`

```text
INFO | WARNING | ERROR
```

---

## `PlanningRequest`

```json
{
  "version": "1.1",
  "requestId": "uuid",
  "athlete": {
    "id": "cuid",
    "timezone": "Europe/Brussels"
  },
  "horizon": {
    "startDate": "2026-05-19",
    "days": 7
  },
  "constraints": {
    "availableDays": ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "SATURDAY", "SUNDAY"],
    "unavailableDates": ["2026-05-20"],
    "restDates": ["2026-05-20"],
    "swimDays": ["TUESDAY", "FRIDAY"],
    "targetWeeklyMinutes": 480,
    "minWeeklyMinutes": 360,
    "maxWeeklyMinutes": 600,
    "enforceMinimumVolume": false,
    "defaultMaxMinutesPerDay": 120,
    "maxMinutesPerDate": {
      "2026-05-23": 180
    },
    "maxHardSessions": 2,
    "maxRunSessions": 4,
    "maxBikeSessions": 4,
    "maxSwimSessions": 3,
    "preferredLongBikeDay": "SATURDAY",
    "preferredLongRunDay": "SUNDAY",
    "forbiddenCandidateIds": [],
    "maxStrengthSessions": 2,
    "strengthDays": ["MONDAY", "WEDNESDAY"],
    "requiredStrengthSessionsMin": 0
  },
  "candidates": [
    {
      "id": "RUN_EASY_45",
      "sport": "RUN",
      "title": "Easy Run",
      "durationMinutes": 45,
      "intensity": "EASY",
      "purpose": "Aerobic maintenance",
      "tags": ["aerobic", "low-impact"],
      "isKeyWorkout": false,
      "isLongWorkout": false,
      "allowedWeekdays": null
    },
    {
      "id": "REST",
      "sport": "REST",
      "title": "Rest Day",
      "durationMinutes": 0,
      "intensity": "REST",
      "purpose": "Recovery",
      "tags": ["recovery"],
      "isKeyWorkout": false,
      "isLongWorkout": false,
      "allowedWeekdays": null
    }
  ],
  "context": {
    "recentTraining": [
      {
        "sport": "RUN",
        "date": "2026-05-16",
        "durationMinutes": 45,
        "intensity": "EASY",
        "trainingLoad": 52
      }
    ],
    "recentLoad": {
      "runMinutes7d": 90,
      "bikeMinutes7d": 120,
      "swimMinutes7d": 60,
      "totalMinutes7d": 270
    },
    "wellness": [
      {
        "date": "2026-05-18",
        "fatigueScore": 3,
        "sorenessScore": 2,
        "sleepHours": 7.5,
        "hrv": null
      }
    ]
  },
  "objectiveWeights": {
    "volumeCloseness": 10,
    "sportDistribution": 5,
    "preferredLongWorkoutDays": 8,
    "loadSmoothing": 3,
    "fatigueAvoidance": 6,
    "variety": 2
  }
}
```

### Request Field Notes

| Field | Required | Description |
|-------|----------|-------------|
| `version` | yes | Contract version. |
| `requestId` | yes | Correlation ID for logs, persistence, and debugging. |
| `athlete` | yes | Minimal athlete identity/context required by planner. |
| `horizon` | yes | MVP uses exactly 7 days. |
| `constraints` | yes | Hard constraints and planning preferences. |
| `candidates` | yes | Fixed candidate library. Includes REST candidate. |
| `context` | yes | Normalized recent training and wellness context. |
| `objectiveWeights` | no | Defaults applied by planner if omitted. |

### Candidate Rules

- Candidate IDs are stable strings.
- Candidate IDs must be unique within a request.
- The planner may only select candidates included in `request.candidates`.
- The planner must not create new candidate IDs.
- REST must be included as a candidate with:
  - `sport = REST`
  - `durationMinutes = 0`
  - `intensity = REST`

### Hard vs Soft Semantics

Hard constraints must be enforced as CP-SAT constraints.

Examples:

- unavailable days
- rest dates
- forbidden candidate IDs
- max weekly minutes
- max hard-session count
- swim-only days
- max sessions per sport
- one candidate per day

Soft constraints are optimized as weighted penalties.

Examples:

- target weekly volume closeness
- preferred long-bike day
- preferred long-run day
- sport distribution
- variety
- load smoothing
- fatigue avoidance

`minWeeklyMinutes` is hard only when `enforceMinimumVolume = true`. Otherwise it is a soft preference.

---

## `PlanningResponse`

```json
{
  "version": "1.1",
  "requestId": "uuid",
  "status": "OPTIMAL",
  "schedule": [
    {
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
    "warnings": [],
    "softScores": [
      {
        "code": "VOLUME_CLOSENESS",
        "weight": 10,
        "penalty": 20,
        "contribution": 200
      }
    ]
  },
  "objectiveScore": 247,
  "explanationFacts": [
    {
      "code": "PREFERRED_LONG_BIKE_DAY_USED",
      "severity": "INFO",
      "message": "Long bike placed on preferred day.",
      "date": "2026-05-23",
      "candidateId": "BIKE_LONG_120",
      "values": {
        "preferredDay": "SATURDAY"
      }
    }
  ],
  "solverMeta": {
    "rawStatus": "OPTIMAL",
    "solveTimeMs": 42,
    "objectiveValue": 247,
    "selectedCandidateIds": ["RUN_EASY_45"]
  }
}
```

### Response Field Notes

| Field | Required | Description |
|-------|----------|-------------|
| `version` | yes | Contract version. |
| `requestId` | yes | Echo of request ID. |
| `status` | yes | `OPTIMAL`, `FEASIBLE`, `INFEASIBLE`, or `ERROR`. |
| `schedule` | yes | Selected candidate per day. Empty for `INFEASIBLE` or `ERROR`. |
| `validation` | yes | Feasibility, hard violations, warnings, and soft objective details. |
| `objectiveScore` | yes | Number for `OPTIMAL`/`FEASIBLE`; `null` for `INFEASIBLE`/`ERROR`. |
| `explanationFacts` | yes | Structured facts used by UI/chat for explanation. |
| `solverMeta` | yes | Diagnostic metadata. |

---

## Status Semantics

| Status | Meaning | Schedule | HTTP status from planner |
|--------|---------|----------|--------------------------|
| `OPTIMAL` | Feasible solution found and optimality proven. | non-empty unless all REST is valid | 200 |
| `FEASIBLE` | Solution found, but optimality not proven within time limit. | non-empty unless all REST is valid | 200 |
| `INFEASIBLE` | No assignment satisfies hard constraints. | empty | 200 |
| `ERROR` | Solver/model/runtime error. | empty | 200 or 500 depending failure location |

Do not map solver `UNKNOWN` or `MODEL_INVALID` to `INFEASIBLE`. Use `ERROR` or a structured failure response.

---

## Infeasible Response

When `status = INFEASIBLE`:

```json
{
  "version": "1.1",
  "requestId": "uuid",
  "status": "INFEASIBLE",
  "schedule": [],
  "validation": {
    "feasible": false,
    "hardViolations": [
      {
        "code": "NO_AVAILABLE_TRAINING_DAYS",
        "severity": "ERROR",
        "message": "No available days can accept non-rest workouts.",
        "dates": []
      }
    ],
    "warnings": [],
    "softScores": []
  },
  "objectiveScore": null,
  "explanationFacts": [
    {
      "code": "INFEASIBLE_REASON",
      "severity": "ERROR",
      "message": "The current constraints leave no feasible training schedule.",
      "values": {
        "reason": "NO_AVAILABLE_TRAINING_DAYS"
      }
    }
  ],
  "solverMeta": {
    "rawStatus": "INFEASIBLE",
    "solveTimeMs": 12,
    "objectiveValue": null,
    "selectedCandidateIds": []
  }
}
```

The planner must not return partial or repaired schedules for infeasible cases in MVP.

---

## Validation on Both Sides

| Layer | Tool | When |
|-------|------|------|
| Web outbound | Zod `PlanningRequestSchema` | Before HTTP call to planner |
| Planner inbound | Pydantic `PlanningRequest` | On FastAPI receive |
| Planner outbound | Pydantic `PlanningResponse` | Before HTTP response |
| Web inbound | Zod `PlanningResponseSchema` | Before Prisma persistence |

Shared JSON Schema and fixtures should live in `packages/contracts`.

Recommended fixtures:

```text
planning-request.valid.json
planning-response.optimal.json
planning-response.feasible.json
planning-response.infeasible.json
planning-response.error.json
```

---

## Versioning Policy

- Bump `version` for breaking field removals or semantic changes.
- Support current version and previous version during transitions when practical.
- Web always sends the latest version it supports.
- Planner should reject unsupported versions with a structured validation error.

---

## Chat Consumption

LLM prompts may include:

- `schedule` as read-only context
- validation summary
- objective score
- explanation facts

LLM/chat must not:

- invent `candidateId` values
- invent dates not in the response
- modify schedule JSON
- generate new workout prescriptions
- persist authoritative schedule changes

Any future chat-driven schedule change must produce a new `PlanningRequest` and go through the planner.
