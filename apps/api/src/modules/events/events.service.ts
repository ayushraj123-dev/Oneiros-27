import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { events } from '@oneiros/db';
import type {
  EventDetail,
  EventListResponse,
  EventQuery,
  EventSummary,
} from '@oneiros/shared';
import {
  and,
  asc,
  eq,
  gt,
  inArray,
  lte,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { DbService } from '../infra/db.service';
import { RedisService } from '../infra/redis.service';

export const EVENTS_CACHE_TTL_SECONDS = 60;
const LIST_CACHE_PREFIX = 'events:list:v1:';
const DETAIL_CACHE_PREFIX = 'events:detail:v1:';

interface EventSummaryRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  tier: EventSummary['tier'];
  category: EventSummary['category'];
  registrationType: EventSummary['registrationType'];
  feeInHousePaise: number;
  feeOuthousePaise: number;
  minTeamSize: number;
  maxTeamSize: number;
  prizePool: string | null;
  venueName: string | null;
  mapPinId: string | null;
  rulebookUrl: string | null;
  bannerUrl: string | null;
  startsAt: Date | null;
}

interface EventDetailRow extends EventSummaryRow {
  capacity: number | null;
  registeredCount: number;
  externalTicketUrl: string | null;
  coordinators: EventDetail['coordinators'] | null;
  endsAt: Date | null;
}

export function buildEventsListCacheKey(query: EventQuery): string {
  const tier = query.tier ?? 'all';
  const category = query.category ?? 'all';
  const pricing = query.pricing ?? 'all';
  const mode = query.mode ?? 'all';
  const audience = query.audience ?? 'all';
  return `${LIST_CACHE_PREFIX}tier=${tier}:category=${category}:pricing=${pricing}:mode=${mode}:audience=${audience}`;
}

export function buildEventDetailCacheKey(slug: string): string {
  return `${DETAIL_CACHE_PREFIX}${slug.trim().toLowerCase()}`;
}

export function buildEventFilterConditions(query: EventQuery): SQL[] {
  const conditions: SQL[] = [eq(events.isPublished, true)];

  if (query.tier) {
    conditions.push(eq(events.tier, query.tier));
  }

  if (query.category) {
    conditions.push(eq(events.category, query.category));
  }

  if (query.mode === 'solo') {
    conditions.push(inArray(events.registrationType, ['free_solo', 'paid_solo']));
  } else if (query.mode === 'team') {
    conditions.push(
      inArray(events.registrationType, ['flat_fee_team', 'per_user_team']),
    );
  }

  if (query.pricing) {
    const feeColumn =
      query.audience === 'outhouse'
        ? events.feeOuthousePaise
        : events.feeInHousePaise;

    if (query.pricing === 'free') {
      const freeCondition = or(
        eq(events.registrationType, 'free_solo'),
        lte(feeColumn, 0),
      );
      if (freeCondition) {
        conditions.push(freeCondition);
      }
    } else if (query.pricing === 'paid') {
      const paidCondition = and(
        ne(events.registrationType, 'free_solo'),
        gt(feeColumn, 0),
      );
      if (paidCondition) {
        conditions.push(paidCondition);
      }
    }
  }

  return conditions;
}

function serializeSummary(row: EventSummaryRow): EventSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    tier: row.tier,
    category: row.category,
    registrationType: row.registrationType,
    feeInHousePaise: row.feeInHousePaise,
    feeOuthousePaise: row.feeOuthousePaise,
    minTeamSize: row.minTeamSize,
    maxTeamSize: row.maxTeamSize,
    prizePool: row.prizePool,
    venueName: row.venueName,
    mapPinId: row.mapPinId,
    rulebookUrl: row.rulebookUrl,
    bannerUrl: row.bannerUrl,
    startsAt: row.startsAt ? row.startsAt.toISOString() : null,
  };
}

