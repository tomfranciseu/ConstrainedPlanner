# Architecture

## System Context

```mermaid
flowchart LR
  User[Athlete] --> Web[Next.js App]
  Web --> DB[(PostgreSQL)]
  Web --> Planner[Python FastAPI Planner]
  Web --> ICU[Intervals.icu API]
  Planner --> ORT[OR-Tools CP-SAT]
  Web -.->|explain only| LLM[LLM / Chat]
```

ConstrainedPlanner is a modular monorepo with two runtime services:

1. **Next.js web app**

   * Owns UI, API routes, Prisma persistence, Intervals.icu integration, and plan storage.

2. **Python planner service**

   * Owns optimization only.
   * Accepts `PlanningRequest`.
   * Returns `PlanningResponse`.
   * Remains stateless.

The planner optimizes.
The web app persists.
Intervals.icu provides history.
Chat explains.

---

## Ownership Boundaries

| Component                    | Owns                                                                                                                                                   | Must not                                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| **Next.js (`apps/web`)**     | UI, App Router route handlers, Prisma, DB migrations, Intervals.icu client, building `PlanningRequest`, validating planner responses, persisting plans | Call Intervals.icu or planner from browser/client components; expose secrets to browser                            |
| **Planner (`apps/planner`)** | CP-SAT optimization, hard-constraint validation, soft-objective scoring, solver metadata, explanation facts                                            | Access PostgreSQL; import Prisma; import Intervals.icu types/clients; call external APIs; call LLMs; persist plans |
| **PostgreSQL**               | Durable app state: athletes, constraints, activities, plans, planned workouts, validation results, sync metadata                                       | Store unvalidated planner responses as authoritative schedules                                                     |
| **Intervals.icu**            | External source of completed training history                                                                                                          | Act as the planner or source of internal domain truth                                                              |
| **LLM / Chat**               | Natural-language explanation of stored plan facts                                                                                                      | Generate workouts; assign candidate IDs; mutate schedule JSON; bypass optimizer                                    |

---

## Runtime Boundaries

### Browser

The browser may call only public Next.js API routes.

The browser must not call:

* Intervals.icu directly
* the Python planner directly
* PostgreSQL directly

### Next.js Server

The Next.js server may call:

* PostgreSQL through Prisma
* Intervals.icu through the manual server-side client
* Python planner through `PLANNER_URL`
* LLM APIs for explanation only, if enabled later

### Python Planner

The Python planner may call:

* OR-Tools CP-SAT only
* internal planner modules only

The Python planner must not call:

* PostgreSQL
* Prisma
* Intervals.icu
* LLM APIs
* arbitrary external HTTP APIs

---

## Request Flow: Generate Plan

```mermaid
sequenceDiagram
  participant UI as Next.js UI
  participant API as Next.js API Route
  participant DB as Prisma / PostgreSQL
  participant P as Planner FastAPI
  participant O as CP-SAT Optimizer

  UI->>API: POST /api/plans/generate-week
  API->>DB: Load active athlete
  API->>DB: Load AthleteConstraints
  API->>DB: Load normalized activities + wellness
  API->>API: Build PlanningRequest JSON
  API->>API: Validate PlanningRequest with Zod
  API->>P: POST /optimize/week
  P->>P: Validate PlanningRequest with Pydantic
  P->>O: Solve CP-SAT model
  O-->>P: Assignment + objective + solver metadata
  P->>P: Build PlanningResponse
  P-->>API: PlanningResponse JSON
  API->>API: Validate PlanningResponse with Zod
  API->>DB: Persist TrainingPlan
  API->>DB: Persist PlannedWorkout[]
  API->>DB: Persist PlanValidationResult[]
  API-->>UI: Stored plan DTO
```

### Season → weekly materialization

Season blueprints live in PostgreSQL (`SeasonPlan`, phases, races, supplements). They are **not** sent to the planner.

```mermaid
sequenceDiagram
  participant API as Next.js API Route
  participant DB as Prisma
  participant R as Season resolver
  participant P as Planner

  API->>DB: Load SeasonPlan + phases + races + supplements
  API->>DB: Load AthleteConstraints + activities + wellness
  loop Each week 1..N
    API->>R: resolveWeekContext(horizonStartDate)
    R-->>API: merged constraints + candidates
    API->>API: buildPlanningRequest v1.1
    API->>P: POST /optimize/week
    P-->>API: PlanningResponse
    API->>DB: Persist TrainingPlan (seasonPlanId)
  end
```

