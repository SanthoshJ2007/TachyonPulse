import type {
  CreateProfilingSessionRequest,
  HealthResponse,
  ProfilingResults,
  ProfilingSession,
  RunProfilingSessionRequest,
} from '../types/api';

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api/v1';
const API_BASE_URL = configuredBaseUrl.replace(/\/$/, '');
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/v1$/, '');

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError(
      'Cannot reach the TachyonPulse API. Check that the backend is running.',
      0,
    );
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const detail =
      typeof payload === 'object' &&
      payload !== null &&
      'detail' in payload &&
      typeof payload.detail === 'string'
        ? payload.detail
        : `API request failed with status ${response.status}`;

    throw new ApiError(detail, response.status);
  }

  return payload as T;
}

export function checkApiHealth(): Promise<HealthResponse> {
  return requestHealth();
}

async function requestHealth(): Promise<HealthResponse> {
  let response: Response;

  try {
    response = await fetch(`${API_ROOT_URL}/health/live`, {
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new ApiError(
      'Cannot reach the TachyonPulse API. Check that the backend is running.',
      0,
    );
  }

  if (!response.ok) {
    throw new ApiError('The TachyonPulse API is not healthy.', response.status);
  }

  return (await response.json()) as HealthResponse;
}

export function listProfilingSessions(): Promise<ProfilingSession[]> {
  return request<ProfilingSession[]>('/sessions?limit=50&offset=0');
}

export function createProfilingSession(
  payload: CreateProfilingSessionRequest,
): Promise<ProfilingSession> {
  return request<ProfilingSession>('/sessions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function runProfilingSession(
  sessionId: string,
  payload: RunProfilingSessionRequest,
): Promise<ProfilingSession> {
  return request<ProfilingSession>(`/sessions/${encodeURIComponent(sessionId)}/run`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getProfilingResults(sessionId: string): Promise<ProfilingResults> {
  return request<ProfilingResults>(
    `/sessions/${encodeURIComponent(sessionId)}/results`,
  );
}
