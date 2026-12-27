import { mockSessionData } from '../data/mockProfileData';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

export interface ApiResponse<T> {
  data: T;
  source: 'live' | 'mock';
  fetchedAt: string;
  error?: string;
}

export async function fetchProfilerSession(): Promise<ApiResponse<typeof mockSessionData>> {
  const fetchedAt = new Date().toISOString();

  try {
    const response = await fetch(${API_BASE_URL}/session, {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(API returned status );
    }

    const data = await response.json();
    return { data, source: 'live', fetchedAt };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error';
    return {
      data: mockSessionData,
      source: 'mock',
      fetchedAt,
      error: Using mock fallback (),
    };
  }
}
