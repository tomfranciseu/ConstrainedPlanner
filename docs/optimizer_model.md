# Optimizer Model (CP-SAT)

The planner service uses **Google OR-Tools CP-SAT** to assign exactly one workout candidate per day over a 7-day horizon.

The MVP optimizer selects from a fixed candidate library supplied in `PlanningRequest.candidates`. It does not invent workouts.

## Modeling Principles

- Use integer CP-SAT variables and integer objective terms.
- REST/recovery is represented as a normal candidate.
- The optimizer selects exactly one candidate per day.
- The MVP supports one main workout per day only.
- Hard constraints determine feasibility.
- Soft constraints determine plan quality.
- Explanation facts are derived from constraints, penalties, and selected candidates.

---

## Sets and Indices

- `D` = planning days `{0..horizon.days-1}`.
  - MVP default is 7 days.
  - Tests may use shorter horizons.
- `C` = candidate workouts from `PlanningRequest.candidates`.
- `S` = sports `{SWIM, BIKE, RUN, STRENGTH, REST, OTHER}`.

Each day `d` maps to a calendar date from `horizon.startDate`.

---

## Decision Variables

For each day `d ∈ D` and candidate `c ∈ C`:

```text
x[d,c] ∈ {0,1}
```

`x[d,c] = 1` means candidate `c` is scheduled on day `d`.

REST is not a separate variable. REST is a candidate with:

```text
sport = REST
durationMinutes = 0
intensity = REST
```

---

## Core Assignment Constraint

Exactly one candidate is selected per day:

```text
sum_c x[d,c] = 1    for all d ∈ D
```

This means every day has one selected candidate, which may be REST.

---

## Hard Constraints

Hard constraints must be satisfied for `status = OPTIMAL` or `status = FEASIBLE`.

| ID | Constraint | Semantics |
|----|------------|-----------|
| H1 | One candidate per day | `sum_c x[d,c] = 1` |
| H2 | Candidate library only | Variables exist only for request candidates |
| H3 | Unavailable dates | Must select REST |
| H4 | Explicit rest dates | Must select REST |
| H5 | Forbidden candidates | Forbidden candidate IDs cannot be selected |
| H6 | Max minutes per day | Selected duration must respect default/date-specific cap |
| H7 | Max minutes per week | Total duration must be `<= maxWeeklyMinutes` |
| H8 | Minimum minutes, optional | Enforced only if `enforceMinimumVolume = true` |
| H9 | Max hard sessions | Count of HARD/RACE_SPECIFIC candidates must be within cap |
| H10 | No consecutive hard days | Adjacent days cannot both be hard |
| H11 | Swim day restriction | SWIM candidates only allowed on `swimDays` |
| H12 | Max sessions per sport | Sport-specific session caps must be respected |
| H13 | At least one rest/recovery day | At least one REST or recovery-tagged candidate |
| H14 | No hard run after long run | A HARD RUN cannot follow a long RUN day |
| H15 | Candidate-specific allowed weekdays | Respect `candidate.allowedWeekdays` when provided |
| H16 | Max strength sessions | Count of STRENGTH candidates must be `<= maxStrengthSessions` (v1.1) |
| H17 | Strength day restriction | When `strengthDays` is non-empty, STRENGTH candidates only on those weekdays (v1.1) |
| H18 | Minimum strength sessions | When `requiredStrengthSessionsMin` &gt; 0, at least that many STRENGTH sessions (v1.1) |

### Example Formulations

#### Unavailable date

```text
if date[d] in unavailableDates:
  x[d,REST] = 1
```

#### Max weekly minutes

```text
sum_{d,c} x[d,c] * durationMinutes[c] <= maxWeeklyMinutes
```

#### Max hard sessions

```text
sum_{d,c where intensity[c] in {HARD, RACE_SPECIFIC}} x[d,c] <= maxHardSessions
```

#### No consecutive hard days

```text
hard[d] + hard[d+1] <= 1
```

where:

```text
hard[d] = sum_{c where intensity[c] in {HARD, RACE_SPECIFIC}} x[d,c]
```

---

## Soft Objectives

Soft objectives are modeled as weighted integer penalties. The solver minimizes total penalty or maximizes negative penalty.

Every objective term should produce:

- stable `code`
- integer `weight`
- computed penalty
- contribution to objective score
- explanation fact where useful

### O1 — Volume Closeness

Prefer total scheduled minutes close to `targetWeeklyMinutes`.

```text
totalMinutes = sum_{d,c} x[d,c] * durationMinutes[c]
penalty_volume = abs(totalMinutes - targetWeeklyMinutes)
```

### O2 — Sport Distribution

Prefer configured sport session targets.

```text
count[s] = sum_{d,c where sport[c]=s} x[d,c]
penalty_sport = sum_s abs(count[s] - targetCount[s])
```

### O3 — Preferred Long-Bike Day

Prefer long bike on `preferredLongBikeDay` if a long bike is scheduled.

Penalty applies when:

- a long BIKE candidate is scheduled, and
- it is not on the preferred day.

### O4 — Preferred Long-Run Day

Prefer long run on `preferredLongRunDay` if a long run is scheduled.

Penalty applies when:

