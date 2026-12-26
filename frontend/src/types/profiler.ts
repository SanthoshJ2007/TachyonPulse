import type { FlameNode, EventLoopBlocker, ThreadSample } from '../types/profiler';

export interface ProfilingSession {
  id: string;
  pid: number | null;
  serviceName: string;
  pythonVersion: string | null;
  samplingOverheadPercent: number | null;
  activeThreads: number | null;
  activeAsyncTasks: number | null;
  eventLoopLagP99Ms: number | null;
  flamegraphRoot: FlameNode | null;
  blockers: EventLoopBlocker[];
  threads: ThreadSample[];
  status: 'created' | 'running' | 'completed' | 'failed' | 'cancelled';
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  errorMessage: string | null;
}

export interface ApiError {
  detail: string;
}
