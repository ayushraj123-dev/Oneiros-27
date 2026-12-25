import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BadRequestException,
  ConflictException,
  type ExecutionContext,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  events,
  registrationMembers,
  registrations,
  users,
} from '@oneiros/db';
import { RegistrationRecordSchema, type UserRole } from '@oneiros/shared';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { RolesGuard, type RequestUser } from '../../common/guards/roles.guard';
import type { DbService } from '../infra/db.service';
import { RegistrationsController } from './registrations.controller';
import {
  normalizeEmail,
  RegistrationsService,
  validateTeamRoster,
} from './registrations.service';

interface FakeUser {
  id: string;
  name: string;
  email: string;
  audienceType: 'in_house' | 'outhouse';
  emailVerifiedAt: Date | null;
}

interface FakeEvent {
  id: string;
  slug: string;
  title: string;
  tier: 'major' | 'minor';
  category: 'technical' | 'cultural' | 'other';
  registrationType: 'free_solo' | 'paid_solo' | 'flat_fee_team' | 'per_user_team';
  feeInHousePaise: number;
  feeOuthousePaise: number;
  minTeamSize: number;
  maxTeamSize: number;
  prizePool: string | null;
  venueName: string | null;
  bannerUrl: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
  isPublished: boolean;
}

interface FakeRegistration {
  id: string;
  eventId: string;
  leaderId: string;
  teamName: string | null;
  amountPaise: number;
  paymentId: string | null;
  isLocked: boolean;
  isConfirmed: boolean;
  createdAt: Date;
}

interface FakeMember {
  id: string;
  registrationId: string;
  userId: string | null;
  name: string;
  email: string;
  isLeader: boolean;
}

const pgDialect = new PgDialect();

function extractParams(node: unknown): unknown[] {
  if (!node || typeof node !== 'object') return [];
  return pgDialect.sqlToQuery(node as SQL).params;
}

