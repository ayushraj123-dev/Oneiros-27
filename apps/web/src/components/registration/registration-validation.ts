import {
  calculateEventFeePaise,
  formatInr,
  TeammateInputSchema,
  type AudienceType,
  type EventDetail,
  type EventSummary,
  type RegistrationType,
} from '@oneiros/shared';

/**
 * Mirrors `CreateRegistrationSchema.shape.teammates.max(25)` in `@oneiros/shared`.
 */
export const MAX_SCHEMA_TEAMMATES = 25;

/**
 * Mirrors `CreateRegistrationSchema.shape.teamName.max(100)` in `@oneiros/shared`.
 */
export const MAX_TEAM_NAME_LENGTH = 100;

/**
 * Mirrors `CreateRegistrationSchema.shape.caReferralCode.max(32)` in `@oneiros/shared`.
 */
export const MAX_REFERRAL_CODE_LENGTH = 32;

export interface RegistrationParticipant {
  name: string;
  email: string;
  audienceType?: AudienceType;
  collegeName?: string | null;
}

export interface TeammateDraft {
  id: string;
  name: string;
  email: string;
}

export interface TeammateFieldErrors {
  name?: string;
  email?: string;
}

export interface TeammateBounds {
  isTeamEvent: boolean;
  minTotalMembers: number;
  maxTotalMembers: number;
  minAdditional: number;
  maxAdditional: number;
}

export interface FeeBreakdown {
  audience: AudienceType;
  registrationType: RegistrationType;
  totalMembers: number;
  baseFeePaise: number;
  perUserFeePaise: number | null;
  totalFeePaise: number;
  formattedPerUser: string | null;
  formattedTotal: string;
  feeNote: string;
}

export function isTeamRegistrationType(type: RegistrationType): boolean {
  return type === 'flat_fee_team' || type === 'per_user_team';
}

export function isEventFull(
  event: Pick<EventDetail, 'capacity' | 'registeredCount'>,
): boolean {
  return (
    event.capacity !== null &&
    event.capacity > 0 &&
    event.registeredCount >= event.capacity
  );
}

/**
 * Returns total and additional teammate limits (the team leader counts as 1).
 * Additional teammates are capped by both `event.maxTeamSize - 1` and the
 * shared schema limit (`MAX_SCHEMA_TEAMMATES = 25`).
 */
export function getAdditionalTeammateBounds(
  event: Pick<EventSummary, 'registrationType' | 'minTeamSize' | 'maxTeamSize'>,
): TeammateBounds {
  if (!isTeamRegistrationType(event.registrationType)) {
    return {
      isTeamEvent: false,
      minTotalMembers: 1,
      maxTotalMembers: 1,
      minAdditional: 0,
      maxAdditional: 0,
    };
  }

  const maxAllowedTotal = Math.min(
    Math.max(1, event.maxTeamSize),
    MAX_SCHEMA_TEAMMATES + 1,
  );
  const minTotal = Math.min(Math.max(1, event.minTeamSize), maxAllowedTotal);

  return {
    isTeamEvent: true,
    minTotalMembers: minTotal,
    maxTotalMembers: maxAllowedTotal,
    minAdditional: Math.max(0, minTotal - 1),
    maxAdditional: Math.max(0, maxAllowedTotal - 1),
  };
}

export function validateTeamName(teamName: string): string | null {
  const trimmed = teamName.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > MAX_TEAM_NAME_LENGTH) {
    return `Team name must be ${MAX_TEAM_NAME_LENGTH} characters or fewer.`;
  }
  return null;
}

export function validateReferralCode(code: string): string | null {
  const trimmed = code.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > MAX_REFERRAL_CODE_LENGTH) {
    return `Referral code must be ${MAX_REFERRAL_CODE_LENGTH} characters or fewer.`;
  }
  return null;
}

export interface TeammatesValidationResult {
  isValid: boolean;
  fieldErrors: Record<string, TeammateFieldErrors>;
  formError: string | null;
}

/**
 * Validates additional teammate entries using `TeammateInputSchema` from
 * `@oneiros/shared`, plus duplicate email detection and min/max team bounds.
 */