function serializeDetail(row: EventDetailRow): EventDetail {
  return {
    ...serializeSummary(row),
    capacity: row.capacity,
    registeredCount: row.registeredCount,
    externalTicketUrl: row.externalTicketUrl,
    coordinators: Array.isArray(row.coordinators) ? row.coordinators : [],
    endsAt: row.endsAt ? row.endsAt.toISOString() : null,
  };
}

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly dbService: DbService,
    private readonly redisService: RedisService,
  ) {}

  async list(query: EventQuery = {}): Promise<EventListResponse> {
    const cacheKey = buildEventsListCacheKey(query);
    const cached = await this.readCache<EventListResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    const conditions = buildEventFilterConditions(query);

    const rows = await this.dbService.db
      .select({
        id: events.id,
        slug: events.slug,
        title: events.title,
        description: events.description,
        tier: events.tier,
        category: events.category,
        registrationType: events.registrationType,
        feeInHousePaise: events.feeInHousePaise,
        feeOuthousePaise: events.feeOuthousePaise,
        minTeamSize: events.minTeamSize,
        maxTeamSize: events.maxTeamSize,
        prizePool: events.prizePool,
        venueName: events.venueName,
        mapPinId: events.mapPinId,
        rulebookUrl: events.rulebookUrl,
        bannerUrl: events.bannerUrl,
        startsAt: events.startsAt,
      })
      .from(events)
      .where(and(...conditions))
      .orderBy(
        asc(events.tier),
        sql`${events.startsAt} ASC NULLS LAST`,
        asc(events.title),
      );

    const response: EventListResponse = {
      items: rows.map(serializeSummary),
      filters: query,
    };

    await this.writeCache(cacheKey, response);
    return response;
  }

  async getBySlug(slug: string): Promise<EventDetail> {
    const normalizedSlug = slug.trim().toLowerCase();
    const cacheKey = buildEventDetailCacheKey(normalizedSlug);

    const cached = await this.readCache<EventDetail>(cacheKey);
    if (cached) {
      return cached;
    }

    const [row] = await this.dbService.db
      .select({
        id: events.id,
        slug: events.slug,
        title: events.title,
        description: events.description,
        tier: events.tier,
        category: events.category,
        registrationType: events.registrationType,
        feeInHousePaise: events.feeInHousePaise,
        feeOuthousePaise: events.feeOuthousePaise,
        minTeamSize: events.minTeamSize,
        maxTeamSize: events.maxTeamSize,
        capacity: events.capacity,
        registeredCount: events.registeredCount,
        prizePool: events.prizePool,
        venueName: events.venueName,
        mapPinId: events.mapPinId,
        rulebookUrl: events.rulebookUrl,
        bannerUrl: events.bannerUrl,
        externalTicketUrl: events.externalTicketUrl,
        coordinators: events.coordinators,
        startsAt: events.startsAt,
        endsAt: events.endsAt,
      })
      .from(events)
      .where(
        and(eq(events.slug, normalizedSlug), eq(events.isPublished, true)),
      )
      .limit(1);

    if (!row) {
      throw new NotFoundException(`Event "${normalizedSlug}" not found`);
    }

    const detail = serializeDetail(row);
    await this.writeCache(cacheKey, detail);
    return detail;
  }

  private async ensureRedisConnected(): Promise<boolean> {
    try {
      if (this.redisService.client.status === 'wait') {
        await this.redisService.client.connect();
      }
      return this.redisService.client.status === 'ready';
    } catch (err) {
      this.logger.warn(
        `Redis unavailable for events cache: ${(err as Error).message}`,
      );
      return false;
    }
  }

  private async readCache<T>(key: string): Promise<T | null> {
    try {
      const connected = await this.ensureRedisConnected();
      if (!connected) return null;

      const raw = await this.redisService.client.get(key);
      if (!raw) return null;

      return JSON.parse(raw) as T;
    } catch (err) {
      this.logger.warn(
        `Failed to read events cache (${key}): ${(err as Error).message}`,
      );
      return null;
    }
  }

  private async writeCache(key: string, value: unknown): Promise<void> {
    try {
      const connected = await this.ensureRedisConnected();
      if (!connected) return;

      await this.redisService.client.set(
        key,
        JSON.stringify(value),
        'EX',
        EVENTS_CACHE_TTL_SECONDS,
      );
    } catch (err) {
      this.logger.warn(
        `Failed to write events cache (${key}): ${(err as Error).message}`,
      );
    }
  }
}
