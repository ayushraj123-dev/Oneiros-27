import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NotFoundException } from '@nestjs/common';
import { EventDetailSchema, EventQuerySchema } from '@oneiros/shared';
import { and } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { DbService } from '../infra/db.service';
import type { RedisService } from '../infra/redis.service';
import {
  buildEventDetailCacheKey,
  buildEventFilterConditions,
  buildEventsListCacheKey,
  EVENTS_CACHE_TTL_SECONDS,
  EventsService,
} from './events.service';

interface MockEventRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  tier: 'major' | 'minor';
  category: 'technical' | 'cultural' | 'other';
  registrationType: 'free_solo' | 'paid_solo' | 'flat_fee_team' | 'per_user_team';
  feeInHousePaise: number;
  feeOuthousePaise: number;
  minTeamSize: number;
  maxTeamSize: number;
  capacity: number | null;
  registeredCount: number;
  prizePool: string | null;
  venueName: string | null;
  mapPinId: string | null;
  rulebookUrl: string | null;
  bannerUrl: string | null;
  externalTicketUrl: string | null;
  coordinators: Array<{ name: string; phone?: string; email?: string }>;
  startsAt: Date | null;
  endsAt: Date | null;
  isPublished: boolean;
}

const SAMPLE_ROWS: MockEventRow[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    slug: 'dune-hackathon',
    title: 'Dune Hackathon',
    description: '24-hour flagship product & engineering sprint.',
    tier: 'major',
    category: 'technical',
    registrationType: 'flat_fee_team',
    feeInHousePaise: 0, // free for in-house, paid for outhouse!
    feeOuthousePaise: 50000,
    minTeamSize: 2,
    maxTeamSize: 4,
    capacity: 100,
    registeredCount: 12,
    prizePool: 'INR 1,00,000',
    venueName: 'Old Mess Lawn',
    mapPinId: null,
    rulebookUrl: null,
    bannerUrl: null,
    externalTicketUrl: null,
    coordinators: [{ name: 'Aarav Sharma', email: 'techsoc@oneiros27.in' }],
    startsAt: new Date('2027-02-14T09:00:00.000Z'),
    endsAt: new Date('2027-02-15T09:00:00.000Z'),
    isPublished: true,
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
    isPublished: true,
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
    isPublished: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    slug: 'secret-draft',
    title: 'Unpublished Draft Event',
    description: 'Should never be visible publicly.',
    tier: 'minor',
    category: 'technical',
    registrationType: 'paid_solo',
    feeInHousePaise: 10000,
    feeOuthousePaise: 20000,
    minTeamSize: 1,
    maxTeamSize: 1,
    capacity: null,
    registeredCount: 0,
    prizePool: null,
    venueName: null,
    mapPinId: null,
    rulebookUrl: null,
    bannerUrl: null,
    externalTicketUrl: null,
    coordinators: [],
    startsAt: null,
    endsAt: null,
    isPublished: false,
  },
];

function createFakeRedis(options?: { fail?: boolean }) {
  const store = new Map<string, string>();
  const ttls = new Map<string, number>();

  const client = {
    status: 'ready',
    async connect() {
      if (options?.fail) throw new Error('Redis connection refused');
    },
    async get(key: string) {
      if (options?.fail) throw new Error('Redis GET failed');
      return store.get(key) ?? null;
    },
    async set(key: string, value: string, _ex: string, ttl: number) {
      if (options?.fail) throw new Error('Redis SET failed');
      store.set(key, value);
      ttls.set(key, ttl);
      return 'OK';
    },
  };

  return {
    service: { client } as unknown as RedisService,
    store,
    ttls,
  };
}

function createFakeDb(rows: MockEventRow[]) {
  let queryCount = 0;

  const db = {
    select() {
      queryCount += 1;
      return {
        from() {
          return {
            where() {
              const sorted = rows.filter((r) => r.isPublished);
              return {
                orderBy: async () => sorted,
                limit: async () => sorted.slice(0, 1),
              };
            },
          };
        },
      };
    },
  };

  return {
    service: { db } as unknown as DbService,
    getQueryCount: () => queryCount,
  };
}

const pgDialect = new PgDialect();

function compileWhere(query: Parameters<typeof buildEventFilterConditions>[0]) {
  const conditions = buildEventFilterConditions(query);
  return pgDialect.sqlToQuery(and(...conditions)!);
}

