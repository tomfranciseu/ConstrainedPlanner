# ConstrainedPlanner

Constraint-based triathlon planning MVP. The web app owns persistence and integrations; the Python planner is a stateless optimizer service.

## Documentation

- [Product brief](docs/product_brief.md)
- [MVP scope](docs/mvp_scope.md)
- [Architecture](docs/architecture.md)
- [Planning contract](docs/planning_contract.md)
- [API contracts](docs/api_contracts.md)

## Repository layout

```text
apps/web/           Next.js, Prisma, Intervals.icu (future)
apps/planner/       FastAPI + OR-Tools (optimizer not implemented yet)
packages/contracts/ Shared schemas and fixtures (future)
docs/               Product and technical specs
```

## Prerequisites

- Node.js 20+
- Python 3.12+
- Docker (optional, for PostgreSQL and full stack)

## Quick start (local)

1. Copy environment variables (Next.js reads `apps/web/.env`):

   ```bash
   cp .env.example apps/web/.env
   ```

2. Start PostgreSQL:

   ```bash
   docker compose up postgres -d
   ```

3. Install dependencies and run services:

   ```bash
   npm install
   cd apps/planner && python -m venv .venv && .venv\Scripts\activate
   pip install -r requirements.txt
   cd ../..
   npm run dev
   ```

4. Open:

   - Web: http://localhost:3000
   - Web health: http://localhost:3000/api/health
   - Planner health: http://localhost:8000/health

## Scripts (root)

| Script | Description |
|--------|-------------|
| `npm run dev` | Web + planner concurrently |
| `npm run dev:web` | Next.js dev server |
| `npm run dev:planner` | FastAPI with uvicorn reload |
| `npm run build` | Production build (web) |
| `npm run lint` | ESLint (web) |
| `npm run test` | Vitest + pytest |

## Docker Compose (full stack)

```bash
docker compose up --build
```

Services: `postgres` (5432), `planner` (8000), `web` (3000).

## Boundaries (do not violate)

- Prisma and PostgreSQL are used only from `apps/web`.
- The planner does not access the database or Intervals.icu.
- Planning uses `POST /optimize/week` on the planner (not implemented in scaffold).
- Intervals.icu uses manual server-side `fetch` in `apps/web/lib/intervals/` (not implemented in scaffold).
