import React from 'react';
import { Flame, RefreshCw } from 'lucide-react';

interface NavbarProps {
  pid: number;
  serviceName: string;
  onRefresh: () => void;
}

export function Navbar({ pid, serviceName, onRefresh }: NavbarProps) {
  return (
    <header className="border-b border-slate-800 bg-slate-900/80 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-indigo-600/20 border border-indigo-500/40 rounded-lg">
          <Flame className="w-6 h-6 text-indigo-400" />
        </div>
        <div>
          <h1 className="text-lg font-bold tracking-tight">TachyonPulse</h1>
          <p className="text-xs text-slate-400">
            Zero-Overhead Production Async &amp; Thread Profiler
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span className="px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          PID {pid} ({serviceName})
        </span>
        <button
          onClick={onRefresh}
          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-medium flex items-center gap-1.5 border border-slate-700 transition cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Snapshot
        </button>
      </div>
    </header>
  );
}