- a long RUN candidate is scheduled, and
- it is not on the preferred day.

### O5 — Variety

Penalize repeated use of the same non-REST candidate.

```text
usage[c] = sum_d x[d,c]
penalty_variety += max(0, usage[c] - 1)
```

### O6 — Load Smoothing

Prefer a smoother distribution of duration/load across the week.

MVP approximation:

- Penalize large day-to-day duration jumps.
- Penalize long run immediately after long bike unless allowed.
- Prefer key workouts away from each other.

### O7 — Fatigue Avoidance

Prefer avoiding hard/key workouts on high-fatigue dates from wellness context.

Penalty applies when:

- candidate is hard or key workout, and
- wellness fatigue/soreness is above configured threshold.

### O8 — Recent Load Alignment

Prefer weekly load that does not jump too sharply from recent normalized activity history.

MVP approximation:

```text
scheduledMinutesBySport[s] vs recentMinutes7d[s]
```

This is soft in MVP. It should not force infeasibility.

---

## Combined Objective

Example:

```text
minimize:
  w_volume        * penalty_volume
+ w_sport         * penalty_sport
+ w_long_days     * penalty_preferred_long_days
+ w_variety       * penalty_variety
+ w_smoothing     * penalty_load_smoothing
+ w_fatigue       * penalty_fatigue
+ w_recent_load   * penalty_recent_load
```

Weights come from `PlanningRequest.objectiveWeights`, with planner defaults if omitted.

---

## Solver Configuration

MVP defaults:

- Time limit: 5–10 seconds.
- `num_search_workers`: default unless deterministic behavior requires fixed value.
- Candidate count should remain small.
- Prefer linear constraints over complex reification.
- Sort days and candidates before building variables.
- Do not use randomization unless an explicit seed is introduced in the contract.

Record in `solverMeta`:

- raw solver status
- solve time in milliseconds
- objective value
- selected candidate IDs
- optional model statistics

---

## Status Mapping

| CP-SAT status | PlanningResponse status |
|---------------|-------------------------|
| `OPTIMAL` | `OPTIMAL` |
| `FEASIBLE` | `FEASIBLE` |
| `INFEASIBLE` | `INFEASIBLE` |
| `MODEL_INVALID` | `ERROR` |
| `UNKNOWN` | `ERROR` or structured timeout/failure |

Do not map `UNKNOWN` to `INFEASIBLE`.

---

## Outputs Mapped to `PlanningResponse`

| Optimizer output | Response field |
|------------------|----------------|
| Assignment `x[d,c]` | `schedule[]` |
| Solver status | `status`, `solverMeta.rawStatus` |
| Objective value | `objectiveScore`, `solverMeta.objectiveValue` |
| Hard constraint replay | `validation.hardViolations` |
| Penalty terms | `validation.softScores` |
| Explanation metadata | `explanationFacts[]` |
| Timing | `solverMeta.solveTimeMs` |

Schedule entries must reference candidate IDs from the request.

The optimizer must not return invented candidates.

---

## Explanation Facts

Explanation facts are structured facts, not prose.

Examples:

| Code | Meaning |
|------|---------|
| `REST_DAY_SCHEDULED` | REST selected on date |
| `UNAVAILABLE_DATE_REST` | REST selected because date was unavailable |
| `PREFERRED_LONG_BIKE_DAY_USED` | Long bike placed on preferred day |
| `PREFERRED_LONG_RUN_DAY_USED` | Long run placed on preferred day |
| `SPORT_TARGET_GAP` | Scheduled sport count differs from target |
| `VOLUME_BELOW_TARGET` | Scheduled minutes below target |
| `VOLUME_ABOVE_TARGET` | Scheduled minutes above target |
| `HIGH_FATIGUE_AVOIDED` | Key workout avoided on fatigue date |
| `REPEATED_CANDIDATE_PENALTY` | Candidate repeated despite variety objective |
| `INFEASIBLE_REASON` | Diagnostic reason for infeasibility |

The web app or chat layer may convert facts into natural language.

---

## Infeasibility Handling

When solver status is `INFEASIBLE`:

1. Return `status = INFEASIBLE`.
2. Return `schedule = []`.
3. Return `objectiveScore = null`.
4. Populate `validation.feasible = false`.
5. Populate `validation.hardViolations` using static pre-solve or post-solve diagnostics where possible.
6. Emit `INFEASIBLE_REASON` explanation facts when known.
7. Do not return partial schedules in MVP.

Examples of detectable infeasibility:

- no REST candidate in library
- all days unavailable and non-rest required
- max weekly minutes below minimum required by enforced constraints
- swim sessions required but no swim days available
- candidate library contains no feasible candidates for required sport/session caps

---

## Testing

Optimizer tests must cover:

- exactly one candidate per day
- scheduled candidate exists in request library
- unavailable days force REST
- rest dates force REST
- forbidden candidates are never selected
- weekly duration cap
- hard-session cap
- no consecutive hard days
- swim only on swim days
- max sessions per sport
- preferred long-bike day objective
- preferred long-run day objective
- fatigue avoidance objective
- infeasible case returns empty schedule and diagnostics
- deterministic output for identical input

Use small handcrafted instances, including shorter horizons where useful.