function createFakeStore(options?: { failMemberInsert?: boolean }) {
  const userRows: FakeUser[] = [
    {
      id: '10000000-0000-4000-8000-000000000001',
      name: 'Aarav Leader',
      email: 'aarav@muj.manipal.edu',
      audienceType: 'in_house',
      emailVerifiedAt: new Date('2026-12-01T00:00:00.000Z'),
    },
    {
      id: '10000000-0000-4000-8000-000000000002',
      name: 'Meera Outhouse',
      email: 'meera@external.edu',
      audienceType: 'outhouse',
      emailVerifiedAt: new Date('2026-12-01T00:00:00.000Z'),
    },
    {
      id: '10000000-0000-4000-8000-000000000003',
      name: 'Verified Teammate',
      email: 'verified@muj.manipal.edu',
      audienceType: 'in_house',
      emailVerifiedAt: new Date('2026-12-01T00:00:00.000Z'),
    },
    {
      id: '10000000-0000-4000-8000-000000000004',
      name: 'Unrelated User',
      email: 'other@muj.manipal.edu',
      audienceType: 'in_house',
      emailVerifiedAt: new Date('2026-12-01T00:00:00.000Z'),
    },
  ];

  const eventRows: FakeEvent[] = [
    {
      id: '20000000-0000-4000-8000-000000000001',
      slug: 'mirage-debate',
      title: 'Mirage Debate',
      tier: 'minor',
      category: 'other',
      registrationType: 'free_solo',
      feeInHousePaise: 0,
      feeOuthousePaise: 0,
      minTeamSize: 1,
      maxTeamSize: 1,
      prizePool: 'INR 15,000',
      venueName: 'AB1 Auditorium',
      bannerUrl: null,
      startsAt: null,
      endsAt: null,
      isPublished: true,
    },
    {
      id: '20000000-0000-4000-8000-000000000002',
      slug: 'solo-sprint',
      title: 'Solo Sprint',
      tier: 'minor',
      category: 'technical',
      registrationType: 'paid_solo',
      feeInHousePaise: 10000,
      feeOuthousePaise: 25000,
      minTeamSize: 1,
      maxTeamSize: 1,
      prizePool: 'INR 25,000',
      venueName: 'Lab 2',
      bannerUrl: null,
      startsAt: null,
      endsAt: null,
      isPublished: true,
    },
    {
      id: '20000000-0000-4000-8000-000000000003',
      slug: 'dune-hackathon',
      title: 'Dune Hackathon',
      tier: 'major',
      category: 'technical',
      registrationType: 'flat_fee_team',
      feeInHousePaise: 20000,
      feeOuthousePaise: 50000,
      minTeamSize: 2,
      maxTeamSize: 4,
      prizePool: 'INR 1,00,000',
      venueName: 'Old Mess Lawn',
      bannerUrl: null,
      startsAt: null,
      endsAt: null,
      isPublished: true,
    },
    {
      id: '20000000-0000-4000-8000-000000000004',
      slug: 'desert-symphony',
      title: 'Desert Symphony',
      tier: 'major',
      category: 'cultural',
      registrationType: 'per_user_team',
      feeInHousePaise: 15000,
      feeOuthousePaise: 30000,
      minTeamSize: 3,
      maxTeamSize: 8,
      prizePool: 'INR 75,000',
      venueName: 'Main Stage',
      bannerUrl: null,
      startsAt: null,
      endsAt: null,
      isPublished: true,
    },
    {
      id: '20000000-0000-4000-8000-000000000005',
      slug: 'unpublished-event',
      title: 'Secret Event',
      tier: 'minor',
      category: 'other',
      registrationType: 'free_solo',
      feeInHousePaise: 0,
      feeOuthousePaise: 0,
      minTeamSize: 1,
      maxTeamSize: 1,
      prizePool: null,
      venueName: null,
      bannerUrl: null,
      startsAt: null,
      endsAt: null,
      isPublished: false,
    },
    {
      id: '20000000-0000-4000-8000-000000000006',
      slug: 'zero-fee-team',
      title: 'Zero Fee Team Event',
      tier: 'minor',
      category: 'technical',
      registrationType: 'flat_fee_team',
      feeInHousePaise: 0,
      feeOuthousePaise: 10000,
      minTeamSize: 2,
      maxTeamSize: 3,
      prizePool: null,
      venueName: 'AB2',
      bannerUrl: null,
      startsAt: null,
      endsAt: null,
      isPublished: true,
    },
  ];

  let regCounter = 1;
  let memberCounter = 1;
  let regRows: FakeRegistration[] = [];
  let memberRows: FakeMember[] = [];

  function buildJoined(reg: FakeRegistration) {
    const event = eventRows.find((e) => e.id === reg.eventId)!;
    return {
      ...reg,
      event: {
        id: event.id,
        slug: event.slug,
        title: event.title,
        tier: event.tier,
        category: event.category,
        registrationType: event.registrationType,
        feeInHousePaise: event.feeInHousePaise,
        feeOuthousePaise: event.feeOuthousePaise,
        minTeamSize: event.minTeamSize,
        maxTeamSize: event.maxTeamSize,
        prizePool: event.prizePool,
        venueName: event.venueName,
        bannerUrl: event.bannerUrl,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
      },
    };
  }

  function makeExecutor(
    getRegs: () => FakeRegistration[],
    setRegs: (next: FakeRegistration[]) => void,
    getMembers: () => FakeMember[],
    setMembers: (next: FakeMember[]) => void,
  ) {
    return {
      select() {
        return {
          from(table: unknown) {
            if (table === events) {
              return {
                where(cond: unknown) {
                  const params = extractParams(cond);
                  const found = eventRows.filter((e) => params.includes(e.id));
                  return { limit: async (n: number) => found.slice(0, n) };
                },
              };
            }
            if (table === users) {
              return {
                where(cond: unknown) {
                  const params = extractParams(cond);
                  const byId = userRows.filter((u) => params.includes(u.id));
                  const byEmail = userRows.filter(
                    (u) =>
                      u.emailVerifiedAt !== null &&
                      params.includes(normalizeEmail(u.email)),
                  );
                  const result = byId.length > 0 ? byId : byEmail;
                  return Object.assign(Promise.resolve(result), {
                    limit: async (n: number) => result.slice(0, n),
                  });
                },
              };
            }
            if (table === registrationMembers) {
              return {
                where(cond: unknown) {
                  const params = extractParams(cond);
                  const matched = getMembers().filter((m) => {
                    if (params.includes(m.userId)) return true;
                    if (params.includes(m.registrationId)) return true;
                    if (
                      params.some(
                        (p) =>
                          Array.isArray(p) && p.includes(m.registrationId),
                      )
                    ) {
                      return true;
                    }
                    return false;
                  });
                  return Object.assign(Promise.resolve(matched), {
                    orderBy: async () => matched,
                  });
                },
              };
            }
            if (table === registrations) {
              return {
                innerJoin() {
                  return {
                    where(cond: unknown) {
                      const params = extractParams(cond);
                      const matched = getRegs()
                        .filter(
                          (r) =>
                            params.includes(r.id) ||
                            params.includes(r.leaderId) ||
                            params.some(
                              (p) => Array.isArray(p) && p.includes(r.id),
                            ),
                        )
                        .map(buildJoined);
                      return {
                        orderBy: async () => matched,
                        limit: async (n: number) => matched.slice(0, n),
                      };
                    },
                  };
                },
              };
            }
            throw new Error('Unexpected table in select');
          },
        };
      },
      insert(table: unknown) {
        return {
          values(vals: unknown) {
            if (table === registrations) {
              const v = vals as Omit<FakeRegistration, 'id' | 'createdAt'>;
              const created: FakeRegistration = {
                id: `30000000-0000-4000-8000-${String(regCounter++).padStart(12, '0')}`,
                createdAt: new Date('2026-12-25T10:00:00.000Z'),
                ...v,
              };
              setRegs([...getRegs(), created]);
              return {
                returning: async () => [created],
              };
            }
            if (table === registrationMembers) {
              if (options?.failMemberInsert) {
                return {
                  returning: async () => {
                    throw new Error('Simulated member insert failure');
                  },
                };
              }
              const list = (Array.isArray(vals) ? vals : [vals]) as Array<
                Omit<FakeMember, 'id'>
              >;
              const inserted = list.map((item) => ({
                id: `40000000-0000-4000-8000-${String(memberCounter++).padStart(12, '0')}`,
                ...item,
              }));
              setMembers([...getMembers(), ...inserted]);
              return {
                returning: async () => inserted,
              };
            }
            throw new Error('Unexpected table in insert');
          },
        };
      },
      update(table: unknown) {
        return {
          set(patch: Record<string, unknown>) {
            return {
              where(cond: unknown) {
                const params = extractParams(cond);
                if (table === registrations) {
                  let updated: FakeRegistration[] = [];
                  setRegs(
                    getRegs().map((r) => {
                      if (params.includes(r.id)) {
                        const next = {
                          ...r,
                          teamName:
                            patch.teamName !== undefined
                              ? (patch.teamName as string | null)
                              : r.teamName,
                          amountPaise:
                            typeof patch.amountPaise === 'number'
                              ? patch.amountPaise
                              : r.amountPaise,
                        };
                        updated = [next];
                        return next;
                      }
                      return r;
                    }),
                  );
                  return { returning: async () => updated };
                }
                if (table === registrationMembers) {
                  const targetEmail = params.find(
                    (p): p is string => typeof p === 'string',
                  );
                  const updated: FakeMember[] = [];
                  setMembers(
                    getMembers().map((m) => {
                      if (m.email === targetEmail && m.userId === null) {
                        const next = {
                          ...m,
                          userId: patch.userId as string,
                        };
                        updated.push(next);
                        return next;
                      }
                      return m;
                    }),
                  );
                  return { returning: async () => updated };
                }
                throw new Error('Unexpected table in update');
              },
            };
          },
        };
      },
      delete(table: unknown) {
        return {
          where(cond: unknown) {
            if (table === registrationMembers) {
              const params = extractParams(cond);
              const regId = params.find(
                (p): p is string => typeof p === 'string',
              );
              setMembers(
                getMembers().filter(
                  (m) => !(m.registrationId === regId && !m.isLeader),
                ),
              );
              return Promise.resolve();
            }
            throw new Error('Unexpected table in delete');
          },
        };
      },
    };
  }

  const rootExecutor = makeExecutor(
    () => regRows,
    (next) => {
      regRows = next;
    },
    () => memberRows,
    (next) => {
      memberRows = next;
    },
  );

  const db = {
    ...rootExecutor,
    async transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      let txRegs = [...regRows];
      let txMembers = [...memberRows];
      const tx = makeExecutor(
        () => txRegs,
        (next) => {
          txRegs = next;
        },
        () => txMembers,
        (next) => {
          txMembers = next;
        },
      );
      const result = await fn(tx);
      // Commit only if callback succeeds (simulates Postgres rollback on throw)
      regRows = txRegs;
      memberRows = txMembers;
      return result;
    },
  };

  return {
    dbService: { db } as unknown as DbService,
    getRegs: () => regRows,
    getMembers: () => memberRows,
    setRegPatch: (id: string, patch: Partial<FakeRegistration>) => {
      regRows = regRows.map((r) => (r.id === id ? { ...r, ...patch } : r));
    },
  };
}

