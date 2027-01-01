# TachyonPulse

**A Python profiling dashboard for investigating sampled execution.**

TachyonPulse connects Python 3.15's Tachyon sampling profiler to a FastAPI backend, MySQL persistence, and a React dashboard. It lets a developer create a profiling session, run a trusted local Python workload, and inspect the sampled stack paths returned by the profiler.

> **Project status:** The end-to-end session and collapsed-stack workflow is implemented and validated in CI. This is an active project, not yet a complete async/thread profiler. Thread attribution, async-task attribution, event-loop diagnostics, and overhead benchmarking are not implemented.

## What it currently does

- Creates and lists profiling sessions through a REST API.
- Runs a bounded Tachyon capture in a separate subprocess.
- Parses Tachyon's collapsed-stack output with a project-owned parser.
- Persists per-stack sample counts and sample-derived time estimates in MySQL.
- Displays session state, capture details, stack results, a flamegraph view, and a hot-stack table in the React dashboard.
- Exposes API health and database-readiness checks.

The dashboard uses API-returned profile data for its measurements. Unsupported metrics are labelled unavailable rather than filled with mock values.

## Technology stack

| Layer | Technology |
|---|---|
| Backend API | FastAPI |
| Database | MySQL 8.4 |
| ORM and migrations | SQLAlchemy 2.x, Alembic |
| Profiler | Python 3.15 standard-library `profiling.sampling` (Tachyon) |
| Profiler execution | Separate, bounded subprocess |
| Output parser | Custom collapsed-stack parser maintained in this repository |
| Frontend | React, TypeScript, Vite |
| Styling and visualization | Tailwind CSS, D3-based flamegraph view |
| Validation | pytest, Ruff, TypeScript/Vite build, Oxlint, GitHub Actions |

## Architecture

```mermaid
flowchart TD
    User[Developer] <--> UI[React dashboard]
    UI <--> API[FastAPI API]
    API --> Service[Session and profiling services]
    Service <--> ORM[SQLAlchemy]
    ORM <--> DB[(MySQL)]
    Service --> Runner[Tachyon subprocess runner]
    Runner --> Tachyon[Python 3.15 profiling.sampling]
    Tachyon --> Output[Collapsed-stack output]
    Output --> Parser[Project-owned parser]
    Parser --> Results[Per-stack aggregates]
    Results --> ORM
```

### Profiling workflow

1. The dashboard creates a profiling session through FastAPI.
2. The user selects a created session and starts a bounded capture.
3. The backend validates the workload path and capture settings, then launches Tachyon as a separate subprocess.
4. Tachyon collects samples and writes collapsed-stack output.
5. The project parser validates the output and aggregates duplicate stack paths.
6. The backend stores sample counts and estimated sampled time against the session in MySQL.
7. The dashboard fetches the persisted results and builds its stack table and flamegraph view.

The run endpoint waits for the bounded capture to finish. A durable background worker queue and a separate stop endpoint are not part of the current implementation.

## Quick start

### Prerequisites

- macOS or Linux development environment.
- CPython 3.15.x.
- Node.js 26 and npm.
- Docker Desktop or Docker Engine with Docker Compose.
- Git.

The backend CI currently validates against CPython 3.15.3 and MySQL 8.4. The frontend CI uses Node.js 26.

### 1. Clone the repository

```bash
git clone https://github.com/SanthoshJ2007/TachyonPulse.git
cd TachyonPulse
```

### 2. Configure and start the backend

```bash
cd backend
python3.15 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -e ".[dev]"
cp .env.example .env
docker compose up -d db
alembic upgrade head
uvicorn tachyonpulse.main:app --reload
```

Run `cp .env.example .env` only on first setup when `.env` does not already exist. Keep local credentials in `.env`; never commit that file.

