import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Activity,
  AlertCircle,
  Clock3,
  Database,
  Gauge,
  Layers,
  Play,
  Plus,
  RefreshCw,
} from 'lucide-react';

import {
  ApiError,
  checkApiHealth,
  createProfilingSession,
  getProfilingResults,
  listProfilingSessions,
  runProfilingSession,
} from './api';
import { FlamegraphView } from './components/FlamegraphView';
import { MetricCard } from './components/MetricCard';
import { Navbar } from './components/Navbar';
import type { ApiConnectionState } from './components/Navbar';
import { buildFlamegraph } from './profileTransform';
import type { ProfilingResults, ProfilingSession } from '../types/api';

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  return error instanceof Error ? error.message : 'An unexpected error occurred.';
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function statusClass(status: ProfilingSession['status']): string {
  switch (status) {
    case 'completed':
      return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30';
    case 'running':
      return 'bg-sky-500/10 text-sky-300 border-sky-500/30';
    case 'failed':
      return 'bg-rose-500/10 text-rose-300 border-rose-500/30';
    case 'cancelled':
      return 'bg-slate-700 text-slate-300 border-slate-600';
    default:
      return 'bg-amber-500/10 text-amber-300 border-amber-500/30';
  }
}

export function App() {
  const [apiState, setApiState] = useState<ApiConnectionState>('checking');
  const [sessions, setSessions] = useState<ProfilingSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [results, setResults] = useState<ProfilingResults | null>(null);

  const [sessionName, setSessionName] = useState('Local profiling run');
  const [targetScript, setTargetScript] = useState('example_workload.py');
  const [durationSeconds, setDurationSeconds] = useState('2');
  const [samplingRateHz, setSamplingRateHz] = useState('250');

  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [running, setRunning] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resultsError, setResultsError] = useState<string | null>(null);

  const selectedSession =
    sessions.find((session) => session.id === selectedSessionId) ?? null;

  const refreshSessions = useCallback(async () => {
    setRefreshing(true);
    setErrorMessage(null);

    try {
      await checkApiHealth();
      setApiState('connected');

      const latestSessions = await listProfilingSessions();
      setSessions(latestSessions);
      setSelectedSessionId((currentId) => {
        if (currentId && latestSessions.some((session) => session.id === currentId)) {
          return currentId;
        }
        return latestSessions[0]?.id ?? null;
      });
    } catch (error) {
      setApiState('unavailable');
      setErrorMessage(getErrorMessage(error));
    } finally {
      setRefreshing(false);
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSessions();
  }, [refreshSessions]);

  useEffect(() => {
    if (!selectedSession || selectedSession.status !== 'completed') {
      setResults(null);
      setResultsError(null);
      return;
    }

    let active = true;
    setResults(null);
    setResultsError(null);

    getProfilingResults(selectedSession.id)
      .then((profileResults) => {
        if (active) {
          setResults(profileResults);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setResultsError(getErrorMessage(error));
        }
      });

    return () => {
      active = false;
    };
  }, [selectedSession?.id, selectedSession?.status]);

  const flamegraphRoot = useMemo(() => {
    if (!results) {
      return null;
    }
    return buildFlamegraph(results.stacks, results.total_samples);
  }, [results]);

  async function handleCreateSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setErrorMessage(null);

    try {
      const created = await createProfilingSession({ name: sessionName });
      setSessions((current) => [
        created,
        ...current.filter((item) => item.id !== created.id),
      ]);
      setSelectedSessionId(created.id);
      setSessionName('');
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setCreating(false);
    }
  }

  async function handleRunSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSession || selectedSession.status !== 'created') {
      return;
    }

    setRunning(true);
    setErrorMessage(null);
    setResults(null);
    setResultsError(null);

    try {
      const updated = await runProfilingSession(selectedSession.id, {
        target_script: targetScript.trim(),
        duration_seconds: Number(durationSeconds),
        sampling_rate_hz: Number(samplingRateHz),
      });

      setSessions((current) =>
        current.map((session) => (session.id === updated.id ? updated : session)),
      );
    } catch (error) {
      setErrorMessage(getErrorMessage(error));

      try {
        const latestSessions = await listProfilingSessions();
        setSessions(latestSessions);
      } catch {
        // Preserve the original profiling error. A later refresh can reload session state.
      }
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar
        apiState={apiState}
        onRefresh={() => void refreshSessions()}
        refreshing={refreshing || initialLoading}
      />

      <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-100 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Plus className="w-5 h-5 text-indigo-400" />
              <div>
                <h2 className="font-semibold text-sm">Create profiling session</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Create a session record before launching a capture.
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateSession} className="flex flex-col sm:flex-row gap-3">
              <label className="flex-1 min-w-0">
                <span className="sr-only">Session name</span>
                <input
                  value={sessionName}
                  onChange={(event) => setSessionName(event.target.value)}
                  minLength={1}
                  maxLength={120}
                  required
                  placeholder="Session name"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
                />
              </label>
              <button
                type="submit"
                disabled={apiState !== 'connected' || creating || !sessionName.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-medium transition"
              >
                {creating ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                Create session
              </button>
            </form>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-sky-400" />
                <h2 className="font-semibold text-sm">Recent sessions</h2>
              </div>
              <span className="text-xs text-slate-500">{sessions.length} loaded</span>
            </div>

            {initialLoading ? (
              <p className="text-sm text-slate-400">Loading sessions from the API…</p>
            ) : sessions.length === 0 ? (
              <p className="text-sm text-slate-500">
                No sessions yet. Create one to profile a local Python workload.
              </p>
            ) : (
              <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
                {sessions.map((session) => (
                  <button
                    type="button"
                    key={session.id}
                    onClick={() => setSelectedSessionId(session.id)}
                    className={`w-full text-left rounded-lg border px-3 py-2.5 transition ${
                      selectedSessionId === session.id
                        ? 'border-indigo-500/60 bg-indigo-500/10'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">{session.name}</span>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wide ${statusClass(session.status)}`}
                      >
                        {session.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {formatDate(session.created_at)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {selectedSession && (
          <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-500">
                  Selected session
                </p>
                <h2 className="text-lg font-semibold mt-1">{selectedSession.name}</h2>
                <p className="text-xs text-slate-500 mt-1 font-mono break-all">
                  {selectedSession.id}
                </p>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs uppercase tracking-wide ${statusClass(selectedSession.status)}`}
              >
                {selectedSession.status}
              </span>
            </div>

            {selectedSession.status === 'created' ? (
              <form
                onSubmit={handleRunSession}
                className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <label className="sm:col-span-2">
                  <span className="block text-xs text-slate-400 mb-1.5">
                    Workload script
                  </span>
                  <input
                    value={targetScript}
                    onChange={(event) => setTargetScript(event.target.value)}
                    required
                    maxLength={255}
                    placeholder="example_workload.py"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </label>
                <label>
                  <span className="block text-xs text-slate-400 mb-1.5">
                    Duration (seconds)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    step={1}
                    required
                    value={durationSeconds}
                    onChange={(event) => setDurationSeconds(event.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </label>
                <label>
                  <span className="block text-xs text-slate-400 mb-1.5">
                    Sampling rate (Hz)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    step={1}
                    required
                    value={samplingRateHz}
                    onChange={(event) => setSamplingRateHz(event.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </label>

                <div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    The script must be inside the backend's configured workload directory.
                    Only run scripts you trust.
                  </p>
                  <button
                    type="submit"
                    disabled={
                      apiState !== 'connected' || running || !targetScript.trim()
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-semibold transition"
                  >
                    {running ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Play className="w-4 h-4" />
                    )}
                    {running ? 'Profiling workload…' : 'Run Tachyon capture'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div className="rounded-lg bg-slate-950 border border-slate-800 p-3">
                  <p className="text-xs text-slate-500">Target script</p>
                  <p className="font-mono mt-1 break-all">
                    {selectedSession.target_script ?? 'Not started'}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-950 border border-slate-800 p-3">
                  <p className="text-xs text-slate-500">Capture settings</p>
                  <p className="mt-1">
                    {selectedSession.duration_seconds ?? '—'} s ·{' '}
                    {selectedSession.sampling_rate_hz ?? '—'} Hz
                  </p>
                </div>
                <div className="rounded-lg bg-slate-950 border border-slate-800 p-3">
                  <p className="text-xs text-slate-500">Finished</p>
                  <p className="mt-1">
                    {selectedSession.finished_at
                      ? formatDate(selectedSession.finished_at)
                      : 'Not finished'}
                  </p>
                </div>
              </div>
            )}

            {selectedSession.status === 'failed' && selectedSession.error_message && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
                {selectedSession.error_message}
              </div>
            )}
          </section>
        )}

        {results && selectedSession && (
          <>
            <section
              aria-label="Measured profiling results"
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
            >
              <MetricCard
                title="Samples collected"
                value={results.total_samples.toLocaleString()}
                subtitle="Actual Tachyon sample observations"
                icon={<Activity className="w-5 h-5 text-emerald-400" />}
              />
              <MetricCard
                title="Unique stack paths"
                value={results.stacks.length.toLocaleString()}
                subtitle="Aggregated collapsed stacks"
                icon={<Layers className="w-5 h-5 text-indigo-400" />}
              />
              <MetricCard
                title="Sampling rate"
                value={`${results.sampling_rate_hz.toLocaleString()} Hz`}
                subtitle="Requested capture rate"
                icon={<Gauge className="w-5 h-5 text-sky-400" />}
              />
              <MetricCard
                title="Estimated sampled time"
                value={`${results.total_estimated_time_seconds.toFixed(3)} s`}
                subtitle="Sample count divided by sampling rate"
                icon={<Clock3 className="w-5 h-5 text-amber-400" />}
              />
            </section>

            {flamegraphRoot && <FlamegraphView root={flamegraphRoot} />}

            <section className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold text-sm">Hot stack paths</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Sorted by observed sample count. Time values are statistical estimates.
                  </p>
                </div>
                <span className="text-xs text-slate-500">
                  {results.stacks.length} paths
                </span>
              </div>
              {results.stacks.length === 0 ? (
                <p className="p-5 text-sm text-slate-500">
                  The profiler did not return stack samples.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase">
                      <tr>
                        <th className="px-5 py-3">Stack path</th>
                        <th className="px-5 py-3 text-right">Samples</th>
                        <th className="px-5 py-3 text-right">Estimated time</th>
                        <th className="px-5 py-3 text-right">Sample share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {results.stacks.map((stack) => (
                        <tr key={stack.stack_key} className="hover:bg-slate-800/40">
                          <td className="px-5 py-3 font-mono text-xs text-slate-200 min-w-[24rem]">
                            {stack.frames.join('  ›  ')}
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums">
                            {stack.sample_count.toLocaleString()}
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums text-amber-300">
                            {stack.estimated_time_seconds.toFixed(3)} s
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums text-slate-400">
                            {(
                              (stack.sample_count / Math.max(results.total_samples, 1)) *
                              100
                            ).toFixed(1)}
                            %
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {resultsError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          >
            Could not load profiling results: {resultsError}
          </div>
        )}

        {selectedSession?.status === 'completed' &&
          !results &&
          !resultsError && (
            <div
              role="status"
              className="rounded-lg border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-slate-400"
            >
              Loading persisted stack results…
            </div>
          )}

        <section className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="font-semibold text-sm">Capture scope and measurement limits</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs uppercase tracking-wide text-emerald-300 mb-1.5">
                Available in this capture
              </p>
              <p className="text-slate-400">
                Sample counts, collapsed stack paths and sample-derived time estimates from the
                Tachyon capture.
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-amber-300 mb-1.5">
                Not available yet
              </p>
              <p className="text-slate-400">
                OS-thread attribution, async-task attribution, event-loop lag, blocker detection
                and profiling overhead benchmarks are not provided by this current result API.
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-500 border-t border-slate-800 pt-3">
            Estimated sampled time is not exact function wall-clock time. This dashboard does not
            claim zero profiling overhead.
          </p>
        </section>

        {apiState === 'unavailable' && !initialLoading && (
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <AlertCircle className="w-3.5 h-3.5" />
            Start the FastAPI backend and refresh to load live sessions.
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
