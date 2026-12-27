# TachyonPulse

**Python Async and Thread Profiling Dashboard**

TachyonPulse is a developer tool for investigating sampled execution in Python applications. The
goal is to help developers find hot stack paths, inspect thread activity, understand asynchronous
execution where attribution is supported, and compare profiling results without hiding the limits
of statistical sampling.

TachyonPulse does **not** claim zero overhead. Profiling overhead will be measured against an
unprofiled workload under documented conditions before performance claims are made.

## Project status

The current integration work contains a tested frontend prototype, a FastAPI session API, a
bounded Tachyon runner, a collapsed-stack parser, and persisted per-stack sample aggregates. A
real CPython 3.15.3 Tachyon capture is exercised both through the API and directly in CI. It is
**not yet a complete profiling application**: live API-to-dashboard integration, thread metrics,
async-task attribution, event-loop diagnostics, and overhead benchmarking remain outstanding.

See [Implementation status](#implementation-status) for the exact boundary between completed and
planned work.

## Architecture

| Area | Technology | Current state |
|---|---|---|
| Backend API | FastAPI | Health, session metadata, bounded profiling run, and stack-result endpoints implemented |
| Persistence | MySQL 8.4, SQLAlchemy 2.x | Session and stack sample models, repositories/services, and Alembic migrations implemented |
| Runtime target | CPython 3.15.x | Backend CI runs on CPython 3.15.3 |
| Sampling profiler | Standard-library `profiling.sampling` (Tachyon) | Real CLI capture smoke-tested on CPython 3.15.3; API runner pending |
| Profiler isolation | Separate Tachyon subprocess | Bounded runner implemented with timeout and process-tree cleanup; no durable worker queue yet |
| Output processing | Project-owned parser | Collapsed-stack parser implemented, tested, and integrated with API persistence; other formats pending |
| Frontend | React, TypeScript, Vite, Tailwind CSS | Existing dashboard prototype retained and frontend build/lint validated |
| Visualization | Flamegraph-oriented view | Prototype component uses demonstration data only |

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

The dotted connections are future work, not working components.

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

See [backend/README.md](backend/README.md) for local setup, MySQL, migration, API, and test
instructions.

## Frontend status

The existing dashboard components (Navbar, MetricCard, FlamegraphView, BlockerTable, and
ThreadInspector) have been retained. The malformed KPI JSX and TypeScript import errors were
repaired. The current UI displays an explicit demo-data notice; its numbers and visualizations are
not live profiler measurements.

The frontend API client, loading/error states, and session controls connected to real backend data
are still outstanding. The current dashboard continues to display labelled prototype data only.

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
| Frontend-to-backend API integration | Not implemented |
| Durable background job queue and separate stop endpoint | Not implemented |
| Thread-level aggregation | Not implemented |
| Async-task attribution and event-loop diagnostics | Not implemented |
| Other Tachyon output parsers (pstats, Gecko, binary) | Not implemented |
| Async attribution and event-loop diagnostics | Not implemented |
| Real workload benchmark and overhead report | Not implemented |
| End-to-end application demonstration | Not implemented |

## Roadmap

1. Add a frontend API client and truthful loading, empty, error, and unavailable states.
2. Connect session selection, run controls, stack data, and actual results to the backend.
3. Add process supervision suitable for longer runs, durable background jobs, and a separate stop
   endpoint.
4. Add thread-level aggregation using a compatible all-thread capture mode.
5. Investigate async-aware captures separately and add async-task attribution only where reliable.
6. Add diagnostic event-loop blocker signals only when supported by actual captured evidence.
7. Extend parsing only for additional documented Tachyon output formats as needed.
8. Add reproducible async/thread workloads and profiled-versus-unprofiled overhead benchmarks.
9. Complete clean-environment setup verification and document runtime limitations.
10. Add screenshots and a demo only after the end-to-end application runs locally.

Only mark roadmap items complete when their behavior exists and has been validated.

---

*TachyonPulse is intended to make concurrent Python execution easier to investigate while keeping
measurement and attribution limitations explicit.*
