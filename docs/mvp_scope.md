# Product Brief: ConstrainedPlanner

## Vision

ConstrainedPlanner is a **constraint-based planning copilot** for triathlon training.

Athletes define goals, availability, training constraints, and preferences. The system generates an optimized 7-day training plan with transparent validation and explanations. Plans are produced by a deterministic optimization engine, not by ad-hoc AI workout text.

## Positioning

ConstrainedPlanner is not a replacement for Intervals.icu, Garmin, TrainingPeaks, or a human coach.

It is a planning intelligence layer:

- **Intervals.icu** provides training history and athlete context.
- **ConstrainedPlanner** decides what the next valid training week could look like.
- **The optimizer** selects workouts from a candidate library.
- **Chat** explains the plan and tradeoffs, but does not author workouts.

## Core Differentiator

| Typical AI training apps | ConstrainedPlanner |
|--------------------------|-------------------|
| LLM generates workouts from prompts | **Optimization** selects from a candidate library |
| Opaque or inconsistent plans | Hard constraints enforced; soft goals scored |
| Chat as the source of truth | Chat **explains** plans; it does not author workouts |
| Generic templates | Athlete constraints and recent activity context shape each plan |
| Manual calendar juggling | Constraint solver handles availability and tradeoffs |

The product promise:

> Plans you can trust because they satisfy stated rules, optimize stated preferences, and explain their tradeoffs.

## Target User (MVP)

The MVP targets an age-group triathlete who:

- trains for general fitness or an upcoming triathlon
- uses or is willing to connect **Intervals.icu**
- wants a practical 7-day rolling plan
- has real-life availability constraints
- wants to understand why a plan was generated
- may use a rolling season blueprint with weekly plan generation (see `docs/season_planning.md`)

## MVP Wedge

The first valuable workflow is:

> Generate my next 7 training days from my constraints, recent activity history, and a fixed workout candidate library — then show why the plan is valid.

The MVP is intentionally narrow:

- 7-day horizon
- one main workout per day
- fixed workout candidate library
- read-only Intervals.icu import
- deterministic planner
- structured explanation facts
- no automatic workout write-back

## Primary User Flows

1. **Create athlete profile**
   - Set name, timezone, and basic planning defaults.

2. **Connect Intervals.icu read-only**
   - Import recent completed activities.
   - Normalize activities into internal domain records.

3. **Set constraints**
   - Availability days
   - Rest days or unavailable dates
   - Swim days
   - Weekly volume caps
   - Sport session caps
   - Hard-session limits
   - Preferred long-bike and long-run days

4. **Generate plan**
   - Web app builds a `PlanningRequest`.
   - Python planner solves the optimization problem.
   - Web app validates and persists the result.

5. **Review plan**
   - UI shows scheduled workouts, validation results, objective score, and explanation facts.

6. **Adjust and regenerate**
   - User changes constraints and generates a new plan.
   - MVP does not include incremental drag-and-drop repair.

7. **Explain**
   - Deterministic explanation first.
   - LLM/chat may later translate explanation facts into natural language.
   - Chat never mutates the authoritative schedule.

## Trust and Safety Boundaries

- The app is a **planning copilot**, not a medical provider or injury diagnosis tool.
- The planner does not invent workouts. It selects from approved candidates.
- The planner must return either:
  - a valid plan satisfying hard constraints, or
  - an explicit infeasible result with diagnostic violations.
- LLM/chat must not:
  - create workout candidates
  - assign candidate IDs
  - modify schedule JSON
  - bypass planner validation
- Intervals.icu raw payloads are never passed to the planner.

## Non-Goals (MVP)

- Multi-week CP-SAT (single solve over &gt;7 days)
- Full season calendar UI (API-first season blueprint is in scope)
- Writing planned workouts back to Intervals.icu
- Dynamic or LLM-authored workout generation
- Multiple workouts per day
- Brick sessions as separate linked workouts
- Real-time adaptive replanning during workouts
- Full coaching marketplace
- Mobile app
- Social features
- Nutrition planning
- Injury prediction

## Success Criteria (MVP)

The MVP is successful when:

1. A user can import recent completed activities from Intervals.icu in read-only mode.
2. Imported activities are stored as normalized internal records.
3. A user can configure basic availability and training constraints.
4. The system can generate a 7-day plan from a fixed candidate library.
5. Every generated plan includes:
   - solver status
   - scheduled workouts
   - validation results
   - objective score
   - explanation facts
6. Infeasible constraints return a clear `INFEASIBLE` result instead of a partial or invented plan.
7. The web app persists the generated plan and displays it clearly.
8. The planner service remains stateless and never accesses PostgreSQL.
9. No planner code imports Intervals.icu types or calls Intervals.icu APIs.
10. Tests cover:
    - Intervals.icu mappers
    - Planning contract validation
    - optimizer hard constraints
    - infeasible planning cases

## Technology Summary

- **Web:** Next.js App Router, TypeScript, HeroUI v3, Tailwind CSS v4
- **Data:** PostgreSQL + Prisma, owned by the Next.js app
- **Planner:** Python FastAPI + OR-Tools CP-SAT
- **Integrations:** Intervals.icu via manual server-side HTTP client in Next.js
- **Validation:** Zod in TypeScript, Pydantic in Python
- **Testing:** Vitest for web/contracts/mappers, pytest for planner/optimizer

## Guiding Principle

The planner optimizes.  
The app persists.  
Intervals.icu provides history.  
Chat explains.