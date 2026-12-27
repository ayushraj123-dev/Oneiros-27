import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CreateInvitationResponseSchema,
  InvitationActionResponseSchema,
  InvitationPreviewSchema,
  RegistrationRecordSchema,
} from '@oneiros/shared';
import {
  calculateLifecycleFeeSummary,
  computeRemainingInvitationCapacity,
  formatInvitationExpiryDate,
  getInvitationStatusMeta,
  getTeamStatusMeta,
  validateIntendedTeamSizeInput,
} from './registration-lifecycle-utils';

describe('validateIntendedTeamSizeInput', () => {
  it('enforces solo events to be exactly 1', () => {
    const solo = {
      registrationType: 'free_solo' as const,
      minTeamSize: 1,
      maxTeamSize: 1,
    };
    assert.equal(validateIntendedTeamSizeInput(solo, 1), null);
    assert.ok(validateIntendedTeamSizeInput(solo, 2));
  });

  it('enforces min/max team size including leader', () => {
    const team = {
      registrationType: 'per_user_team' as const,
      minTeamSize: 2,
      maxTeamSize: 4,
    };
    assert.ok(validateIntendedTeamSizeInput(team, 1));
    assert.equal(validateIntendedTeamSizeInput(team, 2), null);
    assert.equal(validateIntendedTeamSizeInput(team, 4), null);
    assert.ok(validateIntendedTeamSizeInput(team, 5));
    assert.ok(validateIntendedTeamSizeInput(team, 2.5));
  });
});

describe('calculateLifecycleFeeSummary', () => {
  it('calculates flat_fee_team regardless of intendedTeamSize', () => {
    const event = {
      registrationType: 'flat_fee_team' as const,
      feeInHousePaise: 20000,
      feeOuthousePaise: 50000,
    };
    const inHouse = calculateLifecycleFeeSummary(event, 'in_house', 4);
    assert.equal(inHouse.totalFeePaise, 20000);
    assert.equal(inHouse.perUserFeePaise, null);
    assert.equal(inHouse.formattedTotal, '₹200');

    const outhouse = calculateLifecycleFeeSummary(event, 'outhouse', 2);
    assert.equal(outhouse.totalFeePaise, 50000);
    assert.equal(outhouse.formattedTotal, '₹500');
  });

  it('calculates per_user_team multiplied by intendedTeamSize', () => {
    const event = {
      registrationType: 'per_user_team' as const,
      feeInHousePaise: 15000,
      feeOuthousePaise: 30000,
    };
    const summary = calculateLifecycleFeeSummary(event, 'in_house', 3);
    assert.equal(summary.perUserFeePaise, 15000);
    assert.equal(summary.totalFeePaise, 45000);
    assert.equal(summary.formattedTotal, '₹450');
    assert.match(summary.note, /3 members/);
  });
});

describe('invitation capacity & status labels', () => {
  it('counts only pending invitations against remaining paid seat capacity', () => {
    assert.equal(computeRemainingInvitationCapacity(null, 1, []), 0);
    assert.equal(
      computeRemainingInvitationCapacity(4, 1, [
        { status: 'pending' },
        { status: 'rejected' },
        { status: 'revoked' },
        { status: 'expired' },
      ]),
      2, // 4 paid - 1 filled - 1 pending = 2
    );
    assert.equal(
      computeRemainingInvitationCapacity(2, 1, [{ status: 'pending' }]),
      0,
    );
    assert.equal(computeRemainingInvitationCapacity(2, 2, []), 0);
  });

  it('maps all team and invitation statuses cleanly', () => {
    assert.equal(getTeamStatusMeta('pending_payment').label, 'Pending Payment');
    assert.equal(getTeamStatusMeta('forming').label, 'Forming (Inviting)');
    assert.equal(getTeamStatusMeta('complete').label, 'Complete');
    assert.equal(getTeamStatusMeta('cancelled').label, 'Cancelled');

    assert.equal(getInvitationStatusMeta('pending').label, 'Pending');
    assert.equal(getInvitationStatusMeta('accepted').label, 'Accepted');
    assert.equal(getInvitationStatusMeta('rejected').label, 'Rejected');
    assert.equal(getInvitationStatusMeta('revoked').label, 'Revoked');
    assert.equal(getInvitationStatusMeta('expired').label, 'Expired');
    assert.equal(
      formatInvitationExpiryDate('2027-01-03T10:00:00.000Z'),
      '03 Jan 2027',
    );
    assert.equal(formatInvitationExpiryDate('not-a-date'), '—');
  });
});

describe('API response Zod validation', () => {
  it('validates registration, invitation creation, preview, and action schemas', () => {
    const reg = {
      id: '30000000-0000-4000-8000-000000000001',
      eventId: '20000000-0000-4000-8000-000000000001',
      leaderId: '10000000-0000-4000-8000-000000000001',
      audienceType: 'in_house',
      isLeader: true,
      teamName: 'Desert Coders',
      intendedTeamSize: 3,
      paidSeatCount: 3,
      filledSeatCount: 1,
      teamStatus: 'forming',
      amountPaise: 45000,
      paymentId: '50000000-0000-4000-8000-000000000001',
      isLocked: true,
      isConfirmed: true,
      status: 'confirmed',
      createdAt: '2026-12-26T10:00:00.000Z',
      event: {
        id: '20000000-0000-4000-8000-000000000001',
        slug: 'desert-symphony',
        title: 'Desert Symphony',
        tier: 'major',
        category: 'cultural',
        registrationType: 'per_user_team',
        allowMixedTeams: false,
        venueName: 'Main Stage',
        prizePool: 'INR 75,000',
        minTeamSize: 2,
        maxTeamSize: 4,
        bannerUrl: null,
        startsAt: null,
        endsAt: null,
      },
      members: [
        {
          id: '40000000-0000-4000-8000-000000000001',
          name: 'Leader',
          email: 'leader@muj.manipal.edu',
          isLeader: true,
          isLinked: true,
          isCurrentUser: true,
        },
      ],
    };
    assert.equal(RegistrationRecordSchema.safeParse(reg).success, true);

    assert.equal(
      CreateInvitationResponseSchema.safeParse({
        id: '60000000-0000-4000-8000-000000000001',
        registrationId: reg.id,
        eventId: reg.eventId,
        invitedEmail: 'teammate@muj.manipal.edu',
        status: 'pending',
        expiresAt: '2027-01-02T10:00:00.000Z',
        respondedAt: null,
        createdAt: '2026-12-26T10:00:00.000Z',
        inviteToken: 'opaque-token-value',
        invitePath: '/invitations/opaque-token-value',
      }).success,
      true,
    );

    assert.equal(
      InvitationPreviewSchema.safeParse({
        status: 'pending',
        expiresAt: '2027-01-02T10:00:00.000Z',
        teamName: 'Desert Coders',
        leaderName: 'Leader',
        filledSeatCount: 1,
        paidSeatCount: 3,
        teamStatus: 'forming',
        event: {
          id: reg.eventId,
          slug: 'desert-symphony',
          title: 'Desert Symphony',
          tier: 'major',
          category: 'cultural',
          registrationType: 'per_user_team',
          allowMixedTeams: false,
          venueName: 'Main Stage',
          startsAt: null,
        },
      }).success,
      true,
    );

    assert.equal(
      InvitationActionResponseSchema.safeParse({
        status: 'accepted',
        respondedAt: '2026-12-26T12:00:00.000Z',
        registrationId: reg.id,
        teamStatus: 'forming',
        filledSeatCount: 2,
        paidSeatCount: 3,
      }).success,
      true,
    );
  });
});
