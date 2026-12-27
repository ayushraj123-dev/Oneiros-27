import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  events,
  payments,
  registrationMembers,
  registrations,
  teamInvitations,
  users,
} from '@oneiros/db';
import {
  calculateEventFeePaise,
  type CreateInvitationInput,
  type CreateInvitationResponse,
  type CreateRegistrationInput,
  type InvitationActionResponse,
  type InvitationPreview,
  type InvitationSummary,
  type RegistrationEventSummary,
  type RegistrationMember,
  type RegistrationRecord,
  type RegistrationStatus,
  type RegistrationType,
  type TeamStatus,
  type UpdateRegistrationTeamInput,
} from '@oneiros/shared';
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  lte,
  ne,
  or,
} from 'drizzle-orm';
import type { RequestUser } from '../../common/guards/roles.guard';
import { DbService } from '../infra/db.service';
import {
  computeInviteExpiry,
  generateInviteToken,
  hashInviteToken,
} from './registration-tokens';

export interface EventSizeSpec {
  registrationType: RegistrationType;
  minTeamSize: number;
  maxTeamSize: number;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function maskEmail(email: string): string {
  const normalized = normalizeEmail(email);
  const atIndex = normalized.indexOf('@');
  if (atIndex <= 0) return '***';
  const local = normalized.slice(0, atIndex);
  const domain = normalized.slice(atIndex + 1);
  if (!domain) return '***';
  return `${local.slice(0, 1)}***@${domain}`;
}

export function isTeamRegistrationType(type: RegistrationType): boolean {
  return type === 'flat_fee_team' || type === 'per_user_team';
}

export function computeRegistrationStatus(
  isConfirmed: boolean,
): RegistrationStatus {
  return isConfirmed ? 'confirmed' : 'pending_payment';
}

export function isUniqueViolationError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { code?: unknown; cause?: { code?: unknown } };
  return candidate.code === '23505' || candidate.cause?.code === '23505';
}

export function isConstraintUniqueViolation(
  err: unknown,
  constraintName: string,
): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as {
    code?: unknown;
    constraint?: unknown;
    cause?: { code?: unknown; constraint?: unknown };
  };
  const code = candidate.code ?? candidate.cause?.code;
  const constraint = candidate.constraint ?? candidate.cause?.constraint;
  return code === '23505' && constraint === constraintName;
}

export function validateIntendedTeamSize(
  event: EventSizeSpec,
  intendedTeamSize: number,
): number {
  if (!Number.isInteger(intendedTeamSize) || intendedTeamSize < 1) {
    throw new BadRequestException('intendedTeamSize must be a positive integer');
  }

  if (!isTeamRegistrationType(event.registrationType)) {
    if (intendedTeamSize !== 1) {
      throw new BadRequestException(
        'Solo registration events require intendedTeamSize to be 1',
      );
    }
    return 1;
  }

  if (intendedTeamSize < event.minTeamSize) {
    throw new BadRequestException(
      `Team requires at least ${event.minTeamSize} members (including leader)`,
    );
  }
  if (intendedTeamSize > event.maxTeamSize) {
    throw new BadRequestException(
      `Team allows at most ${event.maxTeamSize} members (including leader)`,
    );
  }

  return intendedTeamSize;
}

export function computeTeamStatus(params: {
  isConfirmed: boolean;
  paidSeatCount: number | null;
  filledSeatCount: number;
  currentStatus?: TeamStatus;
}): TeamStatus {
  if (params.currentStatus === 'cancelled') {
    return 'cancelled';
  }
  if (!params.isConfirmed || params.paidSeatCount === null) {
    return 'pending_payment';
  }
  return params.filledSeatCount >= params.paidSeatCount
    ? 'complete'
    : 'forming';
}

interface RegistrationJoinedRow {
  id: string;
  eventId: string;
  leaderId: string;
  audienceType: 'in_house' | 'outhouse';
  teamName: string | null;
  intendedTeamSize: number;
  paidSeatCount: number | null;
  teamStatus: TeamStatus;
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
    allowMixedTeams: boolean;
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
    allowMixedTeams: event.allowMixedTeams,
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
  viewerIsLeader: boolean,
): RegistrationMember {
  const isCurrentUser = row.userId !== null && row.userId === actorId;
  return {
    id: row.id,
    name: row.name,
    email: viewerIsLeader || isCurrentUser ? row.email : maskEmail(row.email),
    isLeader: row.isLeader,
    isLinked: row.userId !== null,
    isCurrentUser,
  };
}

