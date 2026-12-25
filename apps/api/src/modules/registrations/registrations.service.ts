import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { events, registrationMembers, registrations, users } from '@oneiros/db';
import {
  calculateEventFeePaise,
  type CreateRegistrationInput,
  type RegistrationEventSummary,
  type RegistrationMember,
  type RegistrationRecord,
  type RegistrationStatus,
  type RegistrationType,
  type TeammateInput,
  type UpdateRegistrationTeamInput,
} from '@oneiros/shared';
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  or,
} from 'drizzle-orm';
import type { RequestUser } from '../../common/guards/roles.guard';
import { DbService } from '../infra/db.service';

export interface EventRosterSpec {
  registrationType: RegistrationType;
  minTeamSize: number;
  maxTeamSize: number;
}

export interface NormalizedTeammate {
  name: string;
  email: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isTeamRegistrationType(type: RegistrationType): boolean {
  return type === 'flat_fee_team' || type === 'per_user_team';
}

export function computeRegistrationStatus(
  isConfirmed: boolean,
): RegistrationStatus {
  return isConfirmed ? 'confirmed' : 'pending_payment';
}

/**
 * Validates solo vs. team roster constraints, team-size boundaries (leader
 * counted as 1), duplicate teammate emails, and leader email collisions.
 */
export function validateTeamRoster(
  event: EventRosterSpec,
  teammates: readonly TeammateInput[],
  leaderEmail: string,
): NormalizedTeammate[] {
  const isTeam = isTeamRegistrationType(event.registrationType);

  if (!isTeam) {
    if (teammates.length > 0) {
      throw new BadRequestException(
        'Teammates are not allowed for solo registration events',
      );
    }
    return [];
  }

  const totalMembers = 1 + teammates.length;
  if (totalMembers < event.minTeamSize) {
    throw new BadRequestException(
      `Team requires at least ${event.minTeamSize} members (including leader)`,
    );
  }
  if (totalMembers > event.maxTeamSize) {
    throw new BadRequestException(
      `Team allows at most ${event.maxTeamSize} members (including leader)`,
    );
  }

  const normalizedLeaderEmail = normalizeEmail(leaderEmail);
  const seenEmails = new Set<string>();
  const normalized: NormalizedTeammate[] = [];

  for (const teammate of teammates) {
    const name = teammate.name.trim();
    const email = normalizeEmail(teammate.email);

    if (!name) {
      throw new BadRequestException('Teammate name is required');
    }
    if (email === normalizedLeaderEmail) {
      throw new BadRequestException(
        `Teammate email "${email}" cannot match the team leader's email`,
      );
    }
    if (seenEmails.has(email)) {
      throw new BadRequestException(
        `Duplicate teammate email "${email}" in team roster`,
      );
    }

    seenEmails.add(email);
    normalized.push({ name, email });
  }

  return normalized;
}

interface RegistrationJoinedRow {
  id: string;
  eventId: string;
  leaderId: string;
  teamName: string | null;
  amountPaise: number;
  paymentId: string | null;
  isLocked: boolean;
  isConfirmed: boolean;
  createdAt: Date;
  event: {
    id: string;
    slug: string;
    title: string;
    tier: RegistrationEventSummary['tier'];
    category: RegistrationEventSummary['category'];
    registrationType: RegistrationEventSummary['registrationType'];
    venueName: string | null;
    prizePool: string | null;
    minTeamSize: number;
    maxTeamSize: number;
    bannerUrl: string | null;
    startsAt: Date | null;
    endsAt: Date | null;
  };
}

interface RegistrationMemberRow {
  id: string;
  registrationId: string;
  userId: string | null;
  name: string;
  email: string;
  isLeader: boolean;
}

function serializeEventSummary(
  event: RegistrationJoinedRow['event'],
): RegistrationEventSummary {
  return {
    id: event.id,
    slug: event.slug,
    title: event.title,
    tier: event.tier,
    category: event.category,
    registrationType: event.registrationType,
    venueName: event.venueName,
    prizePool: event.prizePool,
    minTeamSize: event.minTeamSize,
    maxTeamSize: event.maxTeamSize,
    bannerUrl: event.bannerUrl,
    startsAt: event.startsAt ? event.startsAt.toISOString() : null,
    endsAt: event.endsAt ? event.endsAt.toISOString() : null,
  };
}

function serializeMember(
  row: RegistrationMemberRow,
  actorId: string,
): RegistrationMember {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    email: row.email,
    isLeader: row.isLeader,
    isLinked: row.userId !== null,
    isCurrentUser: row.userId === actorId,
  };
}