const IN_HOUSE_LEADER: RequestUser = {
  id: '10000000-0000-4000-8000-000000000001',
  email: 'aarav@muj.manipal.edu',
  role: 'participant',
  audienceType: 'in_house',
};

const OUTHOUSE_LEADER: RequestUser = {
  id: '10000000-0000-4000-8000-000000000002',
  email: 'meera@external.edu',
  role: 'participant',
  audienceType: 'outhouse',
};

const VERIFIED_TEAMMATE: RequestUser = {
  id: '10000000-0000-4000-8000-000000000003',
  email: 'verified@muj.manipal.edu',
  role: 'participant',
  audienceType: 'in_house',
};

const UNRELATED_USER: RequestUser = {
  id: '10000000-0000-4000-8000-000000000004',
  email: 'other@muj.manipal.edu',
  role: 'participant',
  audienceType: 'in_house',
};

describe('validateTeamRoster', () => {
  it('rejects teammates on solo events', () => {
    assert.throws(
      () =>
        validateTeamRoster(
          { registrationType: 'free_solo', minTeamSize: 1, maxTeamSize: 1 },
          [{ name: 'Extra', email: 'extra@example.com' }],
          'leader@example.com',
        ),
      BadRequestException,
    );
  });

  it('enforces team-size boundaries and duplicate / leader email checks', () => {
    const spec = {
      registrationType: 'flat_fee_team' as const,
      minTeamSize: 2,
      maxTeamSize: 3,
    };

    assert.throws(
      () => validateTeamRoster(spec, [], 'leader@example.com'),
      BadRequestException,
    );
    assert.throws(
      () =>
        validateTeamRoster(
          spec,
          [
            { name: 'A', email: 'a@example.com' },
            { name: 'B', email: 'b@example.com' },
            { name: 'C', email: 'c@example.com' },
          ],
          'leader@example.com',
        ),
      BadRequestException,
    );
    assert.throws(
      () =>
        validateTeamRoster(
          spec,
          [
            { name: 'A', email: 'dup@example.com' },
            { name: 'B', email: 'DUP@example.com' },
          ],
          'leader@example.com',
        ),
      BadRequestException,
    );
    assert.throws(
      () =>
        validateTeamRoster(
          spec,
          [{ name: 'Self', email: 'Leader@Example.com' }],
          'leader@example.com',
        ),
      BadRequestException,
    );
  });
});

