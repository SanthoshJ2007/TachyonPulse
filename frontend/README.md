# TachyonPulse Frontend Dashboard

React + TypeScript + Tailwind CSS observability UI for **TachyonPulse** (Zero-Overhead Production Async & Thread Profiler).

## Features Implemented (Weeks 1-2)
- **KPI Telemetry Cards:** Live sampling overhead (<2% target), p99 event-loop lag, active async tasks, and OS thread count.
- **Interactive Flamegraph Viewer:** Zoomable stack visualization highlighting synchronous event-loop blockers.
- **Event-Loop Blocker Table:** Lists coroutines stalling the asyncio loop beyond 20ms with source file/line numbers.
- **OS Thread Inspector:** Real-time thread state monitor (RUNNING, IO_BLOCKED, SLEEPING) with captured frame stack traces.

## Local Setup
1. Open terminal in the frontend folder: cd frontend
2. Install dependencies: npm install
3. Start the dev server: npm run dev
