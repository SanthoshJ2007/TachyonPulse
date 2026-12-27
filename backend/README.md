# TachyonPulse Backend

FastAPI API and SQLAlchemy persistence foundation for the TachyonPulse profiling dashboard.

> **Current scope:** session metadata, database connectivity, and a tested Tachyon collapsed-stack
> parser are implemented. CI has also run Tachyon itself against a CPU workload on CPython 3.15.3.
> The application-managed profiler subprocess, result persistence, execution metrics, and
> profile-result APIs are not implemented yet. A session marked `created` is a database record,
> not a profiling capture.

## Runtime

- CPython **3.15.x** (CI tested with Python 3.15.3).
- MySQL **8.4** for local development and CI.
- SQLAlchemy 2.x and Alembic migrations.

The backend requires Python 3.15 because the project uses the standard-library
`profiling.sampling` module (Tachyon). CI verifies an actual CLI capture. The FastAPI session API
does not yet start that command or associate its output with a session.

## macOS setup

### 1. Install Python 3.15 and Docker Desktop

With Homebrew:

```bash
brew install python@3.15
python3.15 --version
```

The version command should report Python 3.15.x. Docker Desktop must be installed and running.

### 2. Create a virtual environment

From the repository root:

```bash
cd backend
python3.15 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -e ".[dev]"
cp .env.example .env
```

### 3. Start MySQL 8.4

From the `backend` directory:

```bash
docker compose up -d db
docker compose ps
```

Wait until the database service reports healthy. The development credentials are defined in
`.env.example`; change them in your local `.env` before using this setup beyond local
development. Never commit `.env`.

### 4. Apply the database migration

```bash
alembic upgrade head
```

This creates the `profiling_sessions` table and its status/creation-time index.

### 5. Start the API

```bash
uvicorn tachyonpulse.main:app --reload
```

Open the interactive API documentation at http://127.0.0.1:8000/docs.

## Implemented endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/health/live` | Process liveness; does not require the database |
| GET | `/health/ready` | Executes `SELECT 1` against the configured database |
| POST | `/api/v1/sessions` | Creates a session record in `created` state |
| GET | `/api/v1/sessions` | Lists sessions, newest first, with bounded pagination |
| GET | `/api/v1/sessions/{session_id}` | Retrieves a session by UUID |

Example request:

```bash
curl -X POST http://127.0.0.1:8000/api/v1/sessions \
  -H "Content-Type: application/json" \
  -d '{"name":"checkout workload"}'
```

## Checks

Run from `backend` with the virtual environment activated:

```bash
ruff check .
pytest
```

Apply migrations with:

```bash
alembic upgrade head
```

The GitHub Actions backend workflow runs Ruff, the API/parser tests, a real Tachyon collapsed-stack
capture and parser check, the migration against MySQL 8.4, and a direct MySQL connectivity query on
CPython 3.15.

## Windows PowerShell

Install Python 3.15 and Docker Desktop first. From the repository root:

```powershell
Set-Location backend
py -3.15 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -e ".[dev]"
Copy-Item .env.example .env
docker compose up -d db
docker compose ps
alembic upgrade head
uvicorn tachyonpulse.main:app --reload
```

Run checks using `ruff check .` and `pytest`.

## Collapsed-stack parser and Tachyon smoke test

The project parser is in `tachyonpulse.profiling.collapsed`. It accepts the documented
semicolon-separated stack path followed by a positive sample count, aggregates duplicate stack
paths, rejects malformed lines with line numbers, and treats empty output as an empty profile.

To reproduce the CI capture from the `backend` directory with Python 3.15:

```bash
python -m profiling.sampling run --duration 1 --sampling-rate 250 --collapsed \
  --output /tmp/tachyonpulse.folded tests/fixtures/tachyon_cpu_workload.py
```

Parse the output:

```bash
python - <<'PY'
from pathlib import Path

from tachyonpulse.profiling.collapsed import parse_collapsed_stacks

profile = parse_collapsed_stacks(
    Path("/tmp/tachyonpulse.folded").read_text(encoding="utf-8")
)
print(f"{len(profile.stacks)} unique stacks, {profile.total_samples} samples")
PY
```

The CI capture produced 250 samples across two unique stacks in the verified run. That result
proves the CLI and parser path works in the CI environment; it is not a performance benchmark or
a measurement overhead claim.

The current FastAPI session endpoints still do not launch this command or persist its parsed
results. Do not describe session creation as profiling execution, and do not display mock KPI
values as actual measurements. Sampling overhead must be measured against an unprofiled workload
before any performance claim is made.
