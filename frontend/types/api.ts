export type ProfilingStatus =
  | 'created'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface ProfilingSession {
  id: string;
  name: string;
  status: ProfilingStatus;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  finished_at: string | null;
  error_message: string | null;
  target_script: string | null;
  duration_seconds: number | null;
  sampling_rate_hz: number | null;
  profiler_pid: number | null;
  profiler_exit_code: number | null;
  sample_count: number;
  stack_count: number;
}

export interface CreateProfilingSessionRequest {
  name: string;
}

export interface RunProfilingSessionRequest {
  target_script: string;
  duration_seconds: number;
  sampling_rate_hz: number;
}

export interface StackSample {
  stack_key: string;
  frames: string[];
  sample_count: number;
  estimated_time_seconds: number;
}

export interface ProfilingResults {
  session_id: string;
  sampling_rate_hz: number;
  total_samples: number;
  total_estimated_time_seconds: number;
  stacks: StackSample[];
}

export interface HealthResponse {
  status: string;
  service?: string;
}
