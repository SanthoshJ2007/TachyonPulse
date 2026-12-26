import React, { useState } from 'react';
import { Terminal } from 'lucide-react';
import { ThreadSample } from '../../types/profiler';

interface ThreadInspectorProps {
  threads: ThreadSample[];
}

export function ThreadInspector({ threads }: ThreadInspectorProps) {
  const [selectedThread, setSelectedThread] = useState<ThreadSample | null>(
    threads[0] ?? null
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <section className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800">
          <h2 className="font-semibold text-sm">OS Thread Monitor</h2>
        </div>
        <div className="divide-y divide-slate-800">
          {threads.map((thread) => (
            <button
              key={thread.threadId}
              onClick={() => setSelectedThread(thread)}
              className={`w-full text-left px-5 py-3.5 flex items-center justify-between hover:bg-slate-800/50 transition cursor-pointer ${
                selectedThread?.threadId === thread.threadId
                  ? 'bg-indigo-950/30 border-l-2 border-indigo-500'
                  : ''
              }`}
            >
              <div>
                <p className="font-medium text-sm text-slate-200">
                  {thread.threadName}{' '}
                  <span className="text-xs text-slate-500">
                    (TID {thread.threadId})
                  </span>
                </p>
                <p className="text-xs font-mono text-slate-400 mt-0.5">
                  Frame: {thread.currentFrame}
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                  {thread.state}
                </span>
                <p className="text-xs text-slate-400 mt-1">
                  CPU: {thread.cpuPercent}%
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col">
        <div className="flex items-center gap-2 mb-3">
          <Terminal className="w-4 h-4 text-indigo-400" />
          <h3 className="font-semibold text-sm">Captured Stack Trace</h3>
        </div>
        {selectedThread ? (
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 font-mono text-xs text-slate-300 space-y-2 flex-1">
            <p className="text-indigo-400 font-semibold">
              # {selectedThread.threadName}
            </p>
            {selectedThread.stackTrace.map((frame, idx) => (
              <div key={idx} className="pl-2 border-l border-slate-800">
                {frame}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Select a thread to inspect frames.
          </p>
        )}
      </section>
    </div>
  );
}
