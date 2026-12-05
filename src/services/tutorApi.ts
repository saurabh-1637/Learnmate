export type TutorResponseType =
  | 'welcome'
  | 'hint'
  | 'clarification'
  | 'summary'
  | 'redirect'
  | 'solution';

export type UnderstandingLabel =
  | 'Demonstrated Understanding'
  | 'Developing'
  | 'Getting Started'
  | null;

export interface TutorApiResponse {
  runId: string;
  type: TutorResponseType;
  message: string;
  turn: number;
  hintsUsed: number;
  isComplete: boolean;
  understanding: UnderstandingLabel;
  nextStep: string | null;
}

export interface AuthApiUser {
  uid: string;
  email: string;
  displayName: string;
  provider: string;
  emailVerified: boolean;
}

export interface AuthApiResponse {
  token: string;
  user: AuthApiUser;
}

const API_BASE = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/$/, '');
const REQUEST_TIMEOUT_MS = 35000;

let authTokenProvider: (() => Promise<string | null>) | null = null;

export function setAuthTokenProvider(provider: (() => Promise<string | null>) | null) {
  authTokenProvider = provider;
}

export class TutorRequestError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'TutorRequestError';
    this.status = status;
  }
}

async function requestJson<T>(
  path: string,
  options?: RequestInit & { skipAuth?: boolean }
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) || {}),
  };

  if (!options?.skipAuth && authTokenProvider) {
    const token = await authTokenProvider();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    : null;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: options?.signal ?? controller?.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new TutorRequestError(
        'The request timed out. Please check your connection and try again.',
        504
      );
    }
    throw new TutorRequestError(
      'Unable to reach the AI tutor server. Ensure the backend service is running.',
      503
    );
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const serverMessage =
      data &&
      typeof data === 'object' &&
      'error' in data &&
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed with status ${response.status}.`;
    throw new TutorRequestError(serverMessage, response.status);
  }

  return data as T;
}

export function loginWithPassword(
  email: string,
  password: string
): Promise<AuthApiResponse> {
  return requestJson<AuthApiResponse>('/api/auth/login', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ email, password }),
  });
}

export function signupWithPassword(
  fullName: string,
  email: string,
  password: string
): Promise<AuthApiResponse> {
  return requestJson<AuthApiResponse>('/api/auth/signup', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ fullName, email, password }),
  });
}

export async function logoutSession(): Promise<void> {
  try {
    await requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  } catch {
    // Best-effort server token revocation; client clears local session regardless
  }
}

export function startTutorRun(): Promise<TutorApiResponse> {
  return requestJson<TutorApiResponse>('/api/tutor/start', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function sendTutorMessage(
  runId: string,
  message: string
): Promise<TutorApiResponse> {
  return requestJson<TutorApiResponse>('/api/tutor/message', {
    method: 'POST',
    body: JSON.stringify({ runId, message }),
  });
}

export function requestTutorSolution(runId: string): Promise<TutorApiResponse> {
  return requestJson<TutorApiResponse>('/api/tutor/solution', {
    method: 'POST',
    body: JSON.stringify({ runId }),
  });
}

export function resetTutorRun(runId?: string | null): Promise<TutorApiResponse> {
  return requestJson<TutorApiResponse>('/api/tutor/reset', {
    method: 'POST',
    body: JSON.stringify({ runId: runId || undefined }),
  });
}
