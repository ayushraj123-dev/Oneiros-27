import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BadRequestException,
  ConflictException,
  type ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { calculateEventFeePaise, type UserRole } from '@oneiros/shared';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { RolesGuard, type RequestUser } from '../../common/guards/roles.guard';
import { InvitationsController } from './invitations.controller';
import { RegistrationsController } from './registrations.controller';
import {
  computeInviteExpiry,
  DEFAULT_INVITATION_EXPIRY_DAYS,
  generateInviteToken,
  hashInviteToken,
} from './registration-tokens';
import {
  computeTeamStatus,
  isConstraintUniqueViolation,
  isUniqueViolationError,
  maskEmail,
  normalizeEmail,
  validateIntendedTeamSize,
} from './registrations.service';

const PARTICIPANT: RequestUser = {
  id: '10000000-0000-4000-8000-000000000001',
  email: 'leader@muj.manipal.edu',
  role: 'participant',
  audienceType: 'in_house',
};

describe('Registration lifecycle — pure rules & pricing', () => {
  it('validates intendedTeamSize with leader counted as 1', () => {
    // Solo events must be exactly 1
    assert.equal(
      validateIntendedTeamSize(
        { registrationType: 'free_solo', minTeamSize: 1, maxTeamSize: 1 },
        1,
      ),
      1,
    );
    assert.throws(
      () =>
        validateIntendedTeamSize(
          { registrationType: 'paid_solo', minTeamSize: 1, maxTeamSize: 1 },
          2,
        ),
      BadRequestException,
    );

    // Team events enforce minTeamSize <= intendedTeamSize <= maxTeamSize
    const teamSpec = {
      registrationType: 'per_user_team' as const,
      minTeamSize: 2,
      maxTeamSize: 4,
    };
    assert.equal(validateIntendedTeamSize(teamSpec, 2), 2);
    assert.equal(validateIntendedTeamSize(teamSpec, 4), 4);
    assert.throws(
      () => validateIntendedTeamSize(teamSpec, 1),
      BadRequestException,
    );
    assert.throws(
      () => validateIntendedTeamSize(teamSpec, 5),
      BadRequestException,
    );
    assert.throws(
      () => validateIntendedTeamSize(teamSpec, 0),
      BadRequestException,
    );
  });

  it('calculates flat_fee_team, per_user_team, and zero-cost team pricing accurately', () => {
    // flat_fee_team: fixed regardless of intendedTeamSize
    assert.equal(
      calculateEventFeePaise({
        audience: 'in_house',
        registrationType: 'flat_fee_team',
        feeInHousePaise: 20000,
        feeOuthousePaise: 50000,
        teamMemberCount: 4,
      }),
      20000,
    );
    assert.equal(
      calculateEventFeePaise({
        audience: 'outhouse',
        registrationType: 'flat_fee_team',
        feeInHousePaise: 20000,
        feeOuthousePaise: 50000,
        teamMemberCount: 2,
      }),
      50000,
    );

    // per_user_team: multiplied by intendedTeamSize (leader included)
    assert.equal(
      calculateEventFeePaise({
        audience: 'in_house',
        registrationType: 'per_user_team',
        feeInHousePaise: 15000,
        feeOuthousePaise: 30000,
        teamMemberCount: 3,
      }),
      45000,
    );
    assert.equal(
      calculateEventFeePaise({
        audience: 'outhouse',
        registrationType: 'per_user_team',
        feeInHousePaise: 15000,
        feeOuthousePaise: 30000,
        teamMemberCount: 4,
      }),
      120000,
    );

    // zero-cost team
    assert.equal(
      calculateEventFeePaise({
        audience: 'in_house',
        registrationType: 'per_user_team',
        feeInHousePaise: 0,
        feeOuthousePaise: 30000,
        teamMemberCount: 4,
      }),
      0,
    );
  });

  it('computes teamStatus transitions accurately', () => {
    assert.equal(
      computeTeamStatus({
        isConfirmed: false,
        paidSeatCount: null,
        filledSeatCount: 1,
      }),
      'pending_payment',
    );
    assert.equal(
      computeTeamStatus({
        isConfirmed: true,
        paidSeatCount: 3,
        filledSeatCount: 1,
      }),
      'forming',
    );
    assert.equal(
      computeTeamStatus({
        isConfirmed: true,
        paidSeatCount: 3,
        filledSeatCount: 2,
      }),
      'forming',
    );
    assert.equal(
      computeTeamStatus({
        isConfirmed: true,
        paidSeatCount: 3,
        filledSeatCount: 3,
      }),
      'complete',
    );
    assert.equal(
      computeTeamStatus({
        isConfirmed: true,
        paidSeatCount: 3,
        filledSeatCount: 3,
        currentStatus: 'cancelled',
      }),
      'cancelled',
    );
  });

  it('normalizes and masks emails and detects PG 23505 unique violations', () => {
    assert.equal(normalizeEmail('  Aarav@MUJ.Manipal.EDU '), 'aarav@muj.manipal.edu');
    assert.equal(maskEmail('aarav@muj.manipal.edu'), 'a***@muj.manipal.edu');
    assert.equal(isUniqueViolationError({ code: '23505' }), true);
    assert.equal(isUniqueViolationError({ cause: { code: '23505' } }), true);
    assert.equal(isUniqueViolationError({ code: '22P02' }), false);
    assert.equal(
      isConstraintUniqueViolation(
        { code: '23505', constraint: 'registrations_payment_id_unique_idx' },
        'registrations_payment_id_unique_idx',
      ),
      true,
    );
    assert.equal(
      isConstraintUniqueViolation(
        { cause: { code: '23505', constraint: 'registrations_payment_id_unique_idx' } },
        'registrations_payment_id_unique_idx',
      ),
      true,
    );
    assert.equal(
      isConstraintUniqueViolation(
        { code: '23505', constraint: 'some_other_unique_idx' },
        'registrations_payment_id_unique_idx',
      ),
      false,
    );
    assert.equal(
      isConstraintUniqueViolation(
        { code: '23514', constraint: 'registrations_payment_id_unique_idx' },
        'registrations_payment_id_unique_idx',
      ),
      false,
    );
  });
});

