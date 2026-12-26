import React, { useState } from 'react';
import { Activity, AlertTriangle, Cpu, Layers } from 'lucide-react';
import { mockSessionData } from './data/mockProfileData';
import { Navbar } from './components/Navbar';
import { MetricCard } from './components/MetricCard';
import { FlamegraphView } from './components/FlamegraphView';
import { BlockerTable } from './components/BlockerTable';
import { ThreadInspector } from './components/ThreadInspector';

export function App() {
  const [session] = useState(mockSessionData);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar
        pid={session.pid}
        serviceName={session.serviceName}
        onRefresh={() => window.location.reload()}
      />

      <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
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