describe('RegistrationsService', () => {
  it('creates Free Solo registration as instantly confirmed with zero fee', async () => {
    const store = createFakeStore();
    const service = new RegistrationsService(store.dbService);

    const record = await service.create(IN_HOUSE_LEADER, {
      eventId: '20000000-0000-4000-8000-000000000001',
      teammates: [],
    });

    assert.equal(RegistrationRecordSchema.safeParse(record).success, true);
    assert.equal(record.leaderId, IN_HOUSE_LEADER.id);
    assert.equal(record.amountPaise, 0);
    assert.equal(record.isConfirmed, true);
    assert.equal(record.status, 'confirmed');
    assert.equal(record.paymentId, null);
    assert.equal(record.members.length, 1);
    assert.equal(record.members[0]?.isLeader, true);
  });

  it('creates Paid Solo registration with audience-specific fee and pending status', async () => {
    const store = createFakeStore();
    const service = new RegistrationsService(store.dbService);

    const inHouse = await service.create(IN_HOUSE_LEADER, {
      eventId: '20000000-0000-4000-8000-000000000002',
      teammates: [],
    });
    const outhouse = await service.create(OUTHOUSE_LEADER, {
      eventId: '20000000-0000-4000-8000-000000000002',
      teammates: [],
    });

    assert.equal(inHouse.amountPaise, 10000);
    assert.equal(inHouse.isConfirmed, false);
    assert.equal(inHouse.status, 'pending_payment');
    assert.equal(outhouse.amountPaise, 25000);
    assert.equal(outhouse.isConfirmed, false);
  });

  it('creates Flat-Fee Team with fixed fee and links existing verified teammates', async () => {
    const store = createFakeStore();
    const service = new RegistrationsService(store.dbService);

    const record = await service.create(IN_HOUSE_LEADER, {
      eventId: '20000000-0000-4000-8000-000000000003',
      teamName: 'Desert Coders',
      teammates: [
        { name: 'Verified Teammate', email: 'VERIFIED@muj.manipal.edu' },
        { name: 'Future User', email: 'future@example.com' },
      ],
    });

    assert.equal(record.teamName, 'Desert Coders');
    assert.equal(record.amountPaise, 20000); // flat fee for 3 members
    assert.equal(record.isConfirmed, false);
    assert.equal(record.members.length, 3);

    const verifiedMember = record.members.find(
      (m) => m.email === 'verified@muj.manipal.edu',
    );
    const pendingMember = record.members.find(
      (m) => m.email === 'future@example.com',
    );
    assert.equal(verifiedMember?.userId, VERIFIED_TEAMMATE.id);
    assert.equal(pendingMember?.userId, null);
  });

  it('creates Per-User Team with fee multiplied by total member count (including leader)', async () => {
    const store = createFakeStore();
    const service = new RegistrationsService(store.dbService);

    const record = await service.create(OUTHOUSE_LEADER, {
      eventId: '20000000-0000-4000-8000-000000000004',
      teammates: [
        { name: 'One', email: 'one@example.com' },
        { name: 'Two', email: 'two@example.com' },
      ],
    });

    // 3 total members (leader + 2) * 30000 outhouse paise = 90000
    assert.equal(record.amountPaise, 90000);
    assert.equal(record.isConfirmed, false);
    assert.equal(record.status, 'pending_payment');
  });

  it('rejects unpublished events with NotFoundException', async () => {
    const store = createFakeStore();
    const service = new RegistrationsService(store.dbService);

    await assert.rejects(
      () =>
        service.create(IN_HOUSE_LEADER, {
          eventId: '20000000-0000-4000-8000-000000000005',
          teammates: [],
        }),
      NotFoundException,
    );
  });

  it('enforces retrieval authorization for leaders, linked members, and unrelated users', async () => {
    const store = createFakeStore();
    const service = new RegistrationsService(store.dbService);

    const created = await service.create(IN_HOUSE_LEADER, {
      eventId: '20000000-0000-4000-8000-000000000003',
      teammates: [{ name: 'Verified', email: 'verified@muj.manipal.edu' }],
    });

    const asLeader = await service.getByIdForUser(IN_HOUSE_LEADER, created.id);
    assert.equal(asLeader.isLeader, true);

    const asMember = await service.getByIdForUser(
      VERIFIED_TEAMMATE,
      created.id,
    );
    assert.equal(asMember.isLeader, false);

    const memberList = await service.listForUser(VERIFIED_TEAMMATE);
    assert.equal(memberList.length, 1);

    await assert.rejects(
      () => service.getByIdForUser(UNRELATED_USER, created.id),
      ForbiddenException,
    );
  });

  it('enforces team ownership, roster lock, and payment attachment on team updates', async () => {
    const store = createFakeStore();
    const service = new RegistrationsService(store.dbService);

    const created = await service.create(IN_HOUSE_LEADER, {
      eventId: '20000000-0000-4000-8000-000000000004',
      teamName: 'Initial',
      teammates: [
        { name: 'Verified', email: 'verified@muj.manipal.edu' },
        { name: 'Second', email: 'second@example.com' },
      ],
    });

    // Non-leader rejected
    await assert.rejects(
      () =>
        service.updateTeam(VERIFIED_TEAMMATE, created.id, {
          teammates: [
            { name: 'Verified', email: 'verified@muj.manipal.edu' },
            { name: 'Second', email: 'second@example.com' },
          ],
        }),
      ForbiddenException,
    );

    // Leader can expand roster and fee updates dynamically (4 * 15000 = 60000)
    const updated = await service.updateTeam(IN_HOUSE_LEADER, created.id, {
      teamName: 'Updated Band',
      teammates: [
        { name: 'Verified', email: 'verified@muj.manipal.edu' },
        { name: 'Second', email: 'second@example.com' },
        { name: 'Third', email: 'third@example.com' },
      ],
    });
    assert.equal(updated.teamName, 'Updated Band');
    assert.equal(updated.amountPaise, 60000);

    // Locked roster rejected
    store.setRegPatch(created.id, { isLocked: true });
    await assert.rejects(
      () =>
        service.updateTeam(IN_HOUSE_LEADER, created.id, {
          teammates: [
            { name: 'Verified', email: 'verified@muj.manipal.edu' },
            { name: 'Second', email: 'second@example.com' },
          ],
        }),
      ConflictException,
    );

    // Attached payment record rejected
    store.setRegPatch(created.id, {
      isLocked: false,
      paymentId: '50000000-0000-4000-8000-000000000001',
    });
    await assert.rejects(
      () =>
        service.updateTeam(IN_HOUSE_LEADER, created.id, {
          teammates: [
            { name: 'Verified', email: 'verified@muj.manipal.edu' },
            { name: 'Second', email: 'second@example.com' },
          ],
        }),
      ConflictException,
    );
  });

  it('idempotently links pending teammates without changing registration ownership', async () => {
    const store = createFakeStore();
    const service = new RegistrationsService(store.dbService);

    const created = await service.create(IN_HOUSE_LEADER, {
      eventId: '20000000-0000-4000-8000-000000000003',
      teammates: [{ name: 'Pending', email: 'newuser@example.com' }],
    });

    const firstPass = await service.linkPendingMembersForUser(
      UNRELATED_USER.id,
      '  NewUser@Example.com ',
    );
    assert.equal(firstPass.linkedCount, 1);

    const secondPass = await service.linkPendingMembersForUser(
      UNRELATED_USER.id,
      'newuser@example.com',
    );
    assert.equal(secondPass.linkedCount, 0);

    const reloaded = await service.getByIdForUser(UNRELATED_USER, created.id);
    assert.equal(reloaded.leaderId, IN_HOUSE_LEADER.id);
    assert.equal(reloaded.isLeader, false);
  });

  it('rolls back registration insert if member insert fails inside transaction', async () => {
    const store = createFakeStore({ failMemberInsert: true });
    const service = new RegistrationsService(store.dbService);

    await assert.rejects(
      () =>
        service.create(IN_HOUSE_LEADER, {
          eventId: '20000000-0000-4000-8000-000000000001',
          teammates: [],
        }),
      /Simulated member insert failure/,
    );

    assert.equal(store.getRegs().length, 0);
    assert.equal(store.getMembers().length, 0);
  });

  it('derives audienceType from the database user rather than request context', async () => {
    const store = createFakeStore();
    const service = new RegistrationsService(store.dbService);

    // Request claims in_house, but DB user MEERA is outhouse
    const spoofedActor: RequestUser = {
      ...OUTHOUSE_LEADER,
      audienceType: 'in_house',
    };

    const record = await service.create(spoofedActor, {
      eventId: '20000000-0000-4000-8000-000000000002',
      teammates: [],
    });

    assert.equal(record.amountPaise, 25000);
    assert.equal(record.leaderId, OUTHOUSE_LEADER.id);
    assert.equal(record.isConfirmed, false);
  });

  it('does not auto-confirm zero-fee non-free_solo team events', async () => {
    const store = createFakeStore();
    const service = new RegistrationsService(store.dbService);

    const record = await service.create(IN_HOUSE_LEADER, {
      eventId: '20000000-0000-4000-8000-000000000006',
      teammates: [{ name: 'Verified', email: 'verified@muj.manipal.edu' }],
    });

    assert.equal(record.amountPaise, 0);
    assert.equal(record.isConfirmed, false);
    assert.equal(record.status, 'pending_payment');
  });

  it('rejects team roster updates from unrelated non-members', async () => {
    const store = createFakeStore();
    const service = new RegistrationsService(store.dbService);

    const created = await service.create(IN_HOUSE_LEADER, {
      eventId: '20000000-0000-4000-8000-000000000003',
      teammates: [{ name: 'Verified', email: 'verified@muj.manipal.edu' }],
    });

    await assert.rejects(
      () =>
        service.updateTeam(UNRELATED_USER, created.id, {
          teammates: [{ name: 'Hijack', email: 'hijack@example.com' }],
        }),
      ForbiddenException,
    );
  });
});

