import { Activity, AlertTriangle, Cpu, Layers } from 'lucide-react';
import { mockSessionData } from './data/mockProfileData';
import { Navbar } from './components/Navbar';
import { MetricCard } from './components/MetricCard';
import { FlamegraphView } from './components/FlamegraphView';
import { BlockerTable } from './components/BlockerTable';
import { ThreadInspector } from './components/ThreadInspector';

export function App() {
  const session = mockSessionData;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar
        pid={session.pid}
        serviceName={session.serviceName}
        onRefresh={() => window.location.reload()}
      />

      <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100"
        >
          <strong>Demo data only.</strong> The values below are static prototype
          data, not measurements from a running Tachyon profiler or backend.
        </div>

        <section aria-label="Demo profiling metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Sampling Overhead (demo)"
            value={`${session.samplingOverheadPercent.toFixed(1)}%`}
            subtitle="Illustrative value; not measured"
            icon={<Activity className="w-5 h-5 text-emerald-400" />}
          />
          <MetricCard
            title="Event Loop Lag p99 (demo)"
            value={`${session.eventLoopLagP99Ms.toFixed(1)} ms`}
            subtitle="Illustrative value; not measured"
            icon={<AlertTriangle className="w-5 h-5 text-amber-400" />}
          />
          <MetricCard
            title="Active Async Tasks (demo)"
            value={session.activeAsyncTasks.toString()}
            subtitle="Task attribution is not implemented"
            icon={<Layers className="w-5 h-5 text-indigo-400" />}
          />
          <MetricCard
            title="OS Threads (demo)"
            value={session.activeThreads.toString()}
            subtitle={session.pythonVersion}
            icon={<Cpu className="w-5 h-5 text-sky-400" />}
          />
        </section>

        <FlamegraphView root={session.flamegraphRoot} />
        <BlockerTable blockers={session.blockers} />
        <ThreadInspector threads={session.threads} />
      </main>
    </div>
  );
}

export default App;
