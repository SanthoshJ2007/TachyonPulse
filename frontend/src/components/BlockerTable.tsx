import React, { useMemo, useState } from 'react';
import { AlertTriangle, Download, Search } from 'lucide-react';
import { EventLoopBlocker } from '../types/profiler';
import { exportBlockersToCsv } from '../utils/exportReport';

interface BlockerTableProps {
  blockers: EventLoopBlocker[];
}

type SeverityFilter = 'ALL' | 'WARNING' | 'CRITICAL';

export function BlockerTable({ blockers }: BlockerTableProps) {
  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState<SeverityFilter>('ALL');

  const filteredBlockers = useMemo(() => {
    return blockers.filter((item) => {
      const matchesSeverity =
        severity === 'ALL' || item.severity === severity;
      const searchTarget = `${item.coroutineName} ${item.file} ${item.reason}`.toLowerCase();
      const matchesQuery = searchTarget.includes(query.trim().toLowerCase());
      return matchesSeverity && matchesQuery;
    });
  }, [blockers, query, severity]);

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-rose-400" />
          <h2 className="font-semibold text-sm">
            Event-Loop Blockers (&gt;20ms stalls)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter coroutine or file..."
              className="pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          {(['ALL', 'WARNING', 'CRITICAL'] as SeverityFilter[]).map((level) => (
            <button
              key={level}
              onClick={() => setSeverity(level)}
              className={`px-2.5 py-1 rounded text-xs font-medium border transition cursor-pointer ${
                severity === level
                  ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {level}
            </button>
          ))}

          <button
            onClick={() => exportBlockersToCsv(filteredBlockers)}
            disabled={filteredBlockers.length === 0}
            className="px-2.5 py-1 rounded text-xs font-medium border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2 px-3">Coroutine</th>
              <th className="py-2 px-3">Location</th>
              <th className="py-2 px-3">Stall (ms)</th>
              <th className="py-2 px-3">Severity</th>
              <th className="py-2 px-3">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {filteredBlockers.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-slate-500">
                  No event-loop blockers match the current filter.
                </td>
              </tr>
            ) : (
              filteredBlockers.map((blocker) => (
                <tr key={blocker.id} className="hover:bg-slate-800/40">
                  <td className="py-2.5 px-3 font-mono text-amber-200">
                    {blocker.coroutineName}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-400">
                    {blocker.file}:{blocker.line}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-rose-300">
                    {blocker.durationMs.toFixed(1)} ms
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                        blocker.severity === 'CRITICAL'
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      }`}
                    >
                      {blocker.severity}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">{blocker.reason}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}