describe('RegistrationsController — role authorization & fail-closed checks', () => {
  function makeContext(user?: RequestUser): ExecutionContext {
    return {
      getHandler: () => RegistrationsController.prototype.listMine,
      getClass: () => RegistrationsController,
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as unknown as ExecutionContext;
  }

  it('restricts controller endpoints strictly to the participant role', () => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      RegistrationsController,
    ) as UserRole[];
    assert.deepEqual(roles, ['participant']);
  });

  it('RolesGuard fails closed when request.user is missing', () => {
    const guard = new RolesGuard(new Reflector());
    assert.throws(() => guard.canActivate(makeContext(undefined)), ForbiddenException);
  });

  it('RolesGuard rejects non-participant roles and allows participant', () => {
    const guard = new RolesGuard(new Reflector());
    const disallowedRoles: UserRole[] = [
      'super_admin',
      'hostel_admin',
      'dsw_admin',
      'club_portal',
    ];

    for (const role of disallowedRoles) {
      assert.throws(
        () =>
          guard.canActivate(
            makeContext({ ...IN_HOUSE_LEADER, role }),
          ),
        ForbiddenException,
      );
    }

    assert.equal(guard.canActivate(makeContext(IN_HOUSE_LEADER)), true);
  });

  it('controller rejects missing request.user with UnauthorizedException', () => {
    const store = createFakeStore();
    const service = new RegistrationsService(store.dbService);
    const controller = new RegistrationsController(service);

    assert.throws(
      () => controller.listMine({}),
      UnauthorizedException,
    );
    assert.throws(
      () =>
        controller.create(
          {},
          { eventId: '20000000-0000-4000-8000-000000000001', teammates: [] },
        ),
      UnauthorizedException,
    );
    assert.throws(
      () => controller.getById({}, '30000000-0000-4000-8000-000000000001'),
      UnauthorizedException,
    );
    assert.throws(
      () =>
        controller.updateTeam({}, '30000000-0000-4000-8000-000000000001', {
          teammates: [],
        }),
      UnauthorizedException,
    );
  });
});
