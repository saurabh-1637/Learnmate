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

const API_BASE = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/$/, '');

export class TutorRequestError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'TutorRequestError';
    this.status = status;
  }
}

async function requestJson<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      },
      ...options,
    });
  } catch {
    throw new TutorRequestError(
      'Unable to reach the AI tutor server. Ensure the backend service is running.',
      503
    );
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
        : `Tutor request failed with status ${response.status}.`;
    throw new TutorRequestError(serverMessage, response.status);
  }

  return data as T;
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