describe('Registration invitation tokens', () => {
  it('generates 256-bit cryptographically random tokens and deterministic SHA-256 hashes', () => {
    const t1 = generateInviteToken();
    const t2 = generateInviteToken();
    assert.notEqual(t1, t2);
    assert.ok(t1.length >= 43); // 32 bytes base64url

    const h1 = hashInviteToken(t1);
    const h2 = hashInviteToken(t1);
    assert.equal(h1, h2);
    assert.equal(h1.length, 64); // SHA-256 hex
    assert.notEqual(h1, t1);
  });

  it('computes default 7-day invitation expiry', () => {
    const now = new Date('2026-12-26T10:00:00.000Z');
    const expiry = computeInviteExpiry(now);
    const diffDays = (expiry.getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
    assert.equal(diffDays, DEFAULT_INVITATION_EXPIRY_DAYS);
    assert.equal(diffDays, 7);
  });
});

describe('Controllers — role authorization & fail-closed checks', () => {
  function makeContext(
    controllerClass: unknown,
    handler: unknown,
    user?: RequestUser,
  ): ExecutionContext {
    return {
      getHandler: () => handler,
      getClass: () => controllerClass,
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as unknown as ExecutionContext;
  }

  it('restricts both RegistrationsController and InvitationsController to participant role', () => {
    assert.deepEqual(
      Reflect.getMetadata(ROLES_KEY, RegistrationsController) as UserRole[],
      ['participant'],
    );
    assert.deepEqual(
      Reflect.getMetadata(ROLES_KEY, InvitationsController) as UserRole[],
      ['participant'],
    );
  });

  it('RolesGuard fails closed on missing user and non-participant roles', () => {
    const guard = new RolesGuard(new Reflector());
    assert.throws(
      () =>
        guard.canActivate(
          makeContext(
            InvitationsController,
            InvitationsController.prototype.accept,
            undefined,
          ),
        ),
      ForbiddenException,
    );

    for (const role of [
      'super_admin',
      'hostel_admin',
      'dsw_admin',
      'club_portal',
    ] as UserRole[]) {
      assert.throws(
        () =>
          guard.canActivate(
            makeContext(
              RegistrationsController,
              RegistrationsController.prototype.create,
              { ...PARTICIPANT, role },
            ),
          ),
        ForbiddenException,
      );
    }

    assert.equal(
      guard.canActivate(
        makeContext(
          InvitationsController,
          InvitationsController.prototype.preview,
          PARTICIPANT,
        ),
      ),
      true,
    );
  });

  it('controllers reject missing request.user with UnauthorizedException', () => {
    const stubService = {
      create: () => { throw new Error('should not be called'); },
      listForUser: () => { throw new Error('should not be called'); },
      previewInvitation: () => { throw new Error('should not be called'); },
      acceptInvitation: () => { throw new Error('should not be called'); },
      rejectInvitation: () => { throw new Error('should not be called'); },
    } as never;
    const regCtrl = new RegistrationsController(stubService);
    const invCtrl = new InvitationsController(stubService);

    assert.throws(
      () =>
        regCtrl.create({}, {
          eventId: '20000000-0000-4000-8000-000000000001',
          intendedTeamSize: 1,
        }),
      UnauthorizedException,
    );
    assert.throws(() => regCtrl.listMine({}), UnauthorizedException);
    assert.throws(() => invCtrl.preview({}, 'tok'), UnauthorizedException);
    assert.throws(() => invCtrl.accept({}, 'tok'), UnauthorizedException);
    assert.throws(() => invCtrl.reject({}, 'tok'), UnauthorizedException);
  });

  // Sanity guard that Nest exception classes remain imported cleanly
  it('exposes ConflictException for HTTP 409 conflict signaling', () => {
    const err = new ConflictException('conflict');
    assert.equal(err.getStatus(), 409);
  });
});
