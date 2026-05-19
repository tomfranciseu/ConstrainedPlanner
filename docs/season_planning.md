# Season Planning

Season planning is a **macro layer** in the Next.js app. It stores a blueprint (phases, A/B/C races, supplements) in PostgreSQL and **materializes** weekly `PlanningRequest` v1.1 documents for the existing CP-SAT planner.

The planner never receives the season blueprint JSON. It only receives normalized weekly requests with derived constraints and candidates.

**Season blueprint contract version:** `1.0` (`packages/contracts/season-plan.schema.json`)  
**Weekly planner contract version:** `1.1` (`docs/planning_contract.md`)

---

## Entities

### SeasonPlan

- `planType`: `TRIATHLON` | `RUNNING` | `CYCLING`
- `status`: `DRAFT` | `ACTIVE` | `ARCHIVED`
- `seasonStartDate` / `seasonEndDate` (inclusive bounds)
- One **ACTIVE** season per athlete (enforced in the service layer)

### SeasonPhase

Ordered blocks covering the full season without gaps:

- `phaseKind`: `BASE` | `BUILD` | `PEAK` | `TAPER` | `RECOVERY` | `CUSTOM`
- `volumeMultiplier`: applied to athlete `targetWeeklyMinutes` (and scales min/max when present)
- `constraintOverrides`: partial weekly constraint overrides (see `PhaseConstraintOverrides` in season contract)

### SeasonRace

- `priority`: `A` | `B` | `C`
- Optional `sportFocus` and `notes`

### SupplementSchedule

Core, mobility, and strength supplement rules:

- `supplementKind`: `CORE` | `MOBILITY` | `STRENGTH`
- `weekdays`: allowed weekdays for supplement sessions
- `minSessionsPerWeek` / `maxSessionsPerWeek`
- Optional `phaseId` (null = applies to entire season)

---

## Materialization precedence

When building a weekly `PlanningRequest` for horizon week `W`:

1. Start from **AthleteConstraints** (baseline).
2. Apply **phase** overrides and `volumeMultiplier`.
3. Apply **race** modifiers for races whose taper window intersects `W` (race overrides phase).
4. Apply **supplement** rules → `strengthDays`, `requiredStrengthSessionsMin`, `maxStrengthSessions`.
5. Apply **planType** → forbid irrelevant sport candidates and zero session caps.
6. Select **candidate library** subset for plan type and phase forbidden IDs.

---

## Race modifiers (default)

| Priority | Window (days before race) | Effect |
|----------|---------------------------|--------|
| **A** | 21 → 0 | Week containing race−21..−15: −10% volume; −8..−1: −20%; race week: −35%. Forbid `*_HARD_*` in final 7 days. `maxHardSessions` capped at 1 in taper window. |
| **B** | 7 → 0 | −15% volume; `maxHardSessions` = 1 for that week. |
| **C** | 0 → 3 | No taper; no extra forbidden candidates. |

---

## Rolling generation

`POST /api/seasons/:id/generate-weeks`

```json
{ "horizonStartDate": "2026-06-02", "weeks": 4 }
```

- `weeks`: 1–4 consecutive ISO weeks inside the season.
- Default `horizonStartDate`: next Monday on or after today, clipped to season bounds.
- Each week calls `POST /optimize/week` with fresh activity/wellness context.
- Persists `TrainingPlan` linked via `seasonPlanId` and `seasonPhaseId`.

---

## Plan types

| planType | Candidates / caps |
|----------|-------------------|
| `TRIATHLON` | Full swim, bike, run, strength library |
| `RUNNING` | Run + strength; bike/swim candidates forbidden; bike/swim caps = 0 |
| `CYCLING` | Bike + strength; run/swim forbidden; run/swim caps = 0 |

---

## Templates

Built-in templates when creating a season (`templateId`):

- `triathlon-16w`
- `running-12w`
- `cycling-12w`

Templates expand into default phase sequences relative to `seasonStartDate`.

---

## Core / mobility candidates

Weekly library includes:

- `CORE_MOBILITY_25` — `STRENGTH`, tags `core`, `mobility`
- `STRENGTH_30` — general strength

Planner v1.1 constraints:

- **H16** — `maxStrengthSessions` per week
- **H17** — STRENGTH only on `strengthDays` when non-empty
- **H18** — `requiredStrengthSessionsMin` floor when &gt; 0

---

## Explanation context

Optional `context.season` on `PlanningRequest` (metadata only; planner may ignore for optimization):

```json
{
  "seasonPlanId": "cuid",
  "phaseId": "cuid",
  "phaseName": "Build 2",
  "weekIndexInPhase": 3,
  "nearestRace": {
    "name": "Main Triathlon",
    "date": "2026-08-15",
    "priority": "A",
    "daysUntil": 42
  }
}
```

The web app may attach additional explanation facts at persistence time.
