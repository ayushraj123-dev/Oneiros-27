import type { EventQuery, EventSummary } from '@oneiros/shared';

/**
 * Matches the `coordinators` JSONB column in `packages/db/src/schema.ts`.
 */
export interface EventCoordinator {
  name: string;
  phone?: string;
  email?: string;
}

/**
 * Full event record extending the shared `EventSummary` contract with the
 * remaining columns present on the `events` table in `packages/db/src/schema.ts`.
 */
export interface EventDetail extends EventSummary {
  description: string | null;
  capacity: number | null;
  registeredCount: number;
  externalTicketUrl: string | null;
  coordinators: EventCoordinator[];
  endsAt: string | null;
}

export interface EventFilters extends EventQuery {
  search?: string;
}

/**
 * Explicit marker for the current UI-first data source.
 *
 * Replace the body of `getEvents` and `getEventBySlug` with calls to
 * `apiFetch(eventsEndpoint(audience))` once `apps/api` serves published
 * events from Postgres.
 */
export const EVENTS_DATA_SOURCE = 'fixture' as const;

/**
 * Deterministic temporary fixtures mirroring the exact seeded events in
 * `packages/db/src/seed.ts`. Missing optional fields (schedule, rulebook,
 * banner, coordinators) are intentionally left null/empty rather than invented.
 */
const SEEDED_EVENT_FIXTURES: readonly EventDetail[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    slug: 'dune-hackathon',
    title: 'Dune Hackathon',
    description: '24-hour flagship product & engineering sprint.',
    tier: 'major',
    category: 'technical',
    registrationType: 'flat_fee_team',
    feeInHousePaise: 20000,
    feeOuthousePaise: 50000,
    minTeamSize: 2,
    maxTeamSize: 4,
    capacity: null,
    registeredCount: 0,
    prizePool: 'INR 1,00,000',
    venueName: 'Old Mess Lawn',
    mapPinId: null,
    rulebookUrl: null,
    bannerUrl: null,
    externalTicketUrl: null,
    coordinators: [],
    startsAt: null,
    endsAt: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    slug: 'desert-symphony',
    title: 'Desert Symphony',
    description: 'Battle of the bands under the Jaipur sky.',
    tier: 'major',
    category: 'cultural',
    registrationType: 'per_user_team',
    feeInHousePaise: 15000,
    feeOuthousePaise: 30000,
    minTeamSize: 3,
    maxTeamSize: 8,
    capacity: null,
    registeredCount: 0,
    prizePool: 'INR 75,000',
    venueName: 'Main Stage — Desert Arena',
    mapPinId: null,
    rulebookUrl: null,
    bannerUrl: null,
    externalTicketUrl: null,
    coordinators: [],
    startsAt: null,
    endsAt: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    slug: 'mirage-debate',
    title: 'Mirage Parliamentary Debate',
    description: 'Solo exhibition debate open to all attendees.',
    tier: 'minor',
    category: 'other',
    registrationType: 'free_solo',
    feeInHousePaise: 0,
    feeOuthousePaise: 0,
    minTeamSize: 1,
    maxTeamSize: 1,
    capacity: null,
    registeredCount: 0,
    prizePool: 'INR 15,000',
    venueName: 'AB1 Auditorium',
    mapPinId: null,
    rulebookUrl: null,
    bannerUrl: null,
    externalTicketUrl: null,
    coordinators: [],
    startsAt: null,
    endsAt: null,
  },
];

export function isEventFree(event: Pick<EventSummary, 'registrationType'>): boolean {
  return event.registrationType === 'free_solo';
}

export function isEventTeam(event: Pick<EventSummary, 'registrationType'>): boolean {
  return (
    event.registrationType === 'flat_fee_team' ||
    event.registrationType === 'per_user_team'
  );
}

/**
 * Applies category, tier, pricing, mode, and search filters to a list of events.
 * Pure helper shared between the temporary adapter and interactive client UI.
 */
export function filterEvents(
  events: readonly EventDetail[],
  filters: EventFilters = {},
): EventDetail[] {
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

export async function getEvents(filters?: EventFilters): Promise<EventDetail[]> {
  return filterEvents(SEEDED_EVENT_FIXTURES, filters);
}

export async function getEventBySlug(slug: string): Promise<EventDetail | null> {
  const normalized = slug.trim().toLowerCase();
  return SEEDED_EVENT_FIXTURES.find((event) => event.slug === normalized) ?? null;
}

export async function getAllEventSlugs(): Promise<string[]> {
  return SEEDED_EVENT_FIXTURES.map((event) => event.slug);
}