See `docs/season_planning.md` and `POST /api/seasons/:id/generate-weeks`.

---

## Request Flow: Intervals.icu Sync

```mermaid
sequenceDiagram
  participant UI as Next.js UI
  participant API as Next.js API Route
  participant ICU as Intervals.icu API
  participant Map as Intervals Mapper
  participant DB as Prisma / PostgreSQL

  UI->>API: POST /api/intervals/sync
  API->>ICU: GET recent completed activities
  ICU-->>API: Raw activity payloads
  API->>Map: Map external DTOs
  Map-->>API: Normalized TrainingActivity inputs
  API->>DB: Upsert TrainingActivity records
  API->>DB: Update sync metadata
  API-->>UI: Import summary
```

Intervals.icu sync is read-only in MVP. Planned workout write-back is explicitly out of scope.

---

## Request Flow: Explain Plan

```mermaid
sequenceDiagram
  participant UI as Next.js UI
  participant API as Next.js API Route
  participant DB as Prisma / PostgreSQL
  participant Explain as Explanation Service
  participant LLM as Optional LLM

  UI->>API: POST /api/plans/:planId/explain
  API->>DB: Load stored TrainingPlan + workouts + validation + facts
  API->>Explain: Build deterministic explanation
  opt LLM mode later
    API->>LLM: Explain stored facts only
    LLM-->>API: Natural language explanation
  end
  API-->>UI: Explanation message
```

The explanation layer must not mutate the authoritative schedule.

---

## Repository Layout

```text
ConstrainedPlanner/
├── apps/
│   ├── web/                    # Next.js + Prisma + Intervals.icu integration
│   │   ├── app/                # App Router pages, layouts, route handlers
│   │   ├── components/         # HeroUI-based UI components
│   │   ├── lib/
│   │   │   ├── prisma.ts       # Prisma singleton
│   │   │   ├── intervals/      # Manual Intervals.icu client + mappers
│   │   │   ├── contracts/      # Zod planning schemas
│   │   │   ├── domain/         # Internal domain types/view models
│   │   │   └── planning/       # Build PlanningRequest + call planner
│   │   └── prisma/
│   │       └── schema.prisma
│   │
│   └── planner/                # FastAPI + OR-Tools CP-SAT
│       ├── app/
│       │   ├── main.py
│       │   ├── models.py       # Pydantic PlanningRequest/Response
│       │   ├── optimizer/
│       │   ├── validation/
│       │   └── explanations/
│       └── tests/
│
├── packages/
│   └── contracts/              # Shared JSON schemas + fixtures
│
├── docs/                       # Product and technical docs
└── .cursor/rules/              # Agent guidance
```

---

## Integration Rules

### Intervals.icu

* Intervals.icu code lives **only** under `apps/web/lib/intervals/`.
* Integration is built manually with server-side HTTP calls.
* Do not use npm wrapper packages for Intervals.icu.
* Intervals.icu tokens must never enter the browser bundle.
* Intervals.icu tokens must never be sent to the planner.
* External DTOs are mapped into internal domain models before persistence or planning.
* Raw API payloads may be stored for debugging.
* Raw API payloads must never be included in `PlanningRequest`.

Target internal flow:

```text
Intervals.icu response
  → Icu* external type
  → mapper
  → normalized TrainingActivity
  → Prisma
  → PlanningRequest context
```

### Planning Contract

* Next.js serializes a versioned `PlanningRequest`.
* Planner returns a versioned `PlanningResponse`.
* Contract version is required in both directions.
* Web validates outbound request with Zod.
* Planner validates inbound request with Pydantic.
* Planner validates outbound response with Pydantic.
* Web validates inbound response with Zod before persistence.
* Shared JSON schemas and golden fixtures live in `packages/contracts`.

### Planner

