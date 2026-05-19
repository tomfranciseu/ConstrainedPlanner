# Planner service

Stateless FastAPI service. See `docs/planning_contract.md` and `docs/optimizer_model.md`.

## Local development

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
npm run dev
# or: uvicorn app.main:app --reload --port 8000
```

Run tests (with venv activated): `python -m pytest`

## Endpoints

| Method | Path | Status |
|--------|------|--------|
| GET | `/health` | Implemented |
| POST | `/optimize/week` | Not implemented (501) |
