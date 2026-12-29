# TachyonPulse Frontend

React, TypeScript and Vite dashboard for the TachyonPulse FastAPI backend.

## Local development

Start the backend and MySQL first. Follow [../backend/README.md](../backend/README.md), apply
Alembic migrations, and run FastAPI on `127.0.0.1:8000`.

From the repository root:

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. The Vite development server proxies `/api` and `/health` to
`http://127.0.0.1:8000`, so local development does not need a browser CORS exception.

## Frontend configuration

The API client defaults to `/api/v1`. For a deployment that uses a same-origin reverse proxy,
set `VITE_API_BASE_URL=/api/v1` at build time. For a different API path, set the full base
URL, including `/api/v1`, using `VITE_API_BASE_URL`.

The API must expose the same session and result contract documented in the backend OpenAPI
schema. A cross-origin deployment needs an explicitly configured backend CORS policy or a
same-origin reverse proxy; this repository currently configures only the local Vite proxy.

## Commands

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

## Live dashboard capabilities

- API connection status and session refresh.
- Create a profiling session.
- Select a created session and start a bounded Tachyon capture.
- View session status and capture settings.
- View API-backed sample count, unique stack count, requested sampling rate, and
  sample-derived time estimate.
- Inspect aggregated stack paths and a flamegraph derived from those paths.

Thread attribution, async-task attribution, event-loop lag, blocker detection and profiling
overhead are intentionally shown as unavailable. Do not substitute mock values for them.
