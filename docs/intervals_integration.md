# Intervals.icu Integration

Intervals.icu integration is **Next.js only**, under `apps/web/lib/intervals/`. The planner and optimizer must never import Intervals types or call the API.

## MVP Scope

| Capability | MVP |
|------------|-----|
| Read completed activities | Yes |
| Write planned workouts | **No** |
| OAuth / API key | API key or bearer token via env (document setup in README at scaffold) |
| Client implementation | Manual `fetch`, no npm wrapper package |

## Directory Layout (Target)

```
apps/web/lib/intervals/
├── client.ts          # HTTP transport, auth headers, base URL
├── endpoints.ts       # Path builders
├── types.external.ts  # Raw API response shapes (ICU-prefixed types)
├── mappers.ts         # external → NormalizedActivity
├── import.ts          # orchestration: fetch recent, map, persist
└── errors.ts          # typed errors
```

## Configuration

Environment variables (server-only):

| Variable | Purpose |
|----------|---------|
| `INTERVALS_API_KEY` or `INTERVALS_ACCESS_TOKEN` | Authentication |
| `INTERVALS_ATHLETE_ID` | Target athlete (or per-user after multi-user) |
| `INTERVALS_API_BASE` | Default `https://intervals.icu/api/v1` |

Never expose tokens to the client bundle or to the planner service.

## HTTP Client Rules

- Use native `fetch` in Server Actions or Route Handlers only
- Set `Authorization: Bearer <token>` (confirm exact header format against Intervals.icu docs at implementation)
- Handle rate limits with backoff and structured logging
- Parse JSON; on non-2xx throw `IntervalsApiError` with status and body snippet

## Import Flow

```mermaid
sequenceDiagram
  participant API as POST /api/intervals/sync
  participant Client as intervals/client
  participant ICU as intervals.icu
  participant Map as mappers
  participant DB as Prisma

  API->>Client: listActivities(since)
  Client->>ICU: GET activities
  ICU-->>Client: JSON array
  Client->>Map: toNormalizedActivity(each)
  Map-->>API: NormalizedActivity[]
  API->>DB: upsert ImportedActivity + optional rawPayload
```

**MVP import window:** recent completed activities (e.g. last 42 days or last N activities—pick constant at scaffold).

## External vs Internal Types

| Layer | Location | Usage |
|-------|----------|--------|
| External | `types.external.ts` | Deserialize API only |
| Internal | `apps/web/lib/domain/activity.ts` (or similar) | UI, planning context, DB |
| Mapper | `mappers.ts` | Sole bridge |

Example mapping concerns:

- ICU sport/type → `Sport` enum
- Start time timezone → UTC ISO string
- Duration from moving time or elapsed fields (document choice)
- Intensity from ICU tags/IF/FTP fields → optional `intensityLabel`

## Raw Payload Storage

- Persist `rawPayload` json on `ImportedActivity` for debugging
- **Do not** pass `rawPayload` into `PlanningRequest`
- Aggregations for planner (`recentLoad`) computed from normalized columns only

## Security

- Tokens only in server env
- Per-user tokens when multi-user: store encrypted in `IntervalsConnection`
- Audit log sync failures without logging full tokens

## Error Handling

| Case | Behavior |
|------|----------|
| 401/403 | Surface “reconnect Intervals.icu” to user |
| 404 athlete | Configuration error |
| 5xx / network | Retry with limit; partial import not committed |
| Malformed activity | Skip row, log warning, continue batch |

## Testing

- Vitest unit tests for mappers with fixture JSON files (`__fixtures__/intervals/`)
- Mock `fetch` for client tests; no live API in CI
- Contract test: normalized activity satisfies Zod schema used by planning builder

## Future (Post-MVP)

- OAuth flow for user-connected accounts
- Write planned workouts to calendar
- Webhooks for incremental sync
