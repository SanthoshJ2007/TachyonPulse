import { Activity, RefreshCw } from 'lucide-react';

export type ApiConnectionState = 'checking' | 'connected' | 'unavailable';

interface NavbarProps {
  apiState: ApiConnectionState;
  onRefresh: () => void;
  refreshing: boolean;
}

const connectionStyles: Record<ApiConnectionState, string> = {
  checking: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  connected: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  unavailable: 'bg-rose-500/10 text-rose-300 border-rose-500/30',
};

const connectionLabels: Record<ApiConnectionState, string> = {
  checking: 'Checking API',
  connected: 'API connected',
  unavailable: 'API unavailable',
};

export function Navbar({ apiState, onRefresh, refreshing }: NavbarProps) {
  return (
    <header className="border-b border-slate-800 bg-slate-900/80 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-indigo-600/20 border border-indigo-500/40 rounded-lg">
          <Activity className="w-6 h-6 text-indigo-400" />
        </div>
        <div>
          <h1 className="text-lg font-bold tracking-tight">TachyonPulse</h1>
          <p className="text-xs text-slate-400">
            Python Async and Thread Profiling Dashboard
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span
          role="status"
          aria-live="polite"
          className={`px-3 py-1 rounded-full text-xs font-medium border flex items-center gap-2 ${connectionStyles[apiState]}`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              apiState === 'connected'
                ? 'bg-emerald-400'
                : apiState === 'checking'
                  ? 'bg-amber-300 animate-pulse'
                  : 'bg-rose-400'
            }`}
          />
          {connectionLabels[apiState]}
        </span>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg text-xs font-medium flex items-center gap-1.5 border border-slate-700 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh sessions
        </button>
      </div>
    </header>
  );
}
