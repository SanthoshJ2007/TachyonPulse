import React, { useEffect, useState } from 'react';
import { Activity, AlertTriangle, Cpu, Layers } from 'lucide-react';
import { mockSessionData } from './data/mockProfileData';
import { fetchProfilerSession } from './services/api';
import { Navbar } from './components/Navbar';
import { MetricCard } from './components/MetricCard';
import { FlamegraphView } from './components/FlamegraphView';
import { BlockerTable } from './components/BlockerTable';
import { ThreadInspector } from './components/ThreadInspector';

export function App() {
  const [session, setSession] = useState(mockSessionData);
  const [source, setSource] = useState<'live' | 'mock'>('mock');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadSession = async () => {
    setLoading(true);
    const result = await fetchProfilerSession();
    setSession(result.data);
    setSource(result.source);
    setErrorBanner(result.error ?? null);
    setLoading(false);
  };

  useEffect(() => {
    loadSession();
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar
        pid={session.pid}
        serviceName={session.serviceName}
        onRefresh={loadSession}
      />

      <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
        {errorBanner && (
          <div className="bg-amber-500/10 border border-amber-500/40 text-amber-200 px-4 py-2.5 rounded-lg text-xs flex items-center justify-between">
            <span>{errorBanner}</span>
            <span className="font-mono uppercase text-[10px] px-2 py-0.5 bg-amber-500/20 rounded">
              {source}
            </span>
          </div>
        )}

        {loading && (
          <div className="text-xs text-slate-400 animate-pulse">
            Refreshing profiler telemetry...
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Sampling Overhead"
            value={${session.samplingOverheadPercent}%}
            subtitle="Target limit: < 2.0%"
            icon={<Activity className="w-5 h-5 text-emerald-400" />}
          />
          <MetricCard
            title="Event Loop Lag (p99)"
            value={${session.eventLoopLagP99Ms} ms}
            subtitle="Threshold: 20.0 ms"
            icon={<AlertTriangle className="w-5 h-5 text-amber-400" />}
          />
          <MetricCard
            title="Active Async Tasks"
            value={session.activeAsyncTasks.toString()}
            subtitle="Tracked via sys.monitoring"
            icon={<Layers className="w-5 h-5 text-indigo-400" />}
          />
          <MetricCard
            title="OS Threads"
            value={session.activeThreads.toString()}
            subtitle={session.pythonVersion}
            icon={<Cpu className="w-5 h-5 text-sky-400" />}
          />
        </div>

        <FlamegraphView root={session.flamegraphRoot} />
        <BlockerTable blockers={session.blockers} />
        <ThreadInspector threads={session.threads} />
      </main>
    </div>
  );
}

export default App;
