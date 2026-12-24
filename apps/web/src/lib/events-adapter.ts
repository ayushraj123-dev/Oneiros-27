import type {
  EventCoordinator,
  EventDetail,
  EventListResponse,
  EventQuery,
  EventSummary,
} from '@oneiros/shared';
import { ApiError, apiFetch } from './api';

export type { EventCoordinator, EventDetail, EventSummary };

export interface EventFilters extends EventQuery {
  search?: string;
}

export const EVENTS_DATA_SOURCE = 'api' as const;

export function buildEventsQueryPath(filters: EventQuery = {}): string {
  const params = new URLSearchParams();

  if (filters.tier) params.set('tier', filters.tier);
  if (filters.category) params.set('category', filters.category);
  if (filters.pricing) params.set('pricing', filters.pricing);
  if (filters.mode) params.set('mode', filters.mode);
  if (filters.audience) params.set('audience', filters.audience);

  const query = params.toString();
  return query ? `/events?${query}` : '/events';
}

export function isEventFree(
  event: Pick<EventSummary, 'registrationType'>,
): boolean {
  return event.registrationType === 'free_solo';
}

export function isEventTeam(
  event: Pick<EventSummary, 'registrationType'>,
): boolean {
  return (
    event.registrationType === 'flat_fee_team' ||
    event.registrationType === 'per_user_team'
  );
}

/**
 * Applies category, tier, pricing, mode, and search filters to a list of events.
 * Pure helper used for instant client-side search & filtering once loaded.
 */
export function filterEvents(
  events: readonly EventSummary[],
  filters: EventFilters = {},
): EventSummary[] {
  const query = filters.search?.trim().toLowerCase() ?? '';

  return events.filter((event) => {
    if (filters.tier && event.tier !== filters.tier) return false;
    if (filters.category && event.category !== filters.category) return false;

    if (filters.pricing === 'free' && !isEventFree(event)) return false;
    if (filters.pricing === 'paid' && isEventFree(event)) return false;

    if (filters.mode === 'solo' && isEventTeam(event)) return false;
    if (filters.mode === 'team' && !isEventTeam(event)) return false;

    if (query.length > 0) {
      const haystack = [
        event.title,
        event.description ?? '',
        event.venueName ?? '',
        event.category,
        event.tier,
      ]
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

export async function getEvents(
  filters: EventQuery = {},
  signal?: AbortSignal,
): Promise<EventSummary[]> {
  const path = buildEventsQueryPath(filters);
  const response = await apiFetch<EventListResponse>(path, { signal });
  return response.items;
}

export async function getEventBySlug(
  slug: string,
  signal?: AbortSignal,
): Promise<EventDetail | null> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;

  try {
    return await apiFetch<EventDetail>(
      `/events/${encodeURIComponent(normalized)}`,
      { signal },
    );
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return null;
    }
    throw err;
  }
}
