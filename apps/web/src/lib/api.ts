import type { AudienceType } from '@oneiros/shared';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1';

export class ApiError extends Error {
  readonly status: number;
  readonly path: string;
  readonly detail?: string;

  constructor(status: number, path: string, detail?: string) {
    super(detail ?? `API request failed (${status}): ${path}`);
    this.name = 'ApiError';
    this.status = status;
    this.path = path;
    this.detail = detail;
  }
}

async function extractErrorDetail(res: Response): Promise<string | undefined> {
  try {
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) return undefined;
    const body = (await res.json()) as { message?: unknown };
    if (typeof body.message === 'string' && body.message.trim().length > 0) {
      return body.message.trim();
    }
    if (Array.isArray(body.message) && typeof body.message[0] === 'string') {
      return body.message[0];
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export async function apiFetch<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });

  if (!res.ok) {
    const detail = await extractErrorDetail(res);
    throw new ApiError(res.status, path, detail);
  }

  return (await res.json()) as T;
}

export function eventsEndpoint(audience: AudienceType): string {
  return `/events?audience=${encodeURIComponent(audience)}`;
}