function serializeRegistration(
  row: RegistrationJoinedRow,
  members: readonly RegistrationMemberRow[],
  actorId: string,
): RegistrationRecord {
  return {
    id: row.id,
    eventId: row.eventId,
    leaderId: row.leaderId,
    isLeader: row.leaderId === actorId,
    teamName: row.teamName,
    amountPaise: row.amountPaise,
    paymentId: row.paymentId,
    isLocked: row.isLocked,
    isConfirmed: row.isConfirmed,
    status: computeRegistrationStatus(row.isConfirmed),
    createdAt: row.createdAt.toISOString(),
    event: serializeEventSummary(row.event),
    members: members.map((member) => serializeMember(member, actorId)),
  };
}

@Injectable()
export class RegistrationsService {
  constructor(private readonly dbService: DbService) {}

  async create(
    actor: RequestUser,
    input: CreateRegistrationInput,
  ): Promise<RegistrationRecord> {
    return this.dbService.db.transaction(async (tx) => {
      const [event] = await tx
        .select({
          id: events.id,
          slug: events.slug,
          title: events.title,
          tier: events.tier,
          category: events.category,
          registrationType: events.registrationType,
          feeInHousePaise: events.feeInHousePaise,
          feeOuthousePaise: events.feeOuthousePaise,
          minTeamSize: events.minTeamSize,
          maxTeamSize: events.maxTeamSize,
          prizePool: events.prizePool,
          venueName: events.venueName,
          bannerUrl: events.bannerUrl,
          startsAt: events.startsAt,
          endsAt: events.endsAt,
          isPublished: events.isPublished,
        })
        .from(events)
        .where(eq(events.id, input.eventId))
        .limit(1);

      if (!event || !event.isPublished) {
        throw new NotFoundException('Event not found or not published');
      }

      const [leader] = await tx
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          audienceType: users.audienceType,
        })
        .from(users)
        .where(eq(users.id, actor.id))
        .limit(1);

      if (!leader) {
        throw new NotFoundException('Authenticated participant account not found');
      }

      const normalizedLeaderEmail = normalizeEmail(leader.email);
      const normalizedTeammates = validateTeamRoster(
        event,
        input.teammates,
        normalizedLeaderEmail,
      );

      const totalMembers = 1 + normalizedTeammates.length;
      const amountPaise = calculateEventFeePaise({
        audience: leader.audienceType,
        registrationType: event.registrationType,
        feeInHousePaise: event.feeInHousePaise,
        feeOuthousePaise: event.feeOuthousePaise,
        teamMemberCount: totalMembers,
      });

      // Only `free_solo` registrations are confirmed immediately.
      // Paid registrations—and any non-`free_solo` event whose confirmation
      // policy is pending convenor sign-off—remain unconfirmed (`false`) until
      // verified by the separate PaymentsModule.
      const isConfirmed = event.registrationType === 'free_solo';
      const isTeam = isTeamRegistrationType(event.registrationType);

      const [created] = await tx
        .insert(registrations)
        .values({
          eventId: event.id,
          leaderId: leader.id,
          teamName: isTeam ? (input.teamName?.trim() || null) : null,
          amountPaise,
          paymentId: null,
          isLocked: false,
          isConfirmed,
        })
        .returning({
          id: registrations.id,
          eventId: registrations.eventId,
          leaderId: registrations.leaderId,
          teamName: registrations.teamName,
          amountPaise: registrations.amountPaise,
          paymentId: registrations.paymentId,
          isLocked: registrations.isLocked,
          isConfirmed: registrations.isConfirmed,
          createdAt: registrations.createdAt,
        });

      const verifiedUserByEmail = new Map<string, string>();
      if (normalizedTeammates.length > 0) {
        const teammateEmails = normalizedTeammates.map((t) => t.email);
        const verifiedUsers = await tx
          .select({ id: users.id, email: users.email })
          .from(users)
          .where(
            and(
              inArray(users.email, teammateEmails),
              isNotNull(users.emailVerifiedAt),
            ),
          );

        for (const row of verifiedUsers) {
          verifiedUserByEmail.set(normalizeEmail(row.email), row.id);
        }
      }

      const memberValues = [
        {
          registrationId: created.id,
          userId: leader.id,
          name: leader.name,
          email: normalizedLeaderEmail,
          isLeader: true,
        },
        ...normalizedTeammates.map((teammate) => ({
          registrationId: created.id,
          userId: verifiedUserByEmail.get(teammate.email) ?? null,
          name: teammate.name,
          email: teammate.email,
          isLeader: false,
        })),
      ];

      const insertedMembers = await tx
        .insert(registrationMembers)
        .values(memberValues)
        .returning({
          id: registrationMembers.id,
          registrationId: registrationMembers.registrationId,
          userId: registrationMembers.userId,
          name: registrationMembers.name,
          email: registrationMembers.email,
          isLeader: registrationMembers.isLeader,
        });

      return serializeRegistration(
        {
          ...created,
          event,
        },
        insertedMembers,
        leader.id,
      );
    });
  }

  async listForUser(actor: RequestUser): Promise<RegistrationRecord[]> {
    const memberLinks = await this.dbService.db
      .select({ registrationId: registrationMembers.registrationId })
      .from(registrationMembers)
      .where(eq(registrationMembers.userId, actor.id));

    const linkedRegIds = memberLinks.map((m) => m.registrationId);

    const ownershipFilter =
      linkedRegIds.length > 0
        ? or(
            eq(registrations.leaderId, actor.id),
            inArray(registrations.id, linkedRegIds),
          )
        : eq(registrations.leaderId, actor.id);

    const rows = await this.dbService.db
      .select({
        id: registrations.id,
        eventId: registrations.eventId,
        leaderId: registrations.leaderId,
        teamName: registrations.teamName,
        amountPaise: registrations.amountPaise,
        paymentId: registrations.paymentId,
        isLocked: registrations.isLocked,
        isConfirmed: registrations.isConfirmed,
        createdAt: registrations.createdAt,
        event: {
          id: events.id,
          slug: events.slug,
          title: events.title,
          tier: events.tier,
          category: events.category,
          registrationType: events.registrationType,
          venueName: events.venueName,
          prizePool: events.prizePool,
          minTeamSize: events.minTeamSize,
          maxTeamSize: events.maxTeamSize,
          bannerUrl: events.bannerUrl,
          startsAt: events.startsAt,
          endsAt: events.endsAt,
        },
      })
      .from(registrations)
      .innerJoin(events, eq(registrations.eventId, events.id))
      .where(ownershipFilter)
      .orderBy(desc(registrations.createdAt));

    if (rows.length === 0) {
      return [];
    }

    const regIds = rows.map((row) => row.id);
    const allMembers = await this.dbService.db
      .select({
        id: registrationMembers.id,
        registrationId: registrationMembers.registrationId,
        userId: registrationMembers.userId,
        name: registrationMembers.name,
        email: registrationMembers.email,
        isLeader: registrationMembers.isLeader,
      })
      .from(registrationMembers)
      .where(inArray(registrationMembers.registrationId, regIds))
      .orderBy(desc(registrationMembers.isLeader), asc(registrationMembers.name));

    const membersByRegId = new Map<string, RegistrationMemberRow[]>();
    for (const member of allMembers) {
      const list = membersByRegId.get(member.registrationId) ?? [];
      list.push(member);
      membersByRegId.set(member.registrationId, list);
    }

    return rows.map((row) =>
      serializeRegistration(row, membersByRegId.get(row.id) ?? [], actor.id),
    );
  }

  async getByIdForUser(
    actor: RequestUser,
    registrationId: string,
  ): Promise<RegistrationRecord> {
    const [row] = await this.dbService.db
      .select({
        id: registrations.id,
        eventId: registrations.eventId,
        leaderId: registrations.leaderId,
        teamName: registrations.teamName,
        amountPaise: registrations.amountPaise,
        paymentId: registrations.paymentId,
        isLocked: registrations.isLocked,
        isConfirmed: registrations.isConfirmed,
        createdAt: registrations.createdAt,
        event: {
          id: events.id,
          slug: events.slug,
          title: events.title,
          tier: events.tier,
          category: events.category,
          registrationType: events.registrationType,
          venueName: events.venueName,
          prizePool: events.prizePool,
          minTeamSize: events.minTeamSize,
          maxTeamSize: events.maxTeamSize,
          bannerUrl: events.bannerUrl,
          startsAt: events.startsAt,
          endsAt: events.endsAt,
        },
      })
      .from(registrations)
      .innerJoin(events, eq(registrations.eventId, events.id))
      .where(eq(registrations.id, registrationId))
      .limit(1);

    if (!row) {
      throw new NotFoundException(`Registration "${registrationId}" not found`);
    }

    const members = await this.dbService.db
      .select({
        id: registrationMembers.id,
        registrationId: registrationMembers.registrationId,
        userId: registrationMembers.userId,
        name: registrationMembers.name,
        email: registrationMembers.email,
        isLeader: registrationMembers.isLeader,
      })
      .from(registrationMembers)
      .where(eq(registrationMembers.registrationId, registrationId))
      .orderBy(desc(registrationMembers.isLeader), asc(registrationMembers.name));

    const isAuthorized =
      row.leaderId === actor.id ||
      members.some((member) => member.userId !== null && member.userId === actor.id);

    if (!isAuthorized) {
      throw new ForbiddenException('You do not have access to this registration');
    }

    return serializeRegistration(row, members, actor.id);
  }

  async updateTeam(
    actor: RequestUser,
    registrationId: string,
    input: UpdateRegistrationTeamInput,
  ): Promise<RegistrationRecord> {
    return this.dbService.db.transaction(async (tx) => {
      const [existing] = await tx
        .select({
          id: registrations.id,
          eventId: registrations.eventId,
          leaderId: registrations.leaderId,
          teamName: registrations.teamName,
          amountPaise: registrations.amountPaise,
          paymentId: registrations.paymentId,
          isLocked: registrations.isLocked,
          isConfirmed: registrations.isConfirmed,
          createdAt: registrations.createdAt,
          event: {
            id: events.id,
            slug: events.slug,
            title: events.title,
            tier: events.tier,
            category: events.category,
            registrationType: events.registrationType,
            feeInHousePaise: events.feeInHousePaise,
            feeOuthousePaise: events.feeOuthousePaise,
            minTeamSize: events.minTeamSize,
            maxTeamSize: events.maxTeamSize,
            prizePool: events.prizePool,
            venueName: events.venueName,
            bannerUrl: events.bannerUrl,
            startsAt: events.startsAt,
            endsAt: events.endsAt,
          },
        })
        .from(registrations)
        .innerJoin(events, eq(registrations.eventId, events.id))
        .where(eq(registrations.id, registrationId))
        .limit(1);

      if (!existing) {
        throw new NotFoundException(`Registration "${registrationId}" not found`);
      }

      if (existing.leaderId !== actor.id) {
        throw new ForbiddenException(
          'Only the team leader can modify this team roster',
        );
      }

      if (existing.isLocked) {
        throw new ConflictException(
          'This team roster is locked and can no longer be modified',
        );
      }

      // Pending-payment unlock requirement for PaymentsModule:
      // While any paymentId is attached, roster edits are blocked to prevent
      // amount drift mid-checkout. If a payment fails, is rejected, or expires
      // without verification, PaymentsModule must clear `registrations.paymentId`
      // back to `null` (while `isLocked` stays `false`) to re-enable edits.
      if (existing.paymentId !== null) {
        throw new ConflictException(
          'Cannot modify team roster after a payment record has been attached',
        );
      }

      if (!isTeamRegistrationType(existing.event.registrationType)) {
        throw new BadRequestException(
          'Team roster updates are only available for team registration events',
        );
      }

      const [leader] = await tx
        .select({
          id: users.id,
          email: users.email,
          audienceType: users.audienceType,
        })
        .from(users)
        .where(eq(users.id, actor.id))
        .limit(1);

      if (!leader) {
        throw new NotFoundException('Authenticated participant account not found');
      }

      const normalizedTeammates = validateTeamRoster(
        existing.event,
        input.teammates,
        leader.email,
      );

      const existingMembers = await tx
        .select({
          id: registrationMembers.id,
          registrationId: registrationMembers.registrationId,
          userId: registrationMembers.userId,
          name: registrationMembers.name,
          email: registrationMembers.email,
          isLeader: registrationMembers.isLeader,
        })
        .from(registrationMembers)
        .where(eq(registrationMembers.registrationId, registrationId));

      const existingLinkedByEmail = new Map<string, string>();
      for (const member of existingMembers) {
        if (!member.isLeader && member.userId) {
          existingLinkedByEmail.set(normalizeEmail(member.email), member.userId);
        }
      }

      const verifiedUserByEmail = new Map<string, string>(existingLinkedByEmail);
      const unresolvedEmails = normalizedTeammates
        .map((t) => t.email)
        .filter((email) => !verifiedUserByEmail.has(email));

      if (unresolvedEmails.length > 0) {
        const verifiedUsers = await tx
          .select({ id: users.id, email: users.email })
          .from(users)
          .where(
            and(
              inArray(users.email, unresolvedEmails),
              isNotNull(users.emailVerifiedAt),
            ),
          );

        for (const user of verifiedUsers) {
          verifiedUserByEmail.set(normalizeEmail(user.email), user.id);
        }
      }

      const totalMembers = 1 + normalizedTeammates.length;
      const amountPaise = calculateEventFeePaise({
        audience: leader.audienceType,
        registrationType: existing.event.registrationType,
        feeInHousePaise: existing.event.feeInHousePaise,
        feeOuthousePaise: existing.event.feeOuthousePaise,
        teamMemberCount: totalMembers,
      });

      const nextTeamName =
        input.teamName === undefined
          ? existing.teamName
          : input.teamName === null
            ? null
            : input.teamName.trim() || null;

      const [updated] = await tx
        .update(registrations)
        .set({
          teamName: nextTeamName,
          amountPaise,
        })
        .where(eq(registrations.id, registrationId))
        .returning({
          id: registrations.id,
          eventId: registrations.eventId,
          leaderId: registrations.leaderId,
          teamName: registrations.teamName,
          amountPaise: registrations.amountPaise,
          paymentId: registrations.paymentId,
          isLocked: registrations.isLocked,
          isConfirmed: registrations.isConfirmed,
          createdAt: registrations.createdAt,
        });

      await tx
        .delete(registrationMembers)
        .where(
          and(
            eq(registrationMembers.registrationId, registrationId),
            eq(registrationMembers.isLeader, false),
          ),
        );

      const insertedTeammates =
        normalizedTeammates.length > 0
          ? await tx
              .insert(registrationMembers)
              .values(
                normalizedTeammates.map((teammate) => ({
                  registrationId,
                  userId: verifiedUserByEmail.get(teammate.email) ?? null,
                  name: teammate.name,
                  email: teammate.email,
                  isLeader: false,
                })),
              )
              .returning({
                id: registrationMembers.id,
                registrationId: registrationMembers.registrationId,
                userId: registrationMembers.userId,
                name: registrationMembers.name,
                email: registrationMembers.email,
                isLeader: registrationMembers.isLeader,
              })
          : [];

      const leaderMembers = existingMembers.filter((m) => m.isLeader);

      return serializeRegistration(
        {
          ...updated,
          event: existing.event,
        },
        [...leaderMembers, ...insertedTeammates],
        actor.id,
      );
    });
  }

  /**
   * Idempotently links pending (unlinked) `registration_members` rows matching
   * a newly verified user's normalized email address. Never alters registration
   * ownership (`registrations.leader_id`).
   *
   * Intended to be invoked by `AuthModule` once email verification completes.
   */
  async linkPendingMembersForUser(
    userId: string,
    email: string,
  ): Promise<{ linkedCount: number }> {
    const normalizedUserId = userId.trim();
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedUserId || !normalizedEmail) {
      return { linkedCount: 0 };
    }

    const updated = await this.dbService.db
      .update(registrationMembers)
      .set({ userId: normalizedUserId })
      .where(
        and(
          eq(registrationMembers.email, normalizedEmail),
          isNull(registrationMembers.userId),
        ),
      )
      .returning({ id: registrationMembers.id });

    return { linkedCount: updated.length };
  }
}
