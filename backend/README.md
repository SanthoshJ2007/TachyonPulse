# TachyonPulse Backend

FastAPI API and SQLAlchemy persistence layer for the TachyonPulse profiling dashboard.

> **Current scope:** session metadata, bounded local Tachyon execution, collapsed-stack parsing,
> and per-stack result persistence are implemented and tested in CI. Thread aggregation,
> async-task attribution, event-loop diagnostics, the live dashboard API integration, and
> overhead benchmarking are not implemented. A successful capture currently describes sampled
> Python stacks; it does not produce every metric in the product roadmap.

## Runtime

- CPython **3.15.x** (CI tested on Python 3.15.3).
- MySQL **8.4** for local development and CI.
- SQLAlchemy 2.x and Alembic migrations.
- Python 3.15 standard-library `profiling.sampling` (Tachyon).

Tachyon is a statistical sampling profiler. Sample-derived time is an estimate
(`sample_count / sampling_rate_hz`), not exact wall-clock time spent in a function.

## macOS setup

### 1. Install Python 3.15 and Docker Desktop

With Homebrew:

```bash
brew install python@3.15
python3.15 --version
```

Confirm the interpreter reports Python 3.15.x. Install and start Docker Desktop.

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

### 3. Start MySQL 8.4 and apply migrations

From `backend`:

```bash
docker compose up -d db
docker compose ps
alembic upgrade head
```

The migration creates session metadata and the `stack_samples` result table. Change local
credentials in `.env` before using this setup beyond local development. Never commit `.env`.

### 4. Add a profiling workload

The default target root is `backend/workloads`. A sample workload is included at
`workloads/example_workload.py`. The API accepts only relative `.py` files that resolve
inside the configured target root. Configure `PROFILING_TARGET_ROOT` and
`PROFILING_OUTPUT_ROOT` in `.env` to change those server-controlled directories.

### 5. Start the API

Run from the `backend` directory:

```bash
uvicorn tachyonpulse.main:app --reload
```

The development server binds to `127.0.0.1`. Open http://127.0.0.1:8000/docs for the
interactive API documentation.

## Implemented endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/health/live` | API process liveness |
| GET | `/health/ready` | MySQL readiness using `SELECT 1` |
| POST | `/api/v1/sessions` | Create a session metadata record |
| GET | `/api/v1/sessions` | List sessions with bounded pagination |
| GET | `/api/v1/sessions/{session_id}` | Retrieve session state and execution metadata |
| POST | `/api/v1/sessions/{session_id}/run` | Run Tachyon once and persist stack aggregates |
| GET | `/api/v1/sessions/{session_id}/results` | Retrieve completed stack aggregates |

### Create and run a session

The following commands create a session, run the included workload for one second at a 250 Hz
sampling rate, then retrieve persisted stack results. The run endpoint waits for that bounded
capture to finish and returns the final session state.

```bash
SESSION_ID=$(curl -s -X POST http://127.0.0.1:8000/api/v1/sessions \
  -H "Content-Type: application/json" \
  -d '{"name":"example CPU workload"}' \
  | python -c 'import json,sys; print(json.load(sys.stdin)["id"])')

curl -s -X POST "http://127.0.0.1:8000/api/v1/sessions/$SESSION_ID/run" \
  -H "Content-Type: application/json" \
  -d '{"target_script":"example_workload.py","duration_seconds":1,"sampling_rate_hz":250}'

curl -s "http://127.0.0.1:8000/api/v1/sessions/$SESSION_ID/results"
```

Limits are enforced by the API: duration is 1–60 integer seconds and sampling rate is 1–10,000 Hz.
A session can only be run once after creation. Invalid targets are rejected and recorded as failed;
timeouts and profiler errors also become explicit terminal session states.

### Execution and security boundary

The runner builds a fixed argument vector and calls Tachyon without a shell. It rejects absolute
paths, traversal components, symlink escapes, and non-Python files. The output filename is generated
by the server and raw captures are stored under `PROFILING_OUTPUT_ROOT`; stack aggregates are stored
in MySQL.

This path restriction is **not an OS sandbox**. A Python workload runs with the same OS permissions
as the API process and can access whatever that account can access. Only run trusted scripts.
Keep the development API bound to localhost; do not expose this endpoint as a public multi-tenant
service. Capture duration is bounded and timeout/cancellation cleanup terminates the profiler
process tree.

There is not yet a separate start/stop job API, durable worker queue, capture-retention policy,
thread sampling results, or async-task results.

## Checks

Run from `backend` with the virtual environment activated:

```bash
ruff check .
pytest
alembic upgrade head
```

GitHub Actions validates CPython 3.15.3, Ruff, API/parser/runner tests, a real Tachyon CLI capture,
the Alembic migration on MySQL 8.4, and a direct database connectivity query.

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

Use `ruff check .` and `pytest` for validation. The process-tree timeout code includes a Windows
cleanup path; the current CI verification runs on Ubuntu, so Windows-specific behavior still needs
a native Windows validation run.

## Measurement integrity

The backend returns actual Tachyon sample observations and sample-derived time estimates. It does
not currently compute CPU overhead, OS thread attribution, async-task attribution, event-loop lag,
or blocker diagnoses. Those metrics must remain unavailable rather than being inferred or filled
with demonstration values. Overhead must be benchmarked against an unprofiled workload before any
performance claim is made.
