# TachyonPulse Backend

FastAPI application and persistence layer for TachyonPulse.

## Runtime

The backend targets CPython 3.15 because the profiling integration will use the standard-library
`profiling.sampling` module introduced in Python 3.15. Install a released Python 3.15 build; do
not use a pre-release interpreter for profiling against a stable Python 3.15 target.

## Local development

From the repository root:

```bash
cd backend
python3.15 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -e ".[dev]"
cp .env.example .env
uvicorn tachyonpulse.main:app --reload
```

The initial backend milestone provides a liveness endpoint. Database migrations and session APIs
will be documented as they are implemented and validated.

## Checks

```bash
pytest
ruff check .
```