describe('EventsService — SQL filter conditions', () => {
  it('always filters for published events only', () => {
    const compiled = compileWhere({});
    assert.match(compiled.sql, /"is_published"\s*=\s*\$1/);
    assert.deepEqual(compiled.params, [true]);
  });

  it('applies tier and category filters', () => {
    const compiled = compileWhere({ tier: 'major', category: 'cultural' });
    assert.match(compiled.sql, /"tier"\s*=\s*\$/);
    assert.match(compiled.sql, /"category"\s*=\s*\$/);
    assert.deepEqual(compiled.params, [true, 'major', 'cultural']);
  });

  it('applies solo and team mode filters using exact registration types', () => {
    const solo = compileWhere({ mode: 'solo' });
    assert.deepEqual(solo.params, [true, 'free_solo', 'paid_solo']);

    const team = compileWhere({ mode: 'team' });
    assert.deepEqual(team.params, [true, 'flat_fee_team', 'per_user_team']);
  });

  it('applies audience-aware free/paid pricing filters (free_solo always free)', () => {
    const freeInHouse = compileWhere({ pricing: 'free', audience: 'in_house' });
    assert.match(freeInHouse.sql, /"fee_in_house_paise"\s*<=\s*\$/);
    assert.match(freeInHouse.sql, /"registration_type"\s*=\s*\$/);
    assert.deepEqual(freeInHouse.params, [true, 'free_solo', 0]);

    const paidOuthouse = compileWhere({
      pricing: 'paid',
      audience: 'outhouse',
    });
    assert.match(paidOuthouse.sql, /"fee_outhouse_paise"\s*>\s*\$/);
    assert.match(paidOuthouse.sql, /"registration_type"\s*<>\s*\$/);
    assert.deepEqual(paidOuthouse.params, [true, 'free_solo', 0]);
  });

  it('combines tier, category, mode, pricing, and audience filters together', () => {
    const combined = compileWhere({
      tier: 'major',
      category: 'technical',
      mode: 'team',
      pricing: 'paid',
      audience: 'outhouse',
    });

    assert.match(combined.sql, /"is_published"/);
    assert.match(combined.sql, /"tier"/);
    assert.match(combined.sql, /"category"/);
    assert.match(combined.sql, /"registration_type"\s+in/i);
    assert.match(combined.sql, /"fee_outhouse_paise"\s*>\s*\$/);
  });
});

describe('EventsService — query validation', () => {
  it('accepts valid combined query parameters', () => {
    const result = EventQuerySchema.safeParse({
      tier: 'major',
      category: 'technical',
      pricing: 'paid',
      mode: 'team',
      audience: 'outhouse',
    });
    assert.equal(result.success, true);
  });

  it('rejects invalid query parameter enum values', () => {
    assert.equal(EventQuerySchema.safeParse({ tier: 'ultra' }).success, false);
    assert.equal(
      EventQuerySchema.safeParse({ category: 'sports' }).success,
      false,
    );
    assert.equal(
      EventQuerySchema.safeParse({ pricing: 'discounted' }).success,
      false,
    );
    assert.equal(EventQuerySchema.safeParse({ mode: 'duo' }).success, false);
    assert.equal(
      EventQuerySchema.safeParse({ audience: 'guest' }).success,
      false,
    );
  });
});

describe('EventsService — list, detail, 404 & Redis cache-aside', () => {
  it('returns only published events and caches by normalized filter key', async () => {
    const db = createFakeDb(SAMPLE_ROWS);
    const redis = createFakeRedis();
    const service = new EventsService(db.service, redis.service);

    const first = await service.list({ category: 'technical' });
    assert.equal(first.items.length, 3);
    assert.ok(first.items.every((item) => item.slug !== 'secret-draft'));
    assert.equal(first.items[0]?.startsAt, '2027-02-14T09:00:00.000Z');
    assert.equal(db.getQueryCount(), 1);

    const cacheKey = buildEventsListCacheKey({ category: 'technical' });
    assert.equal(redis.ttls.get(cacheKey), EVENTS_CACHE_TTL_SECONDS);

    // Cache hit avoids second DB query
    const second = await service.list({ category: 'technical' });
    assert.deepEqual(second, first);
    assert.equal(db.getQueryCount(), 1);

    // Different filter generates distinct cache key
    const otherKey = buildEventsListCacheKey({
      category: 'technical',
      audience: 'outhouse',
    });
    assert.notEqual(otherKey, cacheKey);
  });

  it('returns complete event detail payload conforming to EventDetailSchema', async () => {
    const db = createFakeDb([SAMPLE_ROWS[0]!]);
    const redis = createFakeRedis();
    const service = new EventsService(db.service, redis.service);

    const detail = await service.getBySlug('Dune-Hackathon');
    const parsed = EventDetailSchema.safeParse(detail);
    assert.equal(parsed.success, true);

    assert.equal(detail.slug, 'dune-hackathon');
    assert.equal(detail.startsAt, '2027-02-14T09:00:00.000Z');
    assert.equal(detail.endsAt, '2027-02-15T09:00:00.000Z');
    assert.equal(detail.capacity, 100);
    assert.equal(detail.registeredCount, 12);
    assert.equal(detail.externalTicketUrl, null);
    assert.equal(detail.coordinators.length, 1);

    const detailKey = buildEventDetailCacheKey('Dune-Hackathon');
    assert.equal(detailKey, 'events:detail:v1:dune-hackathon');
    assert.equal(redis.ttls.get(detailKey), EVENTS_CACHE_TTL_SECONDS);
  });

  it('throws NotFoundException (404) for nonexistent or unpublished slugs', async () => {
    const db = createFakeDb([]);
    const redis = createFakeRedis();
    const service = new EventsService(db.service, redis.service);

    await assert.rejects(
      () => service.getBySlug('does-not-exist'),
      NotFoundException,
    );
  });

  it('gracefully falls back to PostgreSQL when Redis fails', async () => {
    const db = createFakeDb(SAMPLE_ROWS);
    const redis = createFakeRedis({ fail: true });
    const service = new EventsService(db.service, redis.service);

    const listResult = await service.list({});
    assert.equal(listResult.items.length, 3);
    assert.equal(db.getQueryCount(), 1);

    const detailResult = await service.getBySlug('dune-hackathon');
    assert.equal(detailResult.slug, 'dune-hackathon');
    assert.equal(db.getQueryCount(), 2);
  });
});