export function validateTeammates(
  teammates: readonly TeammateDraft[],
  bounds: TeammateBounds,
  leaderEmail?: string | null,
): TeammatesValidationResult {
  const fieldErrors: Record<string, TeammateFieldErrors> = {};
  let formError: string | null = null;

  if (!bounds.isTeamEvent) {
    return { isValid: true, fieldErrors, formError: null };
  }

  const totalMembers = 1 + teammates.length;

  if (totalMembers < bounds.minTotalMembers) {
    const needed = bounds.minTotalMembers - totalMembers;
    formError = `Add at least ${needed} more ${
      needed === 1 ? 'teammate' : 'teammates'
    } to meet the minimum team size of ${bounds.minTotalMembers} (including leader).`;
  } else if (totalMembers > bounds.maxTotalMembers) {
    formError = `This event allows at most ${bounds.maxTotalMembers} team members (including leader).`;
  }

  const seenEmails = new Map<string, string[]>();
  const normalizedLeaderEmail = leaderEmail?.trim().toLowerCase() ?? '';

  for (const member of teammates) {
    const errors: TeammateFieldErrors = {};
    const parsed = TeammateInputSchema.safeParse({
      name: member.name,
      email: member.email,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'name' && !errors.name) {
          errors.name = 'Enter the teammate’s full name.';
        }
        if (field === 'email' && !errors.email) {
          errors.email = 'Enter a valid email address.';
        }
      }
    } else {
      const email = parsed.data.email;
      if (normalizedLeaderEmail && email === normalizedLeaderEmail) {
        errors.email = 'This email matches the team leader.';
      }
      const ids = seenEmails.get(email) ?? [];
      ids.push(member.id);
      seenEmails.set(email, ids);
    }

    if (errors.name || errors.email) {
      fieldErrors[member.id] = errors;
    }
  }

  for (const [, ids] of seenEmails) {
    if (ids.length > 1) {
      for (const id of ids) {
        fieldErrors[id] = {
          ...fieldErrors[id],
          email: 'Duplicate teammate email. Each member needs a unique email.',
        };
      }
    }
  }

  const hasFieldErrors = Object.keys(fieldErrors).length > 0;
  return {
    isValid: !hasFieldErrors && !formError,
    fieldErrors,
    formError,
  };
}

/**
 * Computes audience-specific registration pricing strictly via the shared
 * integer-paise calculator (`calculateEventFeePaise`) and `formatInr`.
 */
export function calculateRegistrationBreakdown(
  event: Pick<
    EventSummary,
    'registrationType' | 'feeInHousePaise' | 'feeOuthousePaise'
  >,
  audience: AudienceType,
  totalMembers: number,
): FeeBreakdown {
  const safeMembers = Math.max(1, Math.trunc(totalMembers));
  const totalFeePaise = calculateEventFeePaise({
    audience,
    registrationType: event.registrationType,
    feeInHousePaise: event.feeInHousePaise,
    feeOuthousePaise: event.feeOuthousePaise,
    teamMemberCount: safeMembers,
  });

  const baseFeePaise =
    event.registrationType === 'free_solo'
      ? 0
      : audience === 'in_house'
        ? event.feeInHousePaise
        : event.feeOuthousePaise;

  const isPerUser =
    event.registrationType === 'per_user_team' ||
    event.registrationType === 'paid_solo';

  const perUserFeePaise = isPerUser ? baseFeePaise : null;

  let feeNote = 'No registration fee required.';
  if (event.registrationType === 'paid_solo') {
    feeNote = 'Fixed individual entry fee.';
  } else if (event.registrationType === 'flat_fee_team') {
    feeNote = 'Single flat fee covers the entire team.';
  } else if (event.registrationType === 'per_user_team') {
    feeNote = `Calculated per participant × ${safeMembers} ${
      safeMembers === 1 ? 'member' : 'members'
    } (including leader).`;
  }

  return {
    audience,
    registrationType: event.registrationType,
    totalMembers: safeMembers,
    baseFeePaise,
    perUserFeePaise,
    totalFeePaise,
    formattedPerUser: perUserFeePaise !== null ? formatInr(perUserFeePaise) : null,
    formattedTotal: formatInr(totalFeePaise),
    feeNote,
  };
}
