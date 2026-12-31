import React, { useEffect, useState } from 'react';
import { Activity, RefreshCw, Timer } from 'lucide-react';

interface NavbarProps {
  pid: number;
  serviceName: string;
  onRefresh: () => void;
}

type PollInterval = 0 | 5000 | 10000;

export function Navbar({ pid, serviceName, onRefresh }: NavbarProps) {
  const [intervalMs, setIntervalMs] = useState<PollInterval>(0);

  useEffect(() => {
    if (intervalMs === 0) return;
    const id = window.setInterval(() => {
      onRefresh();
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs, onRefresh]);

  return (
    <header className="bg-slate-900/90 backdrop-blur border-b border-slate-800 sticky top-0 z-10">
      <div className="max-w-7xl mx-auto px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30">
            <Activity className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-slate-100">
              TachyonPulse
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              {serviceName} &middot; PID {pid}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1">
            <Timer className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={intervalMs}
              onChange={(e) => setIntervalMs(Number(e.target.value) as PollInterval)}
              aria-label="Auto-refresh interval"
              className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value={0} className="bg-slate-900">Auto: Off</option>
              <option value={5000} className="bg-slate-900">Auto: 5s</option>
              <option value={10000} className="bg-slate-900">Auto: 10s</option>
            </select>
          </div>

          <button
            onClick={onRefresh}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-xs font-medium text-slate-100 flex items-center gap-1.5 transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>
    </header>
  );
}
