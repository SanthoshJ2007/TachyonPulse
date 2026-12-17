# TachyonPulse

## 1. Project Introduction

**Python Async and Thread Profiling Dashboard**

TachyonPulse is a Python profiling dashboard designed to help developers inspect sampled execution across threads and asynchronous tasks. Its goal is to turn profiler output into session-based, stack-oriented metrics that make concurrent application behavior easier to investigate.

The finalized design uses FastAPI, MySQL, SQLAlchemy, Python 3.15's Tachyon sampling API (`profiling.sampling`), an isolated profiler subprocess, and a custom parser maintained by this project.

> **Project status:** The architecture and requirements are defined. The capabilities described in this README are the target scope; they should not be read as claims that the implementation is already complete. See [Current Repository Status](#10-current-repository-status).

## 2. Problem Statement

Python applications often combine asynchronous tasks with work running across multiple threads. When an application slows down, developers need more than a single duration value: they need to understand which stacks are being sampled, which threads are active, and where asynchronous work can be attributed reliably.

TachyonPulse is intended to address several practical difficulties:

- Understanding where sampled execution is concentrated across call stacks.
- Comparing activity across threads.
- Showing async-task metrics when the available profiling context supports reliable attribution.
- Surfacing patterns that may indicate event-loop blocking.
- Reviewing profiling sessions and their lifecycle status in one dashboard.

The project is sampling-based. Its measurements are intended to support investigation and comparison, not to represent perfectly exact execution timing or definitive diagnoses.

## 3. Selected Architecture and Technology Stack

The architecture separates the API and session-management responsibilities from the profiling process and output interpretation. Profiling runs in a separate subprocess so the profiler execution is isolated from the FastAPI request-handling process.

| Area | Selected technology or approach |
|---|---|
| Backend API | FastAPI |
| Database | MySQL |
| ORM | SQLAlchemy |
| Profiling API | Python 3.15 Tachyon sampling API: `profiling.sampling` |
| Profiler execution | Separate subprocess |
| Output processing | Custom, project-owned parser |
| Dashboard | Session and profiling-results dashboard; frontend framework is not specified here |

### High-level architecture

```mermaid
flowchart TD
    UI[Dashboard] <--> API[FastAPI backend]
    API <--> SESSION[Profiling session management]
    SESSION <--> ORM[SQLAlchemy]
    ORM <--> DB[(MySQL)]
    SESSION --> PROC[Isolated profiler subprocess]
    PROC --> SAMPLER[Python 3.15 Tachyon sampling API<br/>profiling.sampling]
    SAMPLER --> OUTPUT[Profiler output]
    OUTPUT --> PARSER[Project-owned output parser]
    PARSER --> ORM
```

The diagram describes the intended component boundaries and data flow. It does not imply that these components have already been implemented.

### Architecture responsibilities

- **FastAPI** exposes the backend interface and coordinates profiling-session operations.
- **Session management** tracks each profiling run and its status.
- **The profiler subprocess** executes profiling separately from the API process.
- **The Tachyon sampling API** supplies the sampling mechanism used by the profiling process.
- **The custom parser** interprets profiler output and converts it into project-defined structured data.
- **SQLAlchemy and MySQL** provide the persistence layer for session information and processed profiling data.
- **The dashboard** presents sessions, statuses, and available profiling summaries.

## 4. Core Capabilities

The following capabilities define the intended product scope. They are requirements, not a statement that each feature is currently available.

1. **Profiling session management** — create and track profiling sessions, including their lifecycle status.
2. **Isolated profiling execution** — run the profiling operation in a separate subprocess rather than inside the FastAPI request-handling process.
3. **Profiler-output parsing** — process the sampling output using a custom parser owned by the project.
4. **Stack-level metrics** — report sample counts and estimated sampled time for individual stacks.
5. **Thread-level metrics** — break down profiling observations by thread.
6. **Async-task metrics** — provide task-level breakdowns where the sampling context supports reliable attribution; do not infer task ownership when it cannot be established.
7. **Likely event-loop blocker detection** — surface diagnostic signals that may indicate blocking behavior.
8. **Flame-graph-ready data** — organize stack information and sample weights in a form suitable for flame-graph visualization or downstream tooling.
9. **Profiling dashboard** — display profiling sessions and their statuses, with profiling summaries as the relevant data becomes available.

## 5. High-Level Workflow

The intended end-to-end workflow is:

1. A user starts a profiling session through the dashboard or backend API.
2. FastAPI creates and tracks the session.
3. The backend starts a separate subprocess for the profiling operation.
4. The subprocess uses Python 3.15's Tachyon sampling API (`profiling.sampling`) to collect profiling samples.
5. The profiler output is passed to the project-owned parser.
6. The parser converts the output into structured stack and execution-context data.
7. The application derives sample counts, estimated time per stack, thread breakdowns, and async-task breakdowns where attribution is reliable.
8. Session information and processed profiling data are persisted through SQLAlchemy to MySQL.
9. The dashboard presents the session status and the profiling data available for that session.

The exact process-launch configuration, inter-process communication mechanism, output format, and database schema are implementation decisions and are not specified by this overview.

## 6. Metrics and Interpretation

TachyonPulse is designed around sampled observations. Every metric should be interpreted with the sampling method and its attribution limits in mind.

| Metric | Meaning | Interpretation |
|---|---|---|
| Sample count | Number of samples attributed to a stack or grouping | Indicates how frequently that stack was observed in the collected samples. |
| Estimated time per stack | Sample-derived estimate of execution time associated with a stack | An estimate, not an exact measurement of wall-clock time spent in that stack. |
| Thread breakdown | Sample metrics grouped by thread | Helps compare where sampled activity appears across threads. |
| Async-task breakdown | Sample metrics grouped by async task when attribution is reliable | Task attribution may be unavailable or incomplete; it must not be guessed. |
| Likely event-loop blockers | Diagnostic signals suggesting that work may be blocking the event loop | A lead for investigation, not definitive proof that a particular operation caused a stall. |
| Flame-graph-ready data | Stack-oriented data with aggregated sample information | Intended to support flame-graph visualization; it does not by itself claim that a flame-graph renderer is implemented. |

### Important measurement caveats

- **Sampled time is estimated.** Sample counts and sampling configuration can support a time estimate, but the estimate is not an exact per-stack execution duration.
- **Sampling has overhead.** Profiling can affect the workload being observed. TachyonPulse does not claim literal zero overhead; overhead should be measured against an unprofiled baseline.
- **Async attribution has limits.** Task-level metrics should only be shown where the available context supports reliable attribution. Missing attribution is preferable to a misleading assignment.
- **Blocker detection is diagnostic.** A likely-blocker signal is an indication to investigate, not a definitive diagnosis or proof of causation.

## 7. Data and Session Design

The logical data model is organized around a profiling session. The precise table names, column definitions, indexes, and migrations will be established during implementation.

### Profiling session

A session represents one profiling run. It needs to provide enough information to identify the run, track its lifecycle status, and associate the run with its results and outcome.

### Profiling results

Processed observations are associated with the session that produced them. The logical result data includes:

- Stack identity or stack-frame information.
- Sample counts and sample-derived estimated time.
- Thread context for thread-level aggregation.
- Optional async-task context when reliable attribution is available.
- Aggregated stack data suitable for flame-graph consumers.

### Persistence and relationships

- **SQLAlchemy** is the ORM layer between the application and the database.
- **MySQL** is the selected persistence store.
- Session information and processed results are associated so that the dashboard can retrieve a session and its available metrics.
- Parser failures or unsuccessful profiler executions should be distinguishable from valid completed profiling results.

This section describes the intended data responsibilities, not an existing database schema.

## 8. Development Roadmap

The architecture and core requirements are finalized. The remaining work is to implement and validate the system in stages.

- [x] Finalize the project scope, technology choices, and high-level architecture.
- [ ] Implement FastAPI endpoints and profiling-session lifecycle management.
- [ ] Define SQLAlchemy models and MySQL persistence for sessions and profiling results.
- [ ] Implement isolated profiler-subprocess execution and status handling.
- [ ] Integrate Python 3.15's Tachyon sampling API (`profiling.sampling`).
- [ ] Implement and test the project-owned profiler-output parser.
- [ ] Add stack sample counts and estimated-time aggregation.
- [ ] Add thread-level metrics and reliable async-task attribution where supported.
- [ ] Implement diagnostic likely-event-loop-blocker signals.
- [ ] Produce flame-graph-ready structured profiling data.
- [ ] Build the dashboard for session lists, statuses, and profiling summaries.
- [ ] Add automated tests, representative workloads, and measured overhead evaluation.
- [ ] Document verified setup, usage, and demonstration steps.

Roadmap items should only be marked complete after the corresponding behavior exists and has been validated.

## 9. Quality and Success Criteria

The project will be evaluated on correctness, reliability, interpretability, and transparency.

- **Session correctness:** session creation, status tracking, and terminal outcomes accurately reflect profiling execution.
- **Process isolation:** profiling runs in the intended separate subprocess, and subprocess failures do not get presented as successful profiles.
- **Parser reliability:** supported profiler output is parsed consistently, and invalid or incomplete output is handled clearly.
- **Metric integrity:** sample counts and stack aggregations are internally consistent; estimated time is labelled and interpreted as an estimate.
- **Attribution integrity:** thread metrics are grouped correctly, and async-task metrics are reported only when attribution is reliable.
- **Diagnostic restraint:** event-loop blocker signals are presented as indications for investigation, not definitive conclusions.
- **Visualization readiness:** structured stack data retains the information needed by flame-graph tooling.
- **Operational transparency:** profiling overhead is evaluated against an unprofiled baseline; no zero-overhead claim is made without evidence.
- **Usability and maintainability:** the dashboard makes session status understandable, and the code, tests, and documentation support repeatable development.

No benchmark values or performance claims are published until they have been measured and can be reproduced.

## 10. Current Repository Status

The architecture and requirements described in this README are finalized at the design level.

At the time this README was updated, the inspected `main` branch contained only `README.md`. The repository did not contain checked-in application code, database models or migrations, parser implementation, dashboard implementation, tests, dependency manifests, setup instructions, benchmark results, or screenshots.

Accordingly:

- The capabilities in this document describe the intended system and its requirements.
- The selected technology stack records the finalized architectural decisions.
- Implementation and validation status must be updated as working components are added to the repository.
- Installation and usage commands, screenshots, and benchmark results are intentionally omitted until they exist and can be verified.

---

*TachyonPulse aims to make sampled async and thread execution easier to inspect while keeping measurement limitations explicit.*