function serializeRegistration(
  row: RegistrationJoinedRow,
  members: readonly RegistrationMemberRow[],
  actorId: string,
): RegistrationRecord {
  const isLeader = row.leaderId === actorId;
  return {
    id: row.id,
    eventId: row.eventId,
    leaderId: row.leaderId,
    audienceType: row.audienceType,
    isLeader,
    teamName: row.teamName,
    intendedTeamSize: row.intendedTeamSize,
    paidSeatCount: row.paidSeatCount,
    filledSeatCount: members.length,
    teamStatus: row.teamStatus,
    amountPaise: row.amountPaise,
    paymentId: row.paymentId,
    isLocked: row.isLocked,
    isConfirmed: row.isConfirmed,
    status: computeRegistrationStatus(row.isConfirmed),
    createdAt: row.createdAt.toISOString(),
    event: serializeEventSummary(row.event),
    members: members.map((member) =>
      serializeMember(member, actorId, isLeader),
    ),
  };
}

function serializeInvitationSummary(row: {
  id: string;
  registrationId: string;
  eventId: string;
  invitedEmail: string;
  status: InvitationSummary['status'];
  expiresAt: Date;
  respondedAt: Date | null;
  createdAt: Date;
}): InvitationSummary {
  return {
    id: row.id,
    registrationId: row.registrationId,
    eventId: row.eventId,
    invitedEmail: row.invitedEmail,
    status: row.status,
    expiresAt: row.expiresAt.toISOString(),
    respondedAt: row.respondedAt ? row.respondedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class RegistrationsService {
  constructor(private readonly dbService: DbService) {}

  /**
   * Step 1 of the lifecycle: Leader creates a solo or team registration with
   * `intendedTeamSize` (leader counted as 1). No teammate records are created
   * until invitations are accepted post-payment (or after zero-cost confirm).
   */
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
          allowMixedTeams: events.allowMixedTeams,
          feeInHousePaise: events.feeInHousePaise,
          feeOuthousePaise: events.feeOuthousePaise,
          minTeamSize: events.minTeamSize,
          maxTeamSize: events.maxTeamSize,
          capacity: events.capacity,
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

      if (event.capacity !== null) {
        throw new ConflictException(
          'Registration for events with a configured capacity limit is temporarily unavailable until atomic capacity enforcement is enabled',
        );
      }

      const [leader] = await tx
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          audienceType: users.audienceType,
          emailVerifiedAt: users.emailVerifiedAt,
        })
        .from(users)
        .where(eq(users.id, actor.id))
        .limit(1);

      if (!leader) {
        throw new NotFoundException('Authenticated participant account not found');
      }
      if (!leader.emailVerifiedAt) {
        throw new ForbiddenException(
          'Email verification is required before registering for an event',
        );
      }

      const isTeam = isTeamRegistrationType(event.registrationType);
      const intendedTeamSize = validateIntendedTeamSize(
        event,
        input.intendedTeamSize ?? 1,
      );

      // Pricing snapshot uses the leader's verified database audience.
      // For `allowMixedTeams: true`, this snapshot remains locked for v1.
      const amountPaise = calculateEventFeePaise({
        audience: leader.audienceType,
        registrationType: event.registrationType,
        feeInHousePaise: event.feeInHousePaise,
        feeOuthousePaise: event.feeOuthousePaise,
        teamMemberCount: intendedTeamSize,
      });

      const isZeroCost = amountPaise === 0;
      let isConfirmed = false;
      let isLocked = false;
      let paidSeatCount: number | null = null;
      let teamStatus: TeamStatus = 'pending_payment';

      if (event.registrationType === 'free_solo') {
        isConfirmed = true;
        isLocked = true;
        paidSeatCount = 1;
        teamStatus = 'complete';
      } else if (isTeam && isZeroCost) {
        isConfirmed = true;
        isLocked = true;
        paidSeatCount = intendedTeamSize;
        teamStatus = intendedTeamSize <= 1 ? 'complete' : 'forming';
      } else if (!isTeam && isZeroCost) {
        isConfirmed = true;
        isLocked = true;
        paidSeatCount = 1;
        teamStatus = 'complete';
      }

      const [created] = await tx
        .insert(registrations)
        .values({
          eventId: event.id,
          leaderId: leader.id,
          audienceType: leader.audienceType,
          teamName: isTeam ? (input.teamName?.trim() || null) : null,
          intendedTeamSize,
          paidSeatCount,
          teamStatus,
          amountPaise,
          paymentId: null,
          isLocked,
          isConfirmed,
        })
        .returning({
          id: registrations.id,
          eventId: registrations.eventId,
          leaderId: registrations.leaderId,
          audienceType: registrations.audienceType,
          teamName: registrations.teamName,
          intendedTeamSize: registrations.intendedTeamSize,
          paidSeatCount: registrations.paidSeatCount,
          teamStatus: registrations.teamStatus,
          amountPaise: registrations.amountPaise,
          paymentId: registrations.paymentId,
          isLocked: registrations.isLocked,
          isConfirmed: registrations.isConfirmed,
          createdAt: registrations.createdAt,
        });

      const normalizedLeaderEmail = normalizeEmail(leader.email);
      let leaderMember: RegistrationMemberRow;
      try {
        const [inserted] = await tx
          .insert(registrationMembers)
          .values({
            registrationId: created.id,
            eventId: event.id,
            userId: leader.id,
            name: leader.name,
            email: normalizedLeaderEmail,
            isLeader: true,
          })
          .returning({
            id: registrationMembers.id,
            registrationId: registrationMembers.registrationId,
            userId: registrationMembers.userId,
            name: registrationMembers.name,
            email: registrationMembers.email,
            isLeader: registrationMembers.isLeader,
          });
        leaderMember = inserted;
      } catch (err) {
        if (isUniqueViolationError(err)) {
          throw new ConflictException(
            'You are already registered for this event',
          );
        }
        throw err;
      }

      return serializeRegistration(
        {
          ...created,
          event,
        },
        [leaderMember],
        leader.id,
      );
    });
  }

  /**
   * Allows the team leader to update `teamName` and `intendedTeamSize` ONLY
   * before payment attachment or confirmation. Uses `SELECT ... FOR UPDATE`
   * and conditional `UPDATE` guards.
   */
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
          audienceType: registrations.audienceType,
          teamName: registrations.teamName,
          intendedTeamSize: registrations.intendedTeamSize,
          paidSeatCount: registrations.paidSeatCount,
          teamStatus: registrations.teamStatus,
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
            allowMixedTeams: events.allowMixedTeams,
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
        .for('update', { of: registrations })
        .limit(1);

      if (!existing) {
        throw new NotFoundException(`Registration "${registrationId}" not found`);
      }
      if (existing.leaderId !== actor.id) {
        throw new ForbiddenException(
          'Only the team leader can modify this team registration',
        );
      }
      if (existing.isLocked || existing.isConfirmed) {
        throw new ConflictException(
          'Team size and pricing are immutable after confirmation or locking',
        );
      }
      if (existing.paymentId !== null) {
        throw new ConflictException(
          'Cannot modify team registration while a payment record is attached',
        );
      }
      if (!isTeamRegistrationType(existing.event.registrationType)) {
        throw new BadRequestException(
          'Team updates are only available for team registration events',
        );
      }

      const nextIntendedTeamSize =
        input.intendedTeamSize !== undefined
          ? validateIntendedTeamSize(existing.event, input.intendedTeamSize)
          : existing.intendedTeamSize;

      const amountPaise = calculateEventFeePaise({
        audience: existing.audienceType,
        registrationType: existing.event.registrationType,
        feeInHousePaise: existing.event.feeInHousePaise,
        feeOuthousePaise: existing.event.feeOuthousePaise,
        teamMemberCount: nextIntendedTeamSize,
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
          intendedTeamSize: nextIntendedTeamSize,
          amountPaise,
        })
        .where(
          and(
            eq(registrations.id, registrationId),
            eq(registrations.leaderId, actor.id),
            eq(registrations.isLocked, false),
            eq(registrations.isConfirmed, false),
            isNull(registrations.paymentId),
          ),
        )
        .returning({
          id: registrations.id,
          eventId: registrations.eventId,
          leaderId: registrations.leaderId,
          audienceType: registrations.audienceType,
          teamName: registrations.teamName,
          intendedTeamSize: registrations.intendedTeamSize,
          paidSeatCount: registrations.paidSeatCount,
          teamStatus: registrations.teamStatus,
          amountPaise: registrations.amountPaise,
          paymentId: registrations.paymentId,
          isLocked: registrations.isLocked,
          isConfirmed: registrations.isConfirmed,
          createdAt: registrations.createdAt,
        });

      if (!updated) {
        throw new ConflictException(
          'Registration could not be updated due to a concurrent state change',
        );
      }

      const members = await tx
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

      return serializeRegistration(
        {
          ...updated,
          event: existing.event,
        },
        members,
        actor.id,
      );
    });
  }

  /**
   * INTERNAL PAYMENT VERIFICATION CONTRACT (do NOT expose directly as an HTTP route).
   *
   * Called ONLY by `PaymentsModule` after the payment record has been verified
   * in PostgreSQL:
   * - Locks the `registrations` row `FOR UPDATE`.
   * - Reads the actual `payments` row from PostgreSQL.
   * - Verifies `payment.status === 'verified'`.
   * - Verifies `payment.currency === 'INR'`.
   * - Verifies `payment.userId === registration.leaderId`.
   * - Verifies `payment.amountPaise === registration.amountPaise`.
   * - Rejects reuse if another registration already holds `payment.id`
   *   (both via pre-check and `registrations_payment_id_unique_idx` 23505 mapping).
   * - Sets `paymentId`, `paidSeatCount = intendedTeamSize`, `isConfirmed = true`,
   *   `isLocked = true`, and `teamStatus = 'forming'` or `'complete'`.
   *
   * SECURITY NOTE: The `registrations_payment_id_unique_idx` index only prevents
   * reusing a payment across multiple rows in `registrations`. `PaymentsModule`
   * MUST bind each payment record to its intended registration ID and payment
   * purpose (e.g., event registration vs. accommodation) so a payment cannot be
   * misapplied to the wrong registration or reused across payment-consuming modules.
   */
  async confirmVerifiedPayment(
    registrationId: string,
    paymentId: string,
  ): Promise<{
    registrationId: string;
    paymentId: string;
    paidSeatCount: number;
    filledSeatCount: number;
    teamStatus: TeamStatus;
  }> {
    return this.dbService.db.transaction(async (tx) => {
      const [reg] = await tx
        .select({
          id: registrations.id,
          leaderId: registrations.leaderId,
          intendedTeamSize: registrations.intendedTeamSize,
          paidSeatCount: registrations.paidSeatCount,
          teamStatus: registrations.teamStatus,
          amountPaise: registrations.amountPaise,
          paymentId: registrations.paymentId,
          isConfirmed: registrations.isConfirmed,
        })
        .from(registrations)
        .where(eq(registrations.id, registrationId))
        .for('update')
        .limit(1);

      if (!reg) {
        throw new NotFoundException(`Registration "${registrationId}" not found`);
      }

      const [payment] = await tx
        .select({
          id: payments.id,
          userId: payments.userId,
          status: payments.status,
          amountPaise: payments.amountPaise,
          currency: payments.currency,
        })
        .from(payments)
        .where(eq(payments.id, paymentId))
        .limit(1);

      if (!payment) {
        throw new NotFoundException(`Payment "${paymentId}" not found`);
      }
      if (payment.status !== 'verified') {
        throw new ConflictException(
          `Payment must be verified before confirming registration (status="${payment.status}")`,
        );
      }
      if (payment.currency !== 'INR') {
        throw new ConflictException(
          `Payment currency must be INR (got "${payment.currency}")`,
        );
      }
      if (payment.userId !== reg.leaderId) {
        throw new ForbiddenException(
          'Payment user does not match registration leader',
        );
      }
      if (payment.amountPaise !== reg.amountPaise) {
        throw new ConflictException(
          'Payment amount does not match authoritative registration amount',
        );
      }

      const existingMembers = await tx
        .select({ id: registrationMembers.id })
        .from(registrationMembers)
        .where(eq(registrationMembers.registrationId, reg.id));
      const filledSeatCount = existingMembers.length;

      // Idempotent success if already confirmed by the same payment
      if (reg.isConfirmed && reg.paymentId === payment.id && reg.paidSeatCount !== null) {
        return {
          registrationId: reg.id,
          paymentId: payment.id,
          paidSeatCount: reg.paidSeatCount,
          filledSeatCount,
          teamStatus: reg.teamStatus,
        };
      }

      if (reg.paymentId !== null && reg.paymentId !== payment.id) {
        throw new ConflictException(
          'Registration is already linked to a different payment record',
        );
      }

      const [otherWithPayment] = await tx
        .select({ id: registrations.id })
        .from(registrations)
        .where(
          and(
            eq(registrations.paymentId, payment.id),
            ne(registrations.id, reg.id),
          ),
        )
        .limit(1);
      if (otherWithPayment) {
        throw new ConflictException(
          'Payment record is already linked to another registration',
        );
      }

      const paidSeatCount = reg.intendedTeamSize;
      const nextTeamStatus = computeTeamStatus({
        isConfirmed: true,
        paidSeatCount,
        filledSeatCount,
        currentStatus: reg.teamStatus,
      });

      try {
        await tx
          .update(registrations)
          .set({
            paymentId: payment.id,
            paidSeatCount,
            isConfirmed: true,
            isLocked: true,
            teamStatus: nextTeamStatus,
          })
          .where(eq(registrations.id, reg.id));
      } catch (err) {
        if (
          isConstraintUniqueViolation(err, 'registrations_payment_id_unique_idx')
        ) {
          throw new ConflictException(
            'Payment record is already linked to another registration',
          );
        }
        throw err;
      }

      return {
        registrationId: reg.id,
        paymentId: payment.id,
        paidSeatCount,
        filledSeatCount,
        teamStatus: nextTeamStatus,
      };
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
        audienceType: registrations.audienceType,
        teamName: registrations.teamName,
        intendedTeamSize: registrations.intendedTeamSize,
        paidSeatCount: registrations.paidSeatCount,
        teamStatus: registrations.teamStatus,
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
          allowMixedTeams: events.allowMixedTeams,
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

    if (rows.length === 0) return [];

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
        audienceType: registrations.audienceType,
        teamName: registrations.teamName,
        intendedTeamSize: registrations.intendedTeamSize,
        paidSeatCount: registrations.paidSeatCount,
        teamStatus: registrations.teamStatus,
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
          allowMixedTeams: events.allowMixedTeams,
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
      members.some(
        (member) => member.userId !== null && member.userId === actor.id,
      );

    if (!isAuthorized) {
      throw new ForbiddenException('You do not have access to this registration');
    }

    return serializeRegistration(row, members, actor.id);
  }

  /**
   * Leader creates a single-use targeted invitation after payment is verified
   * (or zero-cost team registration is confirmed).
   */
  async createInvitation(
    actor: RequestUser,
    registrationId: string,
    input: CreateInvitationInput,
    now: Date = new Date(),
  ): Promise<CreateInvitationResponse> {
    const invitedEmail = normalizeEmail(input.invitedEmail);

    return this.dbService.db.transaction(async (tx) => {
      const [reg] = await tx
        .select({
          id: registrations.id,
          eventId: registrations.eventId,
          leaderId: registrations.leaderId,
          paidSeatCount: registrations.paidSeatCount,
          teamStatus: registrations.teamStatus,
          amountPaise: registrations.amountPaise,
          paymentId: registrations.paymentId,
          isConfirmed: registrations.isConfirmed,
        })
        .from(registrations)
        .where(eq(registrations.id, registrationId))
        .for('update')
        .limit(1);

      if (!reg) {
        throw new NotFoundException(`Registration "${registrationId}" not found`);
      }
      if (reg.leaderId !== actor.id) {
        throw new ForbiddenException(
          'Only the team leader can send invitations for this team',
        );
      }

      // Verify payment authority from actual `payments` table (unless valid zero-cost confirmed team)
      const isValidZeroCost = reg.isConfirmed && reg.amountPaise === 0;
      if (!isValidZeroCost) {
        if (!reg.paymentId) {
          throw new ConflictException(
            'Invitations are available only after verified payment',
          );
        }
        const [payment] = await tx
          .select({ status: payments.status })
          .from(payments)
          .where(eq(payments.id, reg.paymentId))
          .limit(1);
        if (!payment || payment.status !== 'verified') {
          throw new ConflictException(
            'Invitations are available only after verified payment',
          );
        }
      }

      if (reg.paidSeatCount === null || reg.teamStatus !== 'forming') {
        throw new ConflictException(
          'This registration is not accepting new invitations',
        );
      }

      // Mark expired pending invites for this registration so they stop reserving seats
      await tx
        .update(teamInvitations)
        .set({ status: 'expired' })
        .where(
          and(
            eq(teamInvitations.registrationId, reg.id),
            eq(teamInvitations.status, 'pending'),
            lte(teamInvitations.expiresAt, now),
          ),
        );

      const members = await tx
        .select({ email: registrationMembers.email })
        .from(registrationMembers)
        .where(eq(registrationMembers.registrationId, reg.id));

      if (members.some((m) => normalizeEmail(m.email) === invitedEmail)) {
        throw new ConflictException(
          'That email address already belongs to this team',
        );
      }

      const pendingInvites = await tx
        .select({ id: teamInvitations.id })
        .from(teamInvitations)
        .where(
          and(
            eq(teamInvitations.registrationId, reg.id),
            eq(teamInvitations.status, 'pending'),
          ),
        );

      if (members.length + pendingInvites.length >= reg.paidSeatCount) {
        throw new ConflictException(
          'No remaining paid seats available for new invitations',
        );
      }

      const rawToken = generateInviteToken();
      const tokenHash = hashInviteToken(rawToken);
      const expiresAt = computeInviteExpiry(now);

      let created;
      try {
        [created] = await tx
          .insert(teamInvitations)
          .values({
            registrationId: reg.id,
            eventId: reg.eventId,
            invitedByUserId: actor.id,
            invitedEmail,
            tokenHash,
            status: 'pending',
            expiresAt,
          })
          .returning({
            id: teamInvitations.id,
            registrationId: teamInvitations.registrationId,
            eventId: teamInvitations.eventId,
            invitedEmail: teamInvitations.invitedEmail,
            status: teamInvitations.status,
            expiresAt: teamInvitations.expiresAt,
            respondedAt: teamInvitations.respondedAt,
            createdAt: teamInvitations.createdAt,
          });
      } catch (err) {
        if (isUniqueViolationError(err)) {
          throw new ConflictException(
            'A pending invitation already exists for that email address',
          );
        }
        throw err;
      }

      return {
        ...serializeInvitationSummary(created),
        inviteToken: rawToken,
        invitePath: `/invitations/${rawToken}`,
      };
    });
  }

  async listInvitations(
    actor: RequestUser,
    registrationId: string,
    now: Date = new Date(),
  ): Promise<InvitationSummary[]> {
    const [reg] = await this.dbService.db
      .select({ leaderId: registrations.leaderId })
      .from(registrations)
      .where(eq(registrations.id, registrationId))
      .limit(1);

    if (!reg) {
      throw new NotFoundException(`Registration "${registrationId}" not found`);
    }
    if (reg.leaderId !== actor.id) {
      throw new ForbiddenException(
        'Only the team leader can view invitations for this team',
      );
    }

    const rows = await this.dbService.db
      .select({
        id: teamInvitations.id,
        registrationId: teamInvitations.registrationId,
        eventId: teamInvitations.eventId,
        invitedEmail: teamInvitations.invitedEmail,
        status: teamInvitations.status,
        expiresAt: teamInvitations.expiresAt,
        respondedAt: teamInvitations.respondedAt,
        createdAt: teamInvitations.createdAt,
      })
      .from(teamInvitations)
      .where(eq(teamInvitations.registrationId, registrationId))
      .orderBy(desc(teamInvitations.createdAt));

    return rows.map((row) =>
      serializeInvitationSummary({
        ...row,
        status:
          row.status === 'pending' && row.expiresAt.getTime() <= now.getTime()
            ? 'expired'
            : row.status,
      }),
    );
  }

  async revokeInvitation(
    actor: RequestUser,
    registrationId: string,
    inviteId: string,
    now: Date = new Date(),
  ): Promise<InvitationSummary> {
    return this.dbService.db.transaction(async (tx) => {
      const [reg] = await tx
        .select({ id: registrations.id, leaderId: registrations.leaderId })
        .from(registrations)
        .where(eq(registrations.id, registrationId))
        .for('update')
        .limit(1);

      if (!reg) {
        throw new NotFoundException(`Registration "${registrationId}" not found`);
      }
      if (reg.leaderId !== actor.id) {
        throw new ForbiddenException(
          'Only the team leader can revoke invitations for this team',
        );
      }

      const [invite] = await tx
        .select({
          id: teamInvitations.id,
          status: teamInvitations.status,
        })
        .from(teamInvitations)
        .where(
          and(
            eq(teamInvitations.id, inviteId),
            eq(teamInvitations.registrationId, registrationId),
          ),
        )
        .for('update')
        .limit(1);

      if (!invite) {
        throw new NotFoundException('Invitation not found');
      }
      if (invite.status !== 'pending') {
        throw new ConflictException('Only pending invitations can be revoked');
      }

      const [updated] = await tx
        .update(teamInvitations)
        .set({ status: 'revoked', respondedAt: now })
        .where(eq(teamInvitations.id, inviteId))
        .returning({
          id: teamInvitations.id,
          registrationId: teamInvitations.registrationId,
          eventId: teamInvitations.eventId,
          invitedEmail: teamInvitations.invitedEmail,
          status: teamInvitations.status,
          expiresAt: teamInvitations.expiresAt,
          respondedAt: teamInvitations.respondedAt,
          createdAt: teamInvitations.createdAt,
        });

      return serializeInvitationSummary(updated);
    });
  }

  async previewInvitation(
    _actor: RequestUser,
    rawToken: string,
    now: Date = new Date(),
  ): Promise<InvitationPreview> {
    const tokenHash = hashInviteToken(rawToken);
    const [row] = await this.dbService.db
      .select({
        status: teamInvitations.status,
        expiresAt: teamInvitations.expiresAt,
        registrationId: teamInvitations.registrationId,
        teamName: registrations.teamName,
        paidSeatCount: registrations.paidSeatCount,
        teamStatus: registrations.teamStatus,
        leaderName: users.name,
        event: {
          id: events.id,
          slug: events.slug,
          title: events.title,
          tier: events.tier,
          category: events.category,
          registrationType: events.registrationType,
          allowMixedTeams: events.allowMixedTeams,
          venueName: events.venueName,
          startsAt: events.startsAt,
        },
      })
      .from(teamInvitations)
      .innerJoin(
        registrations,
        eq(teamInvitations.registrationId, registrations.id),
      )
      .innerJoin(events, eq(registrations.eventId, events.id))
      .innerJoin(users, eq(registrations.leaderId, users.id))
      .where(eq(teamInvitations.tokenHash, tokenHash))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Invitation not found');
    }

    const members = await this.dbService.db
      .select({ id: registrationMembers.id })
      .from(registrationMembers)
      .where(eq(registrationMembers.registrationId, row.registrationId));

    const effectiveStatus =
      row.status === 'pending' && row.expiresAt.getTime() <= now.getTime()
        ? 'expired'
        : row.status;

    return {
      status: effectiveStatus,
      expiresAt: row.expiresAt.toISOString(),
      teamName: row.teamName,
      leaderName: row.leaderName,
      filledSeatCount: members.length,
      paidSeatCount: row.paidSeatCount,
      teamStatus: row.teamStatus,
      event: {
        ...row.event,
        startsAt: row.event.startsAt ? row.event.startsAt.toISOString() : null,
      },
    };
  }

  /**
   * Accepts a targeted invitation inside one transaction with consistent lock
   * ordering: lock `registrations` FIRST, then `team_invitations`.
   */
  async acceptInvitation(
    actor: RequestUser,
    rawToken: string,
    now: Date = new Date(),
  ): Promise<InvitationActionResponse> {
    const tokenHash = hashInviteToken(rawToken);

    return this.dbService.db.transaction(async (tx) => {
      const [dbUser] = await tx
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          audienceType: users.audienceType,
          emailVerifiedAt: users.emailVerifiedAt,
        })
        .from(users)
        .where(eq(users.id, actor.id))
        .limit(1);

      if (!dbUser) {
        throw new NotFoundException('Authenticated participant account not found');
      }
      if (!dbUser.emailVerifiedAt) {
        throw new ForbiddenException(
          'Email verification is required to accept a team invitation',
        );
      }

      // Resolve registrationId first so lock order is ALWAYS registrations -> team_invitations
      const [inviteRef] = await tx
        .select({
          id: teamInvitations.id,
          registrationId: teamInvitations.registrationId,
        })
        .from(teamInvitations)
        .where(eq(teamInvitations.tokenHash, tokenHash))
        .limit(1);

      if (!inviteRef) {
        throw new NotFoundException('Invitation not found');
      }

      const [reg] = await tx
        .select({
          id: registrations.id,
          eventId: registrations.eventId,
          audienceType: registrations.audienceType,
          paidSeatCount: registrations.paidSeatCount,
          teamStatus: registrations.teamStatus,
          amountPaise: registrations.amountPaise,
          paymentId: registrations.paymentId,
          isConfirmed: registrations.isConfirmed,
          allowMixedTeams: events.allowMixedTeams,
        })
        .from(registrations)
        .innerJoin(events, eq(registrations.eventId, events.id))
        .where(eq(registrations.id, inviteRef.registrationId))
        .for('update', { of: registrations })
        .limit(1);

      if (!reg) {
        throw new NotFoundException('Registration not found');
      }

      const [invite] = await tx
        .select({
          id: teamInvitations.id,
          invitedEmail: teamInvitations.invitedEmail,
          status: teamInvitations.status,
          expiresAt: teamInvitations.expiresAt,
        })
        .from(teamInvitations)
        .where(eq(teamInvitations.id, inviteRef.id))
        .for('update')
        .limit(1);

      if (!invite) {
        throw new NotFoundException('Invitation not found');
      }
      if (invite.status !== 'pending') {
        throw new ConflictException(
          `Invitation is no longer active (status="${invite.status}")`,
        );
      }
      if (invite.expiresAt.getTime() <= now.getTime()) {
        await tx
          .update(teamInvitations)
          .set({ status: 'expired' })
          .where(eq(teamInvitations.id, invite.id));
        throw new ConflictException('Invitation has expired');
      }

      const userEmail = normalizeEmail(dbUser.email);
      if (userEmail !== normalizeEmail(invite.invitedEmail)) {
        throw new ForbiddenException(
          'This invitation was issued to a different email address',
        );
      }

      if (!reg.allowMixedTeams && dbUser.audienceType !== reg.audienceType) {
        throw new ForbiddenException(
          'Mixed In-House and Outhouse teams are not allowed for this event',
        );
      }

      // Check authoritative payment status or valid zero-cost confirmed registration
      const isValidZeroCost = reg.isConfirmed && reg.amountPaise === 0;
      if (!isValidZeroCost) {
        if (!reg.paymentId) {
          throw new ConflictException('Team payment has not been verified');
        }
        const [payment] = await tx
          .select({ status: payments.status })
          .from(payments)
          .where(eq(payments.id, reg.paymentId))
          .limit(1);
        if (!payment || payment.status !== 'verified') {
          throw new ConflictException('Team payment has not been verified');
        }
      }

      if (reg.paidSeatCount === null || reg.teamStatus === 'cancelled') {
        throw new ConflictException('This registration is not accepting members');
      }

      const existingMembers = await tx
        .select({ id: registrationMembers.id })
        .from(registrationMembers)
        .where(eq(registrationMembers.registrationId, reg.id));

      if (existingMembers.length >= reg.paidSeatCount) {
        throw new ConflictException('All paid seats for this team are filled');
      }

      try {
        await tx.insert(registrationMembers).values({
          registrationId: reg.id,
          eventId: reg.eventId,
          userId: dbUser.id,
          name: dbUser.name,
          email: userEmail,
          isLeader: false,
        });
      } catch (err) {
        if (isUniqueViolationError(err)) {
          throw new ConflictException(
            'You are already registered for this event',
          );
        }
        throw err;
      }

      const filledSeatCount = existingMembers.length + 1;
      const nextTeamStatus = computeTeamStatus({
        isConfirmed: true,
        paidSeatCount: reg.paidSeatCount,
        filledSeatCount,
        currentStatus: reg.teamStatus,
      });

      await tx
        .update(teamInvitations)
        .set({
          status: 'accepted',
          acceptedByUserId: dbUser.id,
          respondedAt: now,
        })
        .where(eq(teamInvitations.id, invite.id));

      await tx
        .update(registrations)
        .set({ teamStatus: nextTeamStatus })
        .where(eq(registrations.id, reg.id));

      return {
        status: 'accepted',
        respondedAt: now.toISOString(),
        registrationId: reg.id,
        teamStatus: nextTeamStatus,
        filledSeatCount,
        paidSeatCount: reg.paidSeatCount,
      };
    });
  }

  async rejectInvitation(
    actor: RequestUser,
    rawToken: string,
    now: Date = new Date(),
  ): Promise<InvitationActionResponse> {
    const tokenHash = hashInviteToken(rawToken);

    return this.dbService.db.transaction(async (tx) => {
      const [dbUser] = await tx
        .select({ email: users.email, emailVerifiedAt: users.emailVerifiedAt })
        .from(users)
        .where(eq(users.id, actor.id))
        .limit(1);

      if (!dbUser || !dbUser.emailVerifiedAt) {
        throw new ForbiddenException(
          'Verified participant email is required to reject an invitation',
        );
      }

      const [invite] = await tx
        .select({
          id: teamInvitations.id,
          invitedEmail: teamInvitations.invitedEmail,
          status: teamInvitations.status,
          expiresAt: teamInvitations.expiresAt,
        })
        .from(teamInvitations)
        .where(eq(teamInvitations.tokenHash, tokenHash))
        .for('update')
        .limit(1);

      if (!invite) {
        throw new NotFoundException('Invitation not found');
      }
      if (normalizeEmail(dbUser.email) !== normalizeEmail(invite.invitedEmail)) {
        throw new ForbiddenException(
          'This invitation was issued to a different email address',
        );
      }
      if (invite.status !== 'pending') {
        throw new ConflictException(
          `Invitation is no longer active (status="${invite.status}")`,
        );
      }
      if (invite.expiresAt.getTime() <= now.getTime()) {
        await tx
          .update(teamInvitations)
          .set({ status: 'expired' })
          .where(eq(teamInvitations.id, invite.id));
        throw new ConflictException('Invitation has expired');
      }

      await tx
        .update(teamInvitations)
        .set({ status: 'rejected', respondedAt: now })
        .where(eq(teamInvitations.id, invite.id));

      return {
        status: 'rejected',
        respondedAt: now.toISOString(),
      };
    });
  }

  /**
   * Explicit expiration method intended to be scheduled by BullMQ/worker later.
   * Marks overdue `pending` invitations as `expired`.
   */
  async expirePendingInvitations(
    now: Date = new Date(),
  ): Promise<{ expiredCount: number }> {
    const expired = await this.dbService.db
      .update(teamInvitations)
      .set({ status: 'expired' })
      .where(
        and(
          eq(teamInvitations.status, 'pending'),
          lte(teamInvitations.expiresAt, now),
        ),
      )
      .returning({ id: teamInvitations.id });

    return { expiredCount: expired.length };
  }
}
