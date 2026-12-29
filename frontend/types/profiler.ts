// frontend/src/types/profiler.ts

export interface FlameNode {
  name: string;
  value: number; // Sample count or CPU time in ms
  children?: FlameNode[];
}

export interface EventLoopBlocker {
  id: string;
  coroutineName: string;
  blockingFunction: string;
  fileLocation: string;
  durationMs: number;
  timestamp: string;
  severity: 'warning' | 'critical';
}

export type ThreadState = 'RUNNING' | 'GIL_WAIT' | 'IO_BLOCKED' | 'SLEEPING';

export interface ThreadSample {
  threadId: number;
  threadName: string;
  state: ThreadState;
  cpuPercent: number;
  currentFrame: string;
  stackTrace: string[];
}

export interface ProfilingSession {
  pid: number;
  serviceName: string;
  pythonVersion: string;
  samplingOverheadPercent: number;
  activeThreads: number;
  activeAsyncTasks: number;
  eventLoopLagP99Ms: number;
  flamegraphRoot: FlameNode;
  blockers: EventLoopBlocker[];
  threads: ThreadSample[];
}