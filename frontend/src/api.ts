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

function getApiErrorMessage(payload: unknown, status: number): string {
  if (typeof payload === 'object' && payload !== null && 'detail' in payload) {
    const detail = (payload as { detail: unknown }).detail;

    if (typeof detail === 'string' && detail.trim()) {
      return detail;
    }

    if (Array.isArray(detail)) {
      const messages = detail
        .map((item: unknown): string | null => {
          if (typeof item !== 'object' || item === null) {
            return null;
          }

          const validationError = item as Record<string, unknown>;
          if (typeof validationError.msg !== 'string') {
            return null;
          }

          const location = Array.isArray(validationError.loc)
            ? validationError.loc
                .filter(
                  (part): part is string | number =>
                    typeof part === 'string' || typeof part === 'number',
                )
                .filter((part) => part !== 'body')
                .join('.')
            : '';

          return location
            ? `${location}: ${validationError.msg}`
            : validationError.msg;
        })
        .filter((message): message is string => message !== null);

      if (messages.length > 0) {
        const visibleMessages = messages.slice(0, 3).join('; ');
        return messages.length > 3
          ? `${visibleMessages}; and ${messages.length - 3} more validation errors`
          : visibleMessages;
      }
    }
  }

  return `API request failed with status ${status}`;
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
    throw new ApiError(getApiErrorMessage(payload, response.status), response.status);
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

  try {
    return (await response.json()) as HealthResponse;
  } catch {
    throw new ApiError(
      'The TachyonPulse API returned an invalid health response.',
      response.status,
    );
  }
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