The API runs at [http://127.0.0.1:8000](http://127.0.0.1:8000). Its interactive documentation is available at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

### 3. Start the frontend

Open a second terminal:

```bash
cd TachyonPulse/frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). During local development, Vite proxies the `/api` and `/health` paths to the backend at `127.0.0.1:8000`.

### 4. Run a profiling session

In the dashboard, create a session, select it, and run the included workload:

- Workload: `example_workload.py`
- Duration: `2` seconds
- Sampling rate: `250` Hz

The workload is located at `backend/workloads/example_workload.py`. After the capture completes, inspect the returned sample count, unique stack paths, estimated sampled time, flamegraph, and hot-stack table.

## API endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health/live` | API process liveness |
| `GET` | `/health/ready` | Database readiness check |
| `POST` | `/api/v1/sessions` | Create a profiling session |
| `GET` | `/api/v1/sessions` | List profiling sessions |
| `GET` | `/api/v1/sessions/{id}` | Retrieve one session |
| `POST` | `/api/v1/sessions/{id}/run` | Execute the bounded profiling capture |
| `GET` | `/api/v1/sessions/{id}/results` | Retrieve persisted stack aggregates |

Capture limits are enforced by the API: duration is 1–60 integer seconds and sampling rate is 1–10,000 Hz. A newly created session contains metadata only; the profiling run starts when its `/run` endpoint is called. A session can only be run once.

## Understanding the measurements

TachyonPulse currently reports:

- **Sample count:** number of observations aggregated for a stack path.
- **Unique stack paths:** number of distinct collapsed stack paths in the result.
- **Requested sampling rate:** configured samples per second.
- **Estimated sampled time:** sample count divided by sampling rate, reported as an estimate.
- **Flamegraph and hot stacks:** visual summaries derived from the persisted stack samples.

Sampling is statistical. Estimated sampled time is not an exact measurement of how long a function ran, and sample count is not a function call count.

### Current limitations

| Capability | Status |
|---|---|
| Profiling sessions and status tracking | Implemented |
| Separate Tachyon subprocess execution | Implemented |
| Collapsed-stack parsing and duplicate aggregation | Implemented |
| MySQL persistence and results API | Implemented |
| API-connected dashboard and flamegraph view | Implemented; CI build/lint passed |
| Thread-level aggregation | Not implemented |
| Async-task attribution | Not implemented |
| Event-loop lag/blocker diagnostics | Not implemented |
| Durable background job queue and independent stop control | Not implemented |
| Profiling-overhead benchmark | Not implemented |
| Local browser-driven end-to-end verification | Still required |

## Development checks

### Backend

Run from `backend/` with the virtual environment activated:

```bash
ruff check .
pytest
```

### Frontend

Run from `frontend/`:

```bash
npm ci
npm run build
npm run lint
```

GitHub Actions runs backend and frontend validation. The backend workflow includes Ruff, tests, a real Tachyon CLI capture/parser check, MySQL 8.4 migrations, and a database connectivity check. The frontend workflow runs dependency installation, the TypeScript/Vite production build, and Oxlint.

## Contributing and pull-request workflow

TachyonPulse is developed across component-focused branches and integrated through pull requests. To keep changes reviewable and make the automated checks useful:

1. Start from the latest `main` branch and create a descriptive working branch for the backend, frontend, or documentation change.
2. Keep each pull request focused. Describe the behavior changed, any API or schema impact, and the checks you ran.
3. Run the relevant commands in [Development checks](#development-checks) before opening a pull request. Backend tests require the configured Python environment and a reachable MySQL database.
4. Open a pull request targeting `main` and review the applicable GitHub Actions results before merging.
5. Keep local configuration and credentials in `.env`; never add secrets or local environment files to a commit.

### When CI runs

The workflow triggers are intentionally different for the two components:

- **Backend CI:** runs on pushes to branches matching `integration/**`. Pull requests targeting `main` or `integration/**` run the backend checks when `backend/**` or the backend workflow file changes.
- **Frontend CI:** runs on pushes to `main` and branches matching `integration/**`. Pull requests targeting `main` run the frontend checks when `frontend/**` or the frontend workflow file changes.

Because these pull-request workflows use path filters, a documentation-only change does not trigger either component test workflow by itself. Review the workflow files under `.github/workflows/` for the current trigger configuration.

## Repository layout

```text
TachyonPulse/
├── .github/workflows/       # Backend and frontend CI workflows
├── backend/
│   ├── src/tachyonpulse/
│   │   ├── api/              # Health and session routes
│   │   ├── models/           # SQLAlchemy models
│   │   ├── profiling/        # Tachyon runner and collapsed-stack parser
│   │   ├── repositories/     # Persistence access
│   │   └── services/         # Session and profiling orchestration
│   ├── migrations/           # Alembic migrations
│   ├── tests/                # Backend tests and fixtures
│   └── workloads/            # Trusted local profiling workloads
└── frontend/
    ├── src/
    │   ├── components/       # Dashboard and visualization components
    │   ├── api.ts            # Typed backend API client
    │   └── profileTransform.ts
    └── types/                # Frontend API and profiler types
```

## Security note

The runner accepts only relative Python workload paths that resolve inside the configured workload directory and launches the profiler without a shell. **This path validation is not an operating-system sandbox.** A workload runs with the same OS permissions as the API process. Run only scripts you trust and keep the development API bound to localhost; do not expose this endpoint as a public multi-tenant service.

## Roadmap

1. Verify the complete dashboard-to-API flow locally against MySQL.
2. Add robust background-job handling for longer profiling sessions.
3. Investigate compatible Tachyon capture modes for thread-level metrics.
4. Add async-task attribution only when the profiler provides reliable context.
5. Develop event-loop diagnostics and reproducible profiled-versus-unprofiled overhead benchmarks.

Only mark a roadmap item complete after its behavior has been implemented and tested.

---

*TachyonPulse turns sampled Python stack data into inspectable profiling sessions while making attribution and measurement limits explicit.*
