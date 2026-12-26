import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { EventLoopBlocker } from '../../types/profiler';

interface BlockerTableProps {
  blockers: EventLoopBlocker[];
}

export function BlockerTable({ blockers }: BlockerTableProps) {
  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-rose-400" />
          <h2 className="font-semibold text-sm">
            Detected Event-Loop Blockers (&gt; 20ms)
          </h2>
        </div>
        <span className="text-xs text-slate-400">
          {blockers.length} blocking coroutines captured
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase">
            <tr>
              <th className="px-5 py-3">Coroutine</th>
              <th className="px-5 py-3">Blocking Call</th>
              <th className="px-5 py-3">Source Location</th>
              <th className="px-5 py-3">Block Duration</th>
              <th className="px-5 py-3">Severity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {blockers.map((blocker) => (
              <tr key={blocker.id} className="hover:bg-slate-800/40">
                <td className="px-5 py-3 font-mono text-indigo-300">
                  {blocker.coroutineName}
                </td>
                <td className="px-5 py-3 font-mono text-slate-200">
                  {blocker.blockingFunction}
                </td>
                <td className="px-5 py-3 text-slate-400 text-xs font-mono">
                  {blocker.fileLocation}
                </td>
                <td className="px-5 py-3 font-semibold text-rose-400">
                  {blocker.durationMs.toFixed(1)} ms
                </td>
                <td className="px-5 py-3">
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-medium ${
                      blocker.severity === 'critical'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {blocker.severity.toUpperCase()}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
