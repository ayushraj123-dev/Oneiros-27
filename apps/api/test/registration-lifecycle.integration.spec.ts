import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import {
  createDb,
  events,
  payments,
  registrationMembers,
  registrations,
  teamInvitations,
  users,
  type Database,
} from '@oneiros/db';
import { eq, inArray } from 'drizzle-orm';
import type { Pool } from 'pg';
import type { RequestUser } from '../src/common/guards/roles.guard';
import type { DbService } from '../src/modules/infra/db.service';
import { hashInviteToken } from '../src/modules/registrations/registration-tokens';
import { RegistrationsService } from '../src/modules/registrations/registrations.service';

const apiEnvPath = resolve(process.cwd(), 'apps/api/.env');
if (existsSync(apiEnvPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(apiEnvPath);
}

const DATABASE_URL = process.env.DATABASE_URL ?? '';

function assertLocalDb(rawUrl: string): void {
  assert.ok(rawUrl, 'DATABASE_URL must be configured for integration tests');
  const host = new URL(rawUrl).hostname;
  assert.ok(
    host === 'localhost' || host === '127.0.0.1',
    `Refusing to run integration tests against non-local host: ${host}`,
  );
}

describe('Registration Lifecycle — Real PostgreSQL Integration Tests', () => {
  const runId = randomUUID().slice(0, 8);
  const userIds: string[] = [];
  const eventIds: string[] = [];
  const paymentIds: string[] = [];
  const regIds: string[] = [];

  let db: Database;
  let pool: Pool;
  let service: RegistrationsService;

  let leaderIn: RequestUser;
  let memberInA: RequestUser;
  let memberInB: RequestUser;
  let memberOut: RequestUser;
  let unverifiedIn: RequestUser;

  let freeSoloEventId: string;
  let paidTeamEventId: string;
  let zeroTeamEventId: string;
  let mixedTeamEventId: string;

  async function makeUser(opts: {
    label: string;
    audienceType: 'in_house' | 'outhouse';
    verified?: boolean;
  }): Promise<RequestUser> {
    const id = randomUUID();
    const email = `lc-${opts.label}-${runId}@example.invalid`;
    await db.insert(users).values({
      id,
      name: `LC ${opts.label} ${runId}`,
      email,
      audienceType: opts.audienceType,
      role: 'participant',
      emailVerifiedAt: opts.verified === false ? null : new Date(),
    });
    userIds.push(id);
    return { id, email, role: 'participant', audienceType: opts.audienceType };
  }

  before(async () => {
    assertLocalDb(DATABASE_URL);
    const created = createDb(DATABASE_URL);
    db = created.db;
    pool = created.pool;
    service = new RegistrationsService({ db } as unknown as DbService);

    leaderIn = await makeUser({ label: 'leader', audienceType: 'in_house' });
    memberInA = await makeUser({ label: 'mem-a', audienceType: 'in_house' });
    memberInB = await makeUser({ label: 'mem-b', audienceType: 'in_house' });
    memberOut = await makeUser({ label: 'mem-out', audienceType: 'outhouse' });
    unverifiedIn = await makeUser({
      label: 'unver',
      audienceType: 'in_house',
      verified: false,
    });

    freeSoloEventId = randomUUID();
    paidTeamEventId = randomUUID();
    zeroTeamEventId = randomUUID();
    mixedTeamEventId = randomUUID();

    await db.insert(events).values([
      {
        id: freeSoloEventId,
        slug: `lc-free-solo-${runId}`,
        title: `LC Free Solo ${runId}`,
        tier: 'minor',
        category: 'other',
        registrationType: 'free_solo',
        feeInHousePaise: 0,
        feeOuthousePaise: 0,
        minTeamSize: 1,
        maxTeamSize: 1,
        allowMixedTeams: false,
        isPublished: true,
      },
      {
        id: paidTeamEventId,
        slug: `lc-paid-team-${runId}`,
        title: `LC Paid Team ${runId}`,
        tier: 'major',
        category: 'technical',
        registrationType: 'per_user_team',
        feeInHousePaise: 15000,
        feeOuthousePaise: 30000,
        minTeamSize: 2,
        maxTeamSize: 4,
        allowMixedTeams: false,
        isPublished: true,
      },
      {
        id: zeroTeamEventId,
        slug: `lc-zero-team-${runId}`,
        title: `LC Zero Team ${runId}`,
        tier: 'minor',
        category: 'cultural',
        registrationType: 'flat_fee_team',
        feeInHousePaise: 0,
        feeOuthousePaise: 20000,
        minTeamSize: 2,
        maxTeamSize: 3,
        allowMixedTeams: false,
        isPublished: true,
      },
      {
        id: mixedTeamEventId,
        slug: `lc-mixed-team-${runId}`,
        title: `LC Mixed Team ${runId}`,
        tier: 'minor',
        category: 'technical',
        registrationType: 'flat_fee_team',
        feeInHousePaise: 0,
        feeOuthousePaise: 10000,
        minTeamSize: 2,
        maxTeamSize: 3,
        allowMixedTeams: true,
        isPublished: true,
      },
    ]);

    eventIds.push(
      freeSoloEventId,
      paidTeamEventId,
      zeroTeamEventId,
      mixedTeamEventId,
    );
  });

  after(async () => {
    try {
      if (regIds.length > 0) {
        await db
          .delete(teamInvitations)
          .where(inArray(teamInvitations.registrationId, regIds));
        await db
          .delete(registrationMembers)
          .where(inArray(registrationMembers.registrationId, regIds));
        await db.delete(registrations).where(inArray(registrations.id, regIds));
      }
      if (paymentIds.length > 0) {
        await db.delete(payments).where(inArray(payments.id, paymentIds));
      }
      if (eventIds.length > 0) {
        await db.delete(events).where(inArray(events.id, eventIds));
      }
      if (userIds.length > 0) {
        await db.delete(users).where(inArray(users.id, userIds));
      }
    } finally {
      if (pool) await pool.end();
    }
  });

  it('free_solo is immediately complete and rejects unverified emails', async () => {
    await assert.rejects(
      () =>
        service.create(unverifiedIn, {
          eventId: freeSoloEventId,
          intendedTeamSize: 1,
        }),
      ForbiddenException,
    );

    const reg = await service.create(leaderIn, {
      eventId: freeSoloEventId,
      intendedTeamSize: 1,
    });
    regIds.push(reg.id);

    assert.equal(reg.teamStatus, 'complete');
    assert.equal(reg.isConfirmed, true);
    assert.equal(reg.paidSeatCount, 1);
    assert.equal(reg.filledSeatCount, 1);
    assert.equal(reg.amountPaise, 0);
  });

  it('zero-cost team starts in forming and supports invite accept to complete', async () => {
    const reg = await service.create(leaderIn, {
      eventId: zeroTeamEventId,
      teamName: 'Zero Team',
      intendedTeamSize: 2,
    });
    regIds.push(reg.id);

    assert.equal(reg.amountPaise, 0);
    assert.equal(reg.isConfirmed, true);
    assert.equal(reg.isLocked, true);
    assert.equal(reg.paidSeatCount, 2);
    assert.equal(reg.teamStatus, 'forming');

    // Non-mixed event rejects outhouse invite acceptance
    const outInvite = await service.createInvitation(leaderIn, reg.id, {
      invitedEmail: memberOut.email,
    });
    assert.ok(outInvite.inviteToken);
    assert.equal('tokenHash' in outInvite, false);

    // Token in DB must be hashed, never raw
    const [stored] = await db
      .select({ tokenHash: teamInvitations.tokenHash })
      .from(teamInvitations)
      .where(eq(teamInvitations.id, outInvite.id));
    assert.equal(stored?.tokenHash, hashInviteToken(outInvite.inviteToken));

    await assert.rejects(
      () => service.acceptInvitation(memberOut, outInvite.inviteToken),
      ForbiddenException,
    );

    // Over-invitation prevented (1 filled + 1 pending == 2 paidSeatCount)
    await assert.rejects(
      () =>
        service.createInvitation(leaderIn, reg.id, {
          invitedEmail: memberInA.email,
        }),
      ConflictException,
    );

    // Revoking frees the seat
    const revoked = await service.revokeInvitation(
      leaderIn,
      reg.id,
      outInvite.id,
    );
    assert.equal(revoked.status, 'revoked');

    // Invite in-house member -> accept -> team becomes complete
    const inInvite = await service.createInvitation(leaderIn, reg.id, {
      invitedEmail: memberInA.email,
    });
    const accepted = await service.acceptInvitation(
      memberInA,
      inInvite.inviteToken,
    );
    assert.equal(accepted.status, 'accepted');
    assert.equal(accepted.teamStatus, 'complete');
    assert.equal(accepted.filledSeatCount, 2);
    assert.equal(accepted.paidSeatCount, 2);
  });

  it('enforces payment verification contract (pending, user mismatch, amount mismatch, valid)', async () => {
    const reg = await service.create(leaderIn, {
      eventId: paidTeamEventId,
      teamName: 'Paid Team',
      intendedTeamSize: 2,
    });
    regIds.push(reg.id);

    assert.equal(reg.amountPaise, 30000); // 2 * 15000
    assert.equal(reg.teamStatus, 'pending_payment');
    assert.equal(reg.paidSeatCount, null);

    // Invites blocked before payment
    await assert.rejects(
      () =>
        service.createInvitation(leaderIn, reg.id, {
          invitedEmail: memberInA.email,
        }),
      ConflictException,
    );

    // Leader can update intendedTeamSize before payment (3 * 15000 = 45000)
    const resized = await service.updateTeam(leaderIn, reg.id, {
      intendedTeamSize: 3,
      teamName: 'Paid Team Resized',
    });
    assert.equal(resized.intendedTeamSize, 3);
    assert.equal(resized.amountPaise, 45000);

    // 1. Pending payment rejected
    const pendingPayId = randomUUID();
    await db.insert(payments).values({
      id: pendingPayId,
      userId: leaderIn.id,
      method: 'ccavenue',
      status: 'pending',
      amountPaise: 45000,
    });
    paymentIds.push(pendingPayId);
    await assert.rejects(
      () => service.confirmVerifiedPayment(reg.id, pendingPayId),
      ConflictException,
    );

    // 2. Wrong user rejected
    const wrongUserPayId = randomUUID();
    await db.insert(payments).values({
      id: wrongUserPayId,
      userId: memberInA.id,
      method: 'ccavenue',
      status: 'verified',
      amountPaise: 45000,
    });
    paymentIds.push(wrongUserPayId);
    await assert.rejects(
      () => service.confirmVerifiedPayment(reg.id, wrongUserPayId),
      ForbiddenException,
    );

    // 3. Wrong amount rejected
    const wrongAmtPayId = randomUUID();
    await db.insert(payments).values({
      id: wrongAmtPayId,
      userId: leaderIn.id,
      method: 'ccavenue',
      status: 'verified',
      amountPaise: 30000,
    });
    paymentIds.push(wrongAmtPayId);
    await assert.rejects(
      () => service.confirmVerifiedPayment(reg.id, wrongAmtPayId),
      ConflictException,
    );

    // 4. Valid verified payment confirms, locks, sets paidSeatCount = 3, teamStatus = forming
    const validPayId = randomUUID();
    await db.insert(payments).values({
      id: validPayId,
      userId: leaderIn.id,
      method: 'ccavenue',
      status: 'verified',
      amountPaise: 45000,
    });
    paymentIds.push(validPayId);

    const confirmed = await service.confirmVerifiedPayment(reg.id, validPayId);
    assert.equal(confirmed.paidSeatCount, 3);
    assert.equal(confirmed.filledSeatCount, 1);
    assert.equal(confirmed.teamStatus, 'forming');

    // Post-payment updateTeam is blocked
    await assert.rejects(
      () => service.updateTeam(leaderIn, reg.id, { intendedTeamSize: 4 }),
      ConflictException,
    );

    // Duplicate event participation blocked at DB level
    await assert.rejects(
      () =>
        service.create(leaderIn, {
          eventId: paidTeamEventId,
          intendedTeamSize: 2,
        }),
      ConflictException,
    );
  });

  it('serializes two concurrent attempts to accept the last paid seat', async () => {
    const reg = await service.create(leaderIn, {
      eventId: mixedTeamEventId,
      teamName: 'Last Seat Race',
      intendedTeamSize: 2, // 1 leader + 1 open seat
    });
    regIds.push(reg.id);

    // Temporarily raise both intendedTeamSize and paidSeatCount to 3 (respecting CHECK constraint)
    // to issue 2 pending invites, then clamp both back to 2 to simulate a last-seat race.
    const inviteA = await service.createInvitation(leaderIn, reg.id, {
      invitedEmail: memberInA.email,
    });
    await db
      .update(registrations)
      .set({ intendedTeamSize: 3, paidSeatCount: 3 })
      .where(eq(registrations.id, reg.id));
    const inviteB = await service.createInvitation(leaderIn, reg.id, {
      invitedEmail: memberInB.email,
    });
    await db
      .update(registrations)
      .set({ intendedTeamSize: 2, paidSeatCount: 2 })
      .where(eq(registrations.id, reg.id));

    const results = await Promise.allSettled([
      service.acceptInvitation(memberInA, inviteA.inviteToken),
      service.acceptInvitation(memberInB, inviteB.inviteToken),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
    assert.ok(rejected[0]!.reason instanceof ConflictException);

    const members = await db
      .select({ id: registrationMembers.id })
      .from(registrationMembers)
      .where(eq(registrationMembers.registrationId, reg.id));
    assert.equal(members.length, 2);

    const [finalReg] = await db
      .select({ teamStatus: registrations.teamStatus })
      .from(registrations)
      .where(eq(registrations.id, reg.id));
    assert.equal(finalReg?.teamStatus, 'complete');
  });

  it('enforces payment reuse prevention, confirmation idempotency, paid_solo, flat_fee_team, and rollback', async () => {
    const paidSoloEventId = randomUUID();
    const flatTeamEventId = randomUUID();
    await db.insert(events).values([
      {
        id: paidSoloEventId,
        slug: `lc-paid-solo-${runId}`,
        title: `LC Paid Solo ${runId}`,
        tier: 'minor',
        category: 'other',
        registrationType: 'paid_solo',
        feeInHousePaise: 5000,
        feeOuthousePaise: 10000,
        minTeamSize: 1,
        maxTeamSize: 1,
        allowMixedTeams: false,
        isPublished: true,
      },
      {
        id: flatTeamEventId,
        slug: `lc-flat-team-${runId}`,
        title: `LC Flat Team ${runId}`,
        tier: 'major',
        category: 'cultural',
        registrationType: 'flat_fee_team',
        feeInHousePaise: 40000,
        feeOuthousePaise: 80000,
        minTeamSize: 2,
        maxTeamSize: 5,
        allowMixedTeams: false,
        isPublished: true,
      },
    ]);
    eventIds.push(paidSoloEventId, flatTeamEventId);

    // paid_solo starts pending_payment and confirms to complete
    const soloReg = await service.create(leaderIn, {
      eventId: paidSoloEventId,
      intendedTeamSize: 1,
    });
    regIds.push(soloReg.id);
    assert.equal(soloReg.amountPaise, 5000);
    assert.equal(soloReg.teamStatus, 'pending_payment');

    const soloPayId = randomUUID();
    await db.insert(payments).values({
      id: soloPayId,
      userId: leaderIn.id,
      method: 'ccavenue',
      status: 'verified',
      amountPaise: 5000,
    });
    paymentIds.push(soloPayId);

    const firstConfirm = await service.confirmVerifiedPayment(
      soloReg.id,
      soloPayId,
    );
    assert.equal(firstConfirm.teamStatus, 'complete');
    assert.equal(firstConfirm.paidSeatCount, 1);

    // Idempotent repeat confirmation with same paymentId
    const secondConfirm = await service.confirmVerifiedPayment(
      soloReg.id,
      soloPayId,
    );
    assert.equal(secondConfirm.paymentId, soloPayId);
    assert.equal(secondConfirm.teamStatus, 'complete');

    // Different paymentId on already-confirmed registration is rejected
    const otherPayId = randomUUID();
    await db.insert(payments).values({
      id: otherPayId,
      userId: leaderIn.id,
      method: 'ccavenue',
      status: 'verified',
      amountPaise: 5000,
    });
    paymentIds.push(otherPayId);
    await assert.rejects(
      () => service.confirmVerifiedPayment(soloReg.id, otherPayId),
      ConflictException,
    );

    // Reusing soloPayId on a DIFFERENT registration with matching amount is rejected
    const secondSoloReg = await service.create(memberInA, {
      eventId: paidSoloEventId,
      intendedTeamSize: 1,
    });
    regIds.push(secondSoloReg.id);
    // Insert a payment owned by memberInA? No, soloPayId belongs to leaderIn (ForbiddenException).
    // Test cross-registration reuse with a second registration led by leaderIn on flatTeamEventId
    //? Use another paid_solo event for leaderIn with the exact same fee.
    const paidSoloEvent2Id = randomUUID();
    await db.insert(events).values({
      id: paidSoloEvent2Id,
      slug: `lc-paid-solo-2-${runId}`,
      title: `LC Paid Solo 2 ${runId}`,
      tier: 'minor',
      category: 'other',
      registrationType: 'paid_solo',
      feeInHousePaise: 5000,
      feeOuthousePaise: 10000,
      minTeamSize: 1,
      maxTeamSize: 1,
      allowMixedTeams: false,
      isPublished: true,
    });
    eventIds.push(paidSoloEvent2Id);

    const dupPayTargetReg = await service.create(leaderIn, {
      eventId: paidSoloEvent2Id,
      intendedTeamSize: 1,
    });
    regIds.push(dupPayTargetReg.id);
    await assert.rejects(
      () => service.confirmVerifiedPayment(dupPayTargetReg.id, soloPayId),
      ConflictException,
    );

    // flat_fee_team charges one fixed fee regardless of intendedTeamSize
    const flatReg = await service.create(leaderIn, {
      eventId: flatTeamEventId,
      teamName: 'Flat Crew',
      intendedTeamSize: 2,
    });
    regIds.push(flatReg.id);
    assert.equal(flatReg.amountPaise, 40000);
    const flatResized = await service.updateTeam(leaderIn, flatReg.id, {
      intendedTeamSize: 5,
    });
    assert.equal(flatResized.amountPaise, 40000);

    // Duplicate registration attempt rolls back completely (no orphaned registration row)
    const beforeCountRows = await db
      .select({ id: registrations.id })
      .from(registrations)
      .where(eq(registrations.eventId, flatTeamEventId));
    await assert.rejects(
      () =>
        service.create(leaderIn, {
          eventId: flatTeamEventId,
          teamName: 'Orphan Attempt',
          intendedTeamSize: 2,
        }),
      ConflictException,
    );
    const afterCountRows = await db
      .select({ id: registrations.id })
      .from(registrations)
      .where(eq(registrations.eventId, flatTeamEventId));
    assert.equal(afterCountRows.length, beforeCountRows.length);
  });

  it('enforces targeted email matching, reject, allowMixedTeams, and explicit expiry', async () => {
    const extraEventId = randomUUID();
    await db.insert(events).values({
      id: extraEventId,
      slug: `lc-extra-${runId}`,
      title: `LC Extra ${runId}`,
      tier: 'minor',
      category: 'technical',
      registrationType: 'flat_fee_team',
      feeInHousePaise: 0,
      feeOuthousePaise: 10000,
      minTeamSize: 2,
      maxTeamSize: 3,
      allowMixedTeams: true,
      isPublished: true,
    });
    eventIds.push(extraEventId);

    const reg = await service.create(leaderIn, {
      eventId: extraEventId,
      teamName: 'Mixed & Expiry Team',
      intendedTeamSize: 2,
    });
    regIds.push(reg.id);

    const now = new Date();
    const past = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
    const expiredInvite = await service.createInvitation(
      leaderIn,
      reg.id,
      { invitedEmail: memberOut.email },
      past,
    );

    // Targeted email mismatch rejected
    await assert.rejects(
      () => service.acceptInvitation(memberInB, expiredInvite.inviteToken, past),
      ForbiddenException,
    );

    // Explicit expiry marks overdue pending invite expired
    const expiredRes = await service.expirePendingInvitations(now);
    assert.ok(expiredRes.expiredCount >= 1);

    // Preview shows expired status without leaking member emails or user IDs
    const preview = await service.previewInvitation(
      memberOut,
      expiredInvite.inviteToken,
      now,
    );
    assert.equal(preview.status, 'expired');
    assert.equal('invitedEmail' in preview, false);

    // Seat freed: invite memberOut again, reject it, then re-invite and accept (mixed team allowed!)
    const rejectInvite = await service.createInvitation(leaderIn, reg.id, {
      invitedEmail: memberOut.email,
    });
    const rejected = await service.rejectInvitation(
      memberOut,
      rejectInvite.inviteToken,
    );
    assert.equal(rejected.status, 'rejected');

    const finalInvite = await service.createInvitation(leaderIn, reg.id, {
      invitedEmail: memberOut.email,
    });
    const accepted = await service.acceptInvitation(
      memberOut,
      finalInvite.inviteToken,
    );
    assert.equal(accepted.status, 'accepted');
    assert.equal(accepted.teamStatus, 'complete');
  });

  it('allows multiple NULL payment_ids, rejects bad currency, and serializes concurrent payment reuse', async () => {
    const evA = randomUUID();
    const evB = randomUUID();
    await db.insert(events).values([
      {
        id: evA,
        slug: `lc-payrace-a-${runId}`,
        title: `LC Pay Race A ${runId}`,
        tier: 'minor',
        category: 'technical',
        registrationType: 'paid_solo',
        feeInHousePaise: 7500,
        feeOuthousePaise: 15000,
        minTeamSize: 1,
        maxTeamSize: 1,
        allowMixedTeams: false,
        isPublished: true,
      },
      {
        id: evB,
        slug: `lc-payrace-b-${runId}`,
        title: `LC Pay Race B ${runId}`,
        tier: 'minor',
        category: 'technical',
        registrationType: 'paid_solo',
        feeInHousePaise: 7500,
        feeOuthousePaise: 15000,
        minTeamSize: 1,
        maxTeamSize: 1,
        allowMixedTeams: false,
        isPublished: true,
      },
    ]);
    eventIds.push(evA, evB);

    // Multiple unpaid registrations with NULL payment_id succeed
    const regA = await service.create(leaderIn, {
      eventId: evA,
      intendedTeamSize: 1,
    });
    const regB = await service.create(leaderIn, {
      eventId: evB,
      intendedTeamSize: 1,
    });
    regIds.push(regA.id, regB.id);
    assert.equal(regA.paymentId, null);
    assert.equal(regB.paymentId, null);

    // Wrong currency rejected
    const usdPayId = randomUUID();
    await db.insert(payments).values({
      id: usdPayId,
      userId: leaderIn.id,
      method: 'ccavenue',
      status: 'verified',
      amountPaise: 7500,
      currency: 'USD',
    });
    paymentIds.push(usdPayId);
    await assert.rejects(
      () => service.confirmVerifiedPayment(regA.id, usdPayId),
      ConflictException,
    );

    // Valid INR payment raced concurrently across regA and regB
    const racePayId = randomUUID();
    await db.insert(payments).values({
      id: racePayId,
      userId: leaderIn.id,
      method: 'ccavenue',
      status: 'verified',
      amountPaise: 7500,
      currency: 'INR',
    });
    paymentIds.push(racePayId);

    const results = await Promise.allSettled([
      service.confirmVerifiedPayment(regA.id, racePayId),
      service.confirmVerifiedPayment(regB.id, racePayId),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
    assert.ok(rejected[0]!.reason instanceof ConflictException);

    // Winning row is confirmed; losing row rolled back cleanly with NULL payment_id
    const [rowA] = await db
      .select({
        paymentId: registrations.paymentId,
        isConfirmed: registrations.isConfirmed,
        teamStatus: registrations.teamStatus,
      })
      .from(registrations)
      .where(eq(registrations.id, regA.id));
    const [rowB] = await db
      .select({
        paymentId: registrations.paymentId,
        isConfirmed: registrations.isConfirmed,
        teamStatus: registrations.teamStatus,
      })
      .from(registrations)
      .where(eq(registrations.id, regB.id));
    assert.ok(rowA && rowB);
    const winner = rowA.paymentId === racePayId ? rowA : rowB;
    const loser = rowA.paymentId === racePayId ? rowB : rowA;
    assert.equal(winner.isConfirmed, true);
    assert.equal(winner.teamStatus, 'complete');
    assert.equal(loser.paymentId, null);
    assert.equal(loser.isConfirmed, false);
    assert.equal(loser.teamStatus, 'pending_payment');

    // Direct DB duplicate insert/update violates registrations_payment_id_unique_idx (23505)
    const loserId = rowA.paymentId === racePayId ? regB.id : regA.id;
    await assert.rejects(
      () =>
        db
          .update(registrations)
          .set({ paymentId: racePayId })
          .where(eq(registrations.id, loserId)),
      (err: unknown) => {
        const e = err as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } };
        const code = e.code ?? e.cause?.code;
        const constraint = e.constraint ?? e.cause?.constraint;
        return code === '23505' && constraint === 'registrations_payment_id_unique_idx';
      },
    );
  });

  it('rejects registrations for events with a configured non-null capacity', async () => {
    const cappedEventId = randomUUID();
    await db.insert(events).values({
      id: cappedEventId,
      slug: `lc-capped-${runId}`,
      title: `LC Capped ${runId}`,
      tier: 'major',
      category: 'cultural',
      registrationType: 'free_solo',
      feeInHousePaise: 0,
      feeOuthousePaise: 0,
      minTeamSize: 1,
      maxTeamSize: 1,
      capacity: 100,
      allowMixedTeams: false,
      isPublished: true,
    });
    eventIds.push(cappedEventId);

    await assert.rejects(
      () =>
        service.create(leaderIn, {
          eventId: cappedEventId,
          intendedTeamSize: 1,
        }),
      ConflictException,
    );
  });

  it('lazily expires pending invitations and preserves seat capacity under concurrency', async () => {
    const lazyEventId = randomUUID();
    await db.insert(events).values({
      id: lazyEventId,
      slug: `lc-lazy-exp-${runId}`,
      title: `LC Lazy Exp ${runId}`,
      tier: 'minor',
      category: 'technical',
      registrationType: 'flat_fee_team',
      feeInHousePaise: 0,
      feeOuthousePaise: 5000,
      minTeamSize: 2,
      maxTeamSize: 3,
      allowMixedTeams: false,
      isPublished: true,
    });
    eventIds.push(lazyEventId);

    const reg = await service.create(leaderIn, {
      eventId: lazyEventId,
      teamName: 'Lazy Expiry Team',
      intendedTeamSize: 2, // 1 leader + 1 seat
    });
    regIds.push(reg.id);

    // Issue invite that is already expired at `now` WITHOUT calling expirePendingInvitations()
    const now = new Date();
    const past = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
    const staleInvite = await service.createInvitation(
      leaderIn,
      reg.id,
      { invitedEmail: memberInA.email },
      past,
    );

    // listInvitations reports effective 'expired' status even before worker runs
    const listedBefore = await service.listInvitations(leaderIn, reg.id, now);
    assert.equal(listedBefore[0]?.status, 'expired');

    // Expired invitation cannot be accepted
    await assert.rejects(
      () => service.acceptInvitation(memberInA, staleInvite.inviteToken, now),
      ConflictException,
    );

    // Without running expirePendingInvitations(), race two concurrent createInvitation() calls
    // at `now`. Lazy expiry inside createInvitation() must free the stale seat once.
    const inviteRace = await Promise.allSettled([
      service.createInvitation(
        leaderIn,
        reg.id,
        { invitedEmail: memberInA.email },
        now,
      ),
      service.createInvitation(
        leaderIn,
        reg.id,
        { invitedEmail: memberInB.email },
        now,
      ),
    ]);

    const createdInvites = inviteRace.filter((r) => r.status === 'fulfilled');
    const blockedInvites = inviteRace.filter((r) => r.status === 'rejected');
    assert.equal(createdInvites.length, 1);
    assert.equal(blockedInvites.length, 1);
    assert.ok(blockedInvites[0]!.reason instanceof ConflictException);
  });
});
