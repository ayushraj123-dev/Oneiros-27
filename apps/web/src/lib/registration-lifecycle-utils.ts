import {
  calculateEventFeePaise,
  formatInr,
  type AudienceType,
  type EventSummary,
  type InvitationStatus,
  type InvitationSummary,
  type RegistrationType,
  type TeamStatus,
} from '@oneiros/shared';

export function isTeamRegistrationType(type: RegistrationType): boolean {
  return type === 'flat_fee_team' || type === 'per_user_team';
}

export function validateIntendedTeamSizeInput(
  event: Pick<EventSummary, 'registrationType' | 'minTeamSize' | 'maxTeamSize'>,
  intendedTeamSize: number,
): string | null {
  if (!Number.isInteger(intendedTeamSize) || intendedTeamSize < 1) {
    return 'Team size must be a whole number of at least 1.';
  }

  if (!isTeamRegistrationType(event.registrationType)) {
    if (intendedTeamSize !== 1) {
      return 'Solo events allow exactly 1 participant.';
    }
    return null;
  }

  if (intendedTeamSize < event.minTeamSize) {
    return `Team size must be at least ${event.minTeamSize} (including you as leader).`;
  }
  if (intendedTeamSize > event.maxTeamSize) {
    return `Team size cannot exceed ${event.maxTeamSize} (including you as leader).`;
  }

  return null;
}

export interface LifecycleFeeSummary {
  audience: AudienceType;
  registrationType: RegistrationType;
  intendedTeamSize: number;
  perUserFeePaise: number | null;
  totalFeePaise: number;
  formattedPerUser: string | null;
  formattedTotal: string;
  note: string;
}

export function calculateLifecycleFeeSummary(
  event: Pick<
    EventSummary,
    'registrationType' | 'feeInHousePaise' | 'feeOuthousePaise'
  >,
  audience: AudienceType,
  intendedTeamSize: number,
): LifecycleFeeSummary {
  const safeSize = Math.max(1, Math.trunc(intendedTeamSize));
  const totalFeePaise = calculateEventFeePaise({
    audience,
    registrationType: event.registrationType,
    feeInHousePaise: event.feeInHousePaise,
    feeOuthousePaise: event.feeOuthousePaise,
    teamMemberCount: safeSize,
  });

  const isPerUser =
    event.registrationType === 'per_user_team' ||
    event.registrationType === 'paid_solo';
  const perUserFeePaise = isPerUser
    ? audience === 'in_house'
      ? event.feeInHousePaise
      : event.feeOuthousePaise
    : null;

  let note = 'No registration fee required.';
  if (event.registrationType === 'paid_solo') {
    note = 'Fixed individual entry fee.';
  } else if (event.registrationType === 'flat_fee_team') {
    note = 'Single flat fee covers your declared team size.';
  } else if (event.registrationType === 'per_user_team') {
    note = `Calculated per participant × ${safeSize} ${
      safeSize === 1 ? 'member' : 'members'
    } (including leader).`;
  }

  return {
    audience,
    registrationType: event.registrationType,
    intendedTeamSize: safeSize,
    perUserFeePaise,
    totalFeePaise,
    formattedPerUser: perUserFeePaise !== null ? formatInr(perUserFeePaise) : null,
    formattedTotal: formatInr(totalFeePaise),
    note,
  };
}

export function computeRemainingInvitationCapacity(
  paidSeatCount: number | null,
  filledSeatCount: number,
  invitations: readonly Pick<InvitationSummary, 'status'>[],
): number {
  if (paidSeatCount === null) return 0;
  const pendingCount = invitations.filter((inv) => inv.status === 'pending').length;
  return Math.max(0, paidSeatCount - filledSeatCount - pendingCount);
}

export function getTeamStatusMeta(status: TeamStatus): {
  label: string;
  className: string;
  dotClassName: string;
} {
  switch (status) {
    case 'complete':
      return {
        label: 'Complete',
        className: 'border-emerald-800/20 bg-emerald-50/90 text-emerald-900',
        dotClassName: 'bg-emerald-700',
      };
    case 'forming':
      return {
        label: 'Forming (Inviting)',
        className: 'border-[#b8532a]/30 bg-[#efe0c8]/80 text-[#8f391b]',
        dotClassName: 'bg-[#b8532a]',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        className: 'border-[#1e2436]/20 bg-[#1e2436]/8 text-[#1e2436]/75',
        dotClassName: 'bg-[#1e2436]/55',
      };
    case 'pending_payment':
    default:
      return {
        label: 'Pending Payment',
        className: 'border-amber-800/25 bg-amber-50/90 text-amber-900',
        dotClassName: 'bg-amber-700',
      };
  }
}

export function formatInvitationExpiryDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

export function getInvitationStatusMeta(status: InvitationStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'accepted':
      return {
        label: 'Accepted',
        className: 'border-emerald-800/20 bg-emerald-50 text-emerald-900',
      };
    case 'rejected':
      return {
        label: 'Rejected',
        className: 'border-red-700/20 bg-red-50 text-red-800',
      };
    case 'revoked':
      return {
        label: 'Revoked',
        className: 'border-[#1e2436]/20 bg-[#1e2436]/8 text-[#1e2436]/75',
      };
    case 'expired':
      return {
        label: 'Expired',
        className: 'border-amber-800/20 bg-amber-50 text-amber-900',
      };
    case 'pending':
    default:
      return {
        label: 'Pending',
        className: 'border-[#b8532a]/30 bg-[#efe0c8]/80 text-[#8f391b]',
      };
  }
}