* Planner endpoint: `POST /optimize/week`.
* Planner health endpoint: `GET /health`.
* Planner receives normalized planning context only.
* Planner returns:

  * status
  * schedule
  * validation
  * objective score
  * explanation facts
  * solver metadata
* Infeasible planning is a valid planner result, not an HTTP error.
* `INFEASIBLE` responses must include an empty schedule and diagnostic hard violations where detectable.

### Chat / LLM

* Chat input may include:

  * stored schedule
  * validation results
  * objective score
  * explanation facts
* Chat output is natural-language explanation only.
* Chat must not:

  * emit workout prescriptions
  * create candidate IDs
  * edit schedule JSON
  * bypass the optimizer
  * persist authoritative schedule changes
* Any future chat-driven schedule change must create a new planning request and go through the planner.

---

## Persistence Ownership

PostgreSQL is accessed only by the Next.js app through Prisma.

The core MVP persistence models are:

* `Athlete`
* `AthleteConstraints`
* `IntervalsConnection`
* `TrainingActivity`
* `DailyWellness`
* `TrainingPlan`
* `PlannedWorkout`
* `PlanValidationResult`

Planner output is persisted as structured records:

```text
PlanningResponse
  → TrainingPlan
  → PlannedWorkout[]
  → PlanValidationResult[]
```

The authoritative schedule is `PlannedWorkout[]`.

LLM text is never authoritative schedule data.

---

## Deployment

### Web

The web app can run on:

* Vercel
* containerized Node runtime
* any Next.js-compatible hosting platform

Required environment variables:

```text
DATABASE_URL
PLANNER_URL
PLANNER_API_SECRET optional
INTERVALS_API_KEY or INTERVALS_ACCESS_TOKEN
INTERVALS_ATHLETE_ID
INTERVALS_API_BASE optional
```

Only server-side variables are used for planner and Intervals.icu access. Do not prefix these with `NEXT_PUBLIC_`.

### Planner

The planner runs as a separate Python container or service.

Required runtime:

```text
Python
FastAPI
Pydantic
OR-Tools
```

The planner does not need database credentials.

### Database

Use managed or containerized PostgreSQL.

The database is migrated only through Prisma from `apps/web`.

---

## Security

* Intervals.icu tokens live only in server-side environment variables or encrypted storage.
* Planner endpoint should be protected by:

  * internal networking, or
  * `PLANNER_API_SECRET`, or
  * both
* Web validates planner responses before persistence.
* Browser never receives:

  * Intervals.icu tokens
  * planner service secret
  * raw Intervals.icu payloads by default
* MVP assumes a single active athlete.
* When authentication is introduced, all athlete-owned data must be scoped by authenticated user.

---

## Observability

### Web

Log:

* Intervals.icu sync start/end
* import counts
* skipped malformed activities
* planner request ID
* planner call duration
* invalid planner responses
* persistence failures

### Planner

Log:

* request ID
* contract version
* solver status
* solve time
* objective score
* infeasibility diagnostics when available

### Database

Store on generated plans:

* request ID
* contract version
* solver status
* objective score
* solver metadata
* validation results
* explanation facts

---

## Testing Boundaries

### Web tests

* Zod contract validation
* Intervals.icu mapper tests with fixtures
* `PlanningRequest` builder tests
* API route validation/error-path tests
* mocked planner responses

### Planner tests

* Pydantic contract validation
* hard constraint tests
* soft objective tests
* infeasible cases
* deterministic output for identical input

### Contract tests

Shared fixtures should live in:

```text
packages/contracts/fixtures/
```

Recommended fixtures:

```text
planning-request.valid.json
planning-response.optimal.json
planning-response.feasible.json
planning-response.infeasible.json
planning-response.error.json
```

---

## Related Documents

* [`product_brief.md`](./product_brief.md) — product vision and positioning
* [`mvp_scope.md`](./mvp_scope.md) — MVP boundaries
* [`planning_contract.md`](./planning_contract.md) — JSON contract
* [`data_model.md`](./data_model.md) — persistence and domain entities
* [`optimizer_model.md`](./optimizer_model.md) — CP-SAT formulation
* [`intervals_integration.md`](./intervals_integration.md) — external API integration
* [`api_contracts.md`](./api_contracts.md) — Next.js HTTP API surface
