import React, { useMemo, useState } from 'react';
import { Cpu, Search } from 'lucide-react';
import { ThreadInfo } from '../types/profiler';

interface ThreadInspectorProps {
  threads: ThreadInfo[];
}

type ThreadStateFilter = 'ALL' | 'RUNNING' | 'IO_BLOCKED' | 'SLEEPING';

export function ThreadInspector({ threads }: ThreadInspectorProps) {
  const [stateFilter, setStateFilter] = useState<ThreadStateFilter>('ALL');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    threads[0]?.id ?? null
  );

  const filteredThreads = useMemo(() => {
    return threads.filter((thread) => {
      const matchesState =
        stateFilter === 'ALL' || thread.state === stateFilter;
      const target = ${thread.name} .toLowerCase();
      const matchesQuery = target.includes(query.trim().toLowerCase());
      return matchesState && matchesQuery;
    });
  }, [threads, stateFilter, query]);

  const activeThread =
    filteredThreads.find((t) => t.id === selectedId) ?? filteredThreads[0] ?? null;

  const stateStyles: Record<string, string> = {
    RUNNING: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    IO_BLOCKED: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    SLEEPING: 'bg-slate-700/50 text-slate-300 border-slate-600',
  };

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-5 h-5 text-sky-400" />
          <h2 className="font-semibold text-sm">OS Thread Monitor &amp; Inspector</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search thread name or ID..."
              className="pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          {(['ALL', 'RUNNING', 'IO_BLOCKED', 'SLEEPING'] as ThreadStateFilter[]).map((st) => (
            <button
              key={st}
              onClick={() => setStateFilter(st)}
              className={px-2.5 py-1 rounded text-xs font-medium border transition cursor-pointer }
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2">
          {filteredThreads.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center bg-slate-950 rounded-lg border border-slate-800">
              No OS threads match the current filter.
            </p>
          ) : (
            filteredThreads.map((thread) => (
              <button
                key={thread.id}
                onClick={() => setSelectedId(thread.id)}
                className={w-full text-left p-3 rounded-lg border transition cursor-pointer flex items-center justify-between }
              >
                <div>
                  <p className="text-xs font-mono font-semibold text-slate-100">
                    {thread.name}
                  </p>
                  <p className="text-[11px] text-slate-400">ID: {thread.id}</p>
                </div>
                <span
                  className={px-2 py-0.5 rounded-full text-[11px] font-medium border }
                >
                  {thread.state}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-2">
          <h3 className="text-xs font-semibold text-slate-300">
            {activeThread ? Stack Trace:  : 'Select a thread'}
          </h3>
          {activeThread ? (
            <pre className="text-[11px] font-mono text-slate-300 whitespace-pre-wrap overflow-x-auto leading-relaxed">
              {activeThread.stackTrace.join('\n')}
            </pre>
          ) : (
            <p className="text-xs text-slate-500">No stack frames to display.</p>
          )}
        </div>
      </div>
    </section>
  );
}
