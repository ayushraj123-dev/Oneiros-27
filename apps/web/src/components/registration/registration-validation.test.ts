import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateRegistrationBreakdown,
  getAdditionalTeammateBounds,
  isEventFull,
  MAX_SCHEMA_TEAMMATES,
  validateReferralCode,
  validateTeamName,
  validateTeammates,
} from './registration-validation';

describe('registration pricing breakdown', () => {
  it('handles Free Solo with zero fee for both audiences', () => {
    const event = {
      registrationType: 'free_solo' as const,
      feeInHousePaise: 0,
      feeOuthousePaise: 50000, // free_solo is always free
    };

    const inHouse = calculateRegistrationBreakdown(event, 'in_house', 1);
    const outhouse = calculateRegistrationBreakdown(event, 'outhouse', 1);

    assert.equal(inHouse.totalFeePaise, 0);
    assert.equal(inHouse.formattedTotal, 'Free');
    assert.equal(outhouse.totalFeePaise, 0);
    assert.equal(outhouse.formattedTotal, 'Free');
  });

  it('handles Paid Solo fixed fee per audience', () => {
    const event = {
      registrationType: 'paid_solo' as const,
      feeInHousePaise: 10000,
      feeOuthousePaise: 25000,
    };

    const inHouse = calculateRegistrationBreakdown(event, 'in_house', 1);
    const outhouse = calculateRegistrationBreakdown(event, 'outhouse', 1);

    assert.equal(inHouse.totalFeePaise, 10000);
    assert.equal(inHouse.formattedTotal, '₹100');
    assert.equal(outhouse.totalFeePaise, 25000);
    assert.equal(outhouse.formattedTotal, '₹250');
  });

  it('handles Flat-Fee Team regardless of team size', () => {
    const event = {
      registrationType: 'flat_fee_team' as const,
      feeInHousePaise: 20000,
      feeOuthousePaise: 50000,
    };

    const small = calculateRegistrationBreakdown(event, 'in_house', 2);
    const large = calculateRegistrationBreakdown(event, 'in_house', 4);
    const outhouse = calculateRegistrationBreakdown(event, 'outhouse', 4);

    assert.equal(small.totalFeePaise, 20000);
    assert.equal(large.totalFeePaise, 20000);
    assert.equal(large.perUserFeePaise, null);
    assert.equal(outhouse.totalFeePaise, 50000);
  });

  it('handles Per-User Team fee multiplied by total member count', () => {
    const event = {
      registrationType: 'per_user_team' as const,
      feeInHousePaise: 15000,
      feeOuthousePaise: 30000,
    };

    const team3In = calculateRegistrationBreakdown(event, 'in_house', 3);
    const team5In = calculateRegistrationBreakdown(event, 'in_house', 5);
    const team4Out = calculateRegistrationBreakdown(event, 'outhouse', 4);

    assert.equal(team3In.perUserFeePaise, 15000);
    assert.equal(team3In.totalFeePaise, 45000);
    assert.equal(team5In.totalFeePaise, 75000);
    assert.equal(team4Out.perUserFeePaise, 30000);
    assert.equal(team4Out.totalFeePaise, 120000);
  });
});

describe('team size bounds & teammate validation', () => {
  it('computes additional teammate bounds with leader counted as 1', () => {
    const soloBounds = getAdditionalTeammateBounds({
      registrationType: 'free_solo',
      minTeamSize: 1,
      maxTeamSize: 1,
    });
    assert.equal(soloBounds.isTeamEvent, false);
    assert.equal(soloBounds.minAdditional, 0);
    assert.equal(soloBounds.maxAdditional, 0);

    const teamBounds = getAdditionalTeammateBounds({
      registrationType: 'flat_fee_team',
      minTeamSize: 2,
      maxTeamSize: 4,
    });
    assert.equal(teamBounds.isTeamEvent, true);
    assert.equal(teamBounds.minAdditional, 1);
    assert.equal(teamBounds.maxAdditional, 3);

    const cappedBounds = getAdditionalTeammateBounds({
      registrationType: 'per_user_team',
      minTeamSize: 2,
      maxTeamSize: 50,
    });
    assert.equal(cappedBounds.maxAdditional, MAX_SCHEMA_TEAMMATES);
  });

  it('rejects below minimum and above maximum team size', () => {
    const bounds = getAdditionalTeammateBounds({
      registrationType: 'per_user_team',
      minTeamSize: 3,
      maxTeamSize: 4,
    });

    const tooSmall = validateTeammates(
      [{ id: '1', name: 'Asha', email: 'asha@example.com' }],
      bounds,
    );
    assert.equal(tooSmall.isValid, false);
    assert.match(tooSmall.formError ?? '', /minimum team size of 3/i);

    const tooLarge = validateTeammates(
      [
        { id: '1', name: 'A', email: 'a@example.com' },
        { id: '2', name: 'B', email: 'b@example.com' },
        { id: '3', name: 'C', email: 'c@example.com' },
        { id: '4', name: 'D', email: 'd@example.com' },
      ],
      bounds,
    );
    assert.equal(tooLarge.isValid, false);
    assert.match(tooLarge.formError ?? '', /at most 4/i);
  });

  it('rejects invalid teammate emails and empty names', () => {
    const bounds = getAdditionalTeammateBounds({
      registrationType: 'flat_fee_team',
      minTeamSize: 2,
      maxTeamSize: 4,
    });

    const res = validateTeammates(
      [{ id: '1', name: '  ', email: 'not-an-email' }],
      bounds,
    );
    assert.equal(res.isValid, false);
    assert.ok(res.fieldErrors['1']?.name);
    assert.ok(res.fieldErrors['1']?.email);
  });

  it('detects duplicate teammate emails and leader email collision', () => {
    const bounds = getAdditionalTeammateBounds({
      registrationType: 'flat_fee_team',
      minTeamSize: 2,
      maxTeamSize: 4,
    });

    const dupTeammates = validateTeammates(
      [
        { id: '1', name: 'Asha', email: 'Asha@Example.com' },
        { id: '2', name: 'Riya', email: 'asha@example.com' },
      ],
      bounds,
    );
    assert.equal(dupTeammates.isValid, false);
    assert.match(dupTeammates.fieldErrors['1']?.email ?? '', /duplicate/i);
    assert.match(dupTeammates.fieldErrors['2']?.email ?? '', /duplicate/i);

    const leaderCollision = validateTeammates(
      [{ id: '1', name: 'Asha', email: 'leader@muj.manipal.edu' }],
      bounds,
      'Leader@muj.manipal.edu',
    );
    assert.equal(leaderCollision.isValid, false);
    assert.match(leaderCollision.fieldErrors['1']?.email ?? '', /leader/i);
  });

  it('validates optional team name, referral code, and event capacity', () => {
    assert.equal(validateTeamName(''), null);
    assert.equal(validateTeamName('Desert Coders'), null);
    assert.ok(validateTeamName('a'.repeat(101)));

    assert.equal(validateReferralCode(''), null);
    assert.equal(validateReferralCode('ONO27-CA104'), null);
    assert.ok(validateReferralCode('X'.repeat(33)));

    assert.equal(isEventFull({ capacity: null, registeredCount: 50 }), false);
    assert.equal(isEventFull({ capacity: 100, registeredCount: 99 }), false);
    assert.equal(isEventFull({ capacity: 100, registeredCount: 100 }), true);
  });
});
