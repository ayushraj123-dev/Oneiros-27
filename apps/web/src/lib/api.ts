import type { AudienceType } from '@oneiros/shared';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1';

export class ApiError extends Error {
  readonly status: number;
  readonly path: string;

  constructor(status: number, path: string, message?: string) {
    super(message ?? `API request failed (${status}): ${path}`);
    this.name = 'ApiError';
    this.status = status;
    this.path = path;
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
    throw new ApiError(res.status, path);
  }

  return (await res.json()) as T;
}

export function eventsEndpoint(audience: AudienceType): string {
  return `/events?audience=${encodeURIComponent(audience)}`;
}
