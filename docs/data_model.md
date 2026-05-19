# Data Model

PostgreSQL is owned by **Next.js via Prisma**. The Python planner has **no tables** and no migrations.

## Principles

- **Internal domain models** are the source of truth for app logic and for `PlanningRequest.context`
- **Intervals.icu shapes** are never stored as the only representation; map on import
- **Raw payloads** optional, for debugging; queries for planning use normalized rows only
- Every **GeneratedPlan** stores validation results and explanation facts from the planner

## Core Entities (MVP)

### User

| Field | Type | Notes |
|-------|------|-------|
| id | cuid/uuid | PK |
| email | string | unique, optional for early dev |
| createdAt, updatedAt | datetime | |

### IntervalsConnection

| Field | Type | Notes |
|-------|------|-------|
| id | PK | |
| userId | FK → User | |
| accessToken | encrypted / secret ref | env or vault later |
| athleteId | string | Intervals.icu athlete id |
| lastSyncAt | datetime? | |
| createdAt, updatedAt | | |

### ImportedActivity (normalized)

| Field | Type | Notes |
|-------|------|-------|
| id | PK | |
| userId | FK | |
| externalId | string | Intervals activity id |
| sport | enum | run \| bike \| swim \| other |
| startTime | datetime | |
| durationMinutes | int | |
| distanceMeters | float? | |
| intensityLabel | string? | mapped from ICU fields |
| source | string | `intervals.icu` |
| rawPayload | json? | debug only |
| createdAt | | |

Unique: `(userId, externalId, source)`

### ConstraintsProfile

| Field | Type | Notes |
|-------|------|-------|
| id | PK | |
| userId | FK | one active per user for MVP |
| horizonStartDate | date | |
| availabilityJson | json | day → bool |
| restDaysJson | json | date[] |
| weeklySportTargetsJson | json | |
| capsJson | json | max minutes day/week |
| objectiveWeightsJson | json? | |
| updatedAt | | |

### GeneratedPlan

| Field | Type | Notes |
|-------|------|-------|
| id | PK | |
| userId | FK | |
| requestId | uuid | matches PlanningRequest |
| contractVersion | string | e.g. `1.0` |
| status | enum | optimal \| feasible \| infeasible \| error |
| scheduleJson | json | PlanningResponse.schedule |
| validationJson | json | full validation block |
| objectiveScore | float? | |
| explanationFactsJson | json | |
| solverMetaJson | json? | |
| createdAt | | |

### SeasonPlan (macro blueprint)

| Field | Type | Notes |
|-------|------|-------|
| id | PK | |
| athleteId | FK → Athlete | |
| name | string | |
| planType | enum | TRIATHLON \| RUNNING \| CYCLING |
| status | enum | DRAFT \| ACTIVE \| ARCHIVED |
| seasonStartDate | date | |
| seasonEndDate | date | |

Children: `SeasonPhase[]`, `SeasonRace[]`, `SupplementSchedule[]`, `TrainingPlan[]`.

### SeasonPhase / SeasonRace / SupplementSchedule

See `docs/season_planning.md`. Phases store `constraintOverrides` JSON and `volumeMultiplier`.

### PlanGenerationLog (optional MVP)

| Field | Type | Notes |
|-------|------|-------|
| id | PK | |
| userId | FK | |
| requestId | uuid | |
| planningRequestJson | json | audit |
| planningResponseJson | json? | audit |
| durationMs | int? | |
| createdAt | | |

## Domain Models (TypeScript, conceptual)

Defined in `apps/web` (not in planner):

```typescript
// Illustrative — implement at scaffold
type Sport = "run" | "bike" | "swim" | "other";

interface NormalizedActivity {
  sport: Sport;
  startTime: string; // ISO
  durationMinutes: number;
  distanceMeters?: number;
  intensityLabel?: string;
}

interface WorkoutCandidate {
  id: string;
  sport: Sport;
  label: string;
  durationMinutes: number;
  intensity: "easy" | "moderate" | "hard";
  tags: string[];
}
```

`PlanningRequest` is assembled from `ConstraintsProfile`, fixed candidate library constant, and aggregated `NormalizedActivity` stats.

## Candidate Library (MVP)

Stored as **code constant** or seed JSON in web repo—not user-editable in DB for MVP. Planner receives candidates inline in each request.

## ER Diagram

```mermaid
erDiagram
  User ||--o| IntervalsConnection : has
  User ||--o{ ImportedActivity : owns
  User ||--o| ConstraintsProfile : has
  User ||--o{ GeneratedPlan : has
  User ||--o{ PlanGenerationLog : has
```

## Prisma Conventions

- `createdAt` / `updatedAt` on all models
- Indexes on `userId`, `externalId`, `startTime` for activities
- JSON columns for flexible constraint blobs until schema stabilizes

See `.cursor/rules/prisma.mdc` when implementing schema.

## What Not to Persist

- Intervals.icu types in planner service
- LLM-generated workout text as authoritative schedule
- Unvalidated planner responses (always Zod-check before write)
