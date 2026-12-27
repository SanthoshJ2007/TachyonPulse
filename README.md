# TachyonPulse

**Python Async and Thread Profiling Dashboard**

TachyonPulse is a developer tool for investigating sampled execution in Python applications. The
goal is to help developers find hot stack paths, inspect thread activity, understand asynchronous
execution where attribution is supported, and compare profiling results without hiding the limits
of statistical sampling.

TachyonPulse does **not** claim zero overhead. Profiling overhead will be measured against an
unprofiled workload under documented conditions before performance claims are made.

## Project status

The current integration work contains a React dashboard connected to the FastAPI session API,
a bounded Tachyon runner, a collapsed-stack parser, and persisted per-stack sample aggregates.
The dashboard can create sessions, run a local workload, and display real stack results. It is
**not yet a complete profiling application**: thread metrics, async-task attribution, event-loop
diagnostics, durable background jobs, and overhead benchmarking remain outstanding.

See [Implementation status](#implementation-status) for the exact boundary between completed and
planned work.

## Architecture

| Area | Technology | Current state |
|---|---|---|
| Backend API | FastAPI | Health, session metadata, bounded profiling run, and stack-result endpoints implemented |
| Persistence | MySQL 8.4, SQLAlchemy 2.x | Session and stack sample models, repositories/services, and Alembic migrations implemented |
| Runtime target | CPython 3.15.x | Backend CI runs on CPython 3.15.3 |
| Sampling profiler | Standard-library `profiling.sampling` (Tachyon) | API-managed bounded CLI capture tested on CPython 3.15.3 |
| Profiler isolation | Separate Tachyon subprocess | Bounded runner implemented with timeout and process-tree cleanup; no durable worker queue yet |
| Output processing | Project-owned parser | Collapsed-stack parser implemented, tested, and integrated with API persistence; other formats pending |
| Frontend | React, TypeScript, Vite, Tailwind CSS | Typed API client, session controls, live stack results, build/lint validated |
| Visualization | Flamegraph-oriented view | Flamegraph and hot-stack table are built from persisted API results |

### Intended data flow

```mermaid
flowchart TD
    UI[React dashboard] <--> API[FastAPI]
    API --> SESS[Session service]
    SESS --> ORM[SQLAlchemy]
    ORM --> DB[(MySQL)]
    SESS --> PROC[Bounded profiler subprocess]
    PROC --> TACH[Tachyon sampling API]
    TACH --> PARSER[Collapsed-stack parser]
    PARSER --> RESULTS[Persisted stack sample aggregates]
    RESULTS --> ORM
```

The diagram shows the currently implemented data path. Thread/async attribution and other planned capture modes are not shown.

## Sampling and attribution constraints

Tachyon is a statistical sampling profiler in Python 3.15's `profiling.sampling` module. Sample
counts can be used to derive estimated sampled time; this is an estimate, not an exact measurement
of function wall-clock duration. Official reference: [Python 3.15 profiling.sampling
documentation](https://docs.python.org/3.15/library/profiling.sampling.html).

The profiler supports distinct capture modes. In particular, async-aware profiling and all-thread
sampling are not compatible options for one capture. TachyonPulse will expose the selected capture
mode and its available metrics rather than pretending one run can reliably provide every kind of
attribution. Async-task attribution will only be shown when the captured data supports it.

## Implemented backend foundation

The backend currently provides:

- Environment-backed application configuration.
- SQLAlchemy engine and request-scoped database sessions.
- A `ProfilingSession` model with UUID, name, lifecycle status, timestamps, and error field.
- A session repository and service layer.
- `GET /health/live` for process liveness.
- `GET /health/ready` for database readiness using `SELECT 1`.
- `POST /api/v1/sessions` to create a session metadata record.
- `GET /api/v1/sessions` with bounded pagination.
- `GET /api/v1/sessions/{session_id}` to retrieve a session.
- An initial Alembic migration for the `profiling_sessions` table.
- A strict parser for Tachyon collapsed-stack text, including duplicate-path aggregation and
  line-numbered malformed-input errors.
- A sample-derived time estimate helper that divides sample count by the configured sampling rate.
- A bounded local profiling runner that starts Tachyon without a shell, restricts targets to a
  configured workload directory, generates output filenames server-side, and applies timeouts.
- Session state transitions from `created` to `running` and then `completed`, `failed`, or
  `cancelled` based on the execution outcome.
- Persisted per-stack sample counts and sample-derived time estimates in `stack_samples`.
- An API result endpoint that returns stack frames, counts, and estimated sampled time.
- CI tests that call the API, run the real Tachyon CLI, and verify that stack aggregates are
  persisted and retrievable.

A newly created session still has status `created` and contains metadata only. Profiling begins
only after calling its bounded `/run` endpoint. The run request waits for the capture to finish.

See [backend/README.md](backend/README.md) for backend setup, MySQL, migration, API, and test
instructions. See [frontend/README.md](frontend/README.md) for the Vite proxy and frontend setup.

## Frontend status

The dashboard now uses a typed API client and displays API connection state, recent profiling
sessions, session creation, bounded capture controls, persisted profiling results, a sample-based
flamegraph, and a hot-stack table. It provides loading, empty, and error states.

Only values returned by the API are shown as measurements: sample count, unique stack count,
sampling rate, and sample-derived time. Thread attribution, async-task attribution, event-loop
diagnostics, and profiling overhead remain explicitly unavailable. The previous mock KPI and
thread/blocker data is no longer used by the main dashboard.

## Metrics: interpretation rules

| Metric | Intended meaning | Required caveat |
|---|---|---|
| Sample count | Number of observations attributed to a stack | A sampling count, not a call count |
| Estimated sampled time | Sample count multiplied by the documented sampling interval | Statistical estimate, not exact per-function wall time |
| Thread activity | Samples grouped by OS thread | Only for capture modes that record the required thread context |
| Async-task context | Async-aware stack/task information | Display only when reliably present in the capture |
| Event-loop diagnostics | Signals that may indicate blocking behavior | Diagnostic evidence, not proof of causation |
| Profiling overhead | Profiled workload compared with an unprofiled baseline | Must be measured; no zero-overhead claim |

No benchmark numbers are published because a reproducible benchmark has not yet been implemented.

## Development and checks

The repository uses separate frontend and backend validation workflows:

- Frontend: Node.js 26, `npm ci`, `npm run build`, and `npm run lint`.
- Backend: CPython 3.15.3, Ruff, pytest, Alembic migration against MySQL 8.4, and a direct database
  connectivity query.

GitHub Actions is the source of truth for these checks. See the
[Actions runs](https://github.com/SanthoshJ2007/TachyonPulse/actions).

## Implementation status

| Area | Status |
|---|---|
| Architecture and technology selection | Implemented and documented |
| Existing frontend prototype | Implemented; uses demo data |
| Frontend TypeScript/JSX repairs | Implemented and validated |
| Frontend production build and lint | Passed in GitHub Actions |
| FastAPI app and configuration | Implemented and validated in CI |
| Health endpoints | Implemented and covered by tests |
| Session create/list/get API | Implemented and covered by tests |
| Bounded session run API | Implemented and covered by end-to-end API tests |
| Profiling subprocess lifecycle | Implemented for synchronous bounded run, with timeout/cancellation cleanup |
| SQLAlchemy session and stack models | Implemented |
| MySQL 8.4 migrations | Applied successfully in CI |
| Collapsed-stack output parser | Implemented; unit tests and real CLI/API captures passed |
| Per-stack sample persistence and aggregation | Implemented and tested |
| Stack result API | Implemented and tested |
| Backend Ruff and API/runner tests | Passed in GitHub Actions |
| Frontend-to-backend API integration | Implemented with typed API client and local Vite proxy |
| Durable background job queue and separate stop endpoint | Not implemented |
| Thread-level aggregation | Not implemented |
| Async-task attribution and event-loop diagnostics | Not implemented |
| Other Tachyon output parsers (pstats, Gecko, binary) | Not implemented |
| Async attribution and event-loop diagnostics | Not implemented |
| Real workload benchmark and overhead report | Not implemented |
| Dashboard build and lint | Passed in GitHub Actions |
| Browser-driven local demonstration | Not yet verified on a developer machine |

## Roadmap

1. Verify the connected UI and API locally using a real MySQL database and the included workload.
2. Add process supervision suitable for longer runs, durable background jobs, and a separate stop
   endpoint.
3. Add thread-level aggregation using a compatible all-thread capture mode.
4. Investigate async-aware captures separately and add async-task attribution only where reliable.
5. Add diagnostic event-loop blocker signals only when supported by actual captured evidence.
6. Extend parsing only for additional documented Tachyon output formats as needed.
7. Add reproducible async/thread workloads and profiled-versus-unprofiled overhead benchmarks.
8. Complete clean-environment setup verification and document runtime limitations.
9. Add session comparison after comparable capture metadata is available.
10. Add screenshots and a demo after the end-to-end application runs locally.

Only mark roadmap items complete when their behavior exists and has been validated.

---

*TachyonPulse is intended to make concurrent Python execution easier to investigate while keeping
measurement and attribution limitations explicit.*
