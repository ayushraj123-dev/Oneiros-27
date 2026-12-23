import {
  calculateEventFeePaise,
  formatInr,
  type AudienceType,
  type EventCategory,
  type EventSummary,
  type EventTier,
  type RegistrationType,
} from '@oneiros/shared';

const CATEGORY_LABELS: Record<EventCategory, string> = {
  technical: 'Technical',
  cultural: 'Cultural',
  other: 'Other',
};

const TIER_LABELS: Record<EventTier, string> = {
  major: 'Major Event',
  minor: 'Minor Event',
};

const REGISTRATION_TYPE_LABELS: Record<RegistrationType, string> = {
  free_solo: 'Free · Solo',
  paid_solo: 'Paid · Solo',
  flat_fee_team: 'Flat Fee · Team',
  per_user_team: 'Per Participant · Team',
};

const AUDIENCE_LABELS: Record<AudienceType, string> = {
  in_house: 'In-House (MUJ)',
  outhouse: 'Outhouse (External)',
};

export function getCategoryLabel(category: EventCategory): string {
  return CATEGORY_LABELS[category];
}

export function getTierLabel(tier: EventTier): string {
  return TIER_LABELS[tier];
}

export function getRegistrationTypeLabel(type: RegistrationType): string {
  return REGISTRATION_TYPE_LABELS[type];
}

export function getAudienceLabel(audience: AudienceType): string {
  return AUDIENCE_LABELS[audience];
}

export function formatTeamSize(minTeamSize: number, maxTeamSize: number): string {
  if (minTeamSize <= 1 && maxTeamSize <= 1) {
    return 'Solo (1 participant)';
  }
  if (minTeamSize === maxTeamSize) {
    return `${minTeamSize} members`;
  }
  return `${minTeamSize}–${maxTeamSize} members`;
}

export function formatTeamSizeCompact(minTeamSize: number, maxTeamSize: number): string {
  if (minTeamSize <= 1 && maxTeamSize <= 1) return 'Solo';
  if (minTeamSize === maxTeamSize) return `${minTeamSize} per team`;
  return `${minTeamSize}–${maxTeamSize} per team`;
}

export interface FormattedEventFee {
  amountPaise: number;
  display: string;
  qualifier: string | null;
}

/**
 * Formats an event fee using the shared pricing calculator and INR formatter.
 * Defaults `teamMemberCount` to `1` so `per_user_team` events clearly show
 * the per-participant rate unless an explicit team size is passed.
 */
export function getFormattedEventFee(
  event: Pick<
    EventSummary,
    'registrationType' | 'feeInHousePaise' | 'feeOuthousePaise'
  >,
  audience: AudienceType,
  teamMemberCount = 1,
): FormattedEventFee {
  const amountPaise = calculateEventFeePaise({
    audience,
    registrationType: event.registrationType,
    feeInHousePaise: event.feeInHousePaise,
    feeOuthousePaise: event.feeOuthousePaise,
    teamMemberCount,
  });

  if (event.registrationType === 'free_solo') {
    return {
      amountPaise: 0,
      display: formatInr(0),
      qualifier: 'Open entry',
    };
  }

  if (event.registrationType === 'flat_fee_team') {
    return {
      amountPaise,
      display: formatInr(amountPaise),
      qualifier: 'per team',
    };
  }

  if (event.registrationType === 'per_user_team') {
    return {
      amountPaise,
      display: formatInr(amountPaise),
      qualifier:
        teamMemberCount === 1
          ? 'per participant'
          : `for ${teamMemberCount} members`,
    };
  }

  return {
    amountPaise,
    display: formatInr(amountPaise),
    qualifier: 'per participant',
  };
}

export function formatEventSchedule(
  startsAt: string | null,
  endsAt: string | null = null,
): string | null {
  if (!startsAt) return null;

  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) return null;

  const dateFmt = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const timeFmt = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  if (!endsAt) {
    return `${dateFmt.format(start)} · ${timeFmt.format(start)}`;
  }

  const end = new Date(endsAt);
  if (Number.isNaN(end.getTime())) {
    return `${dateFmt.format(start)} · ${timeFmt.format(start)}`;
  }

  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();

  if (sameDay) {
    return `${dateFmt.format(start)} · ${timeFmt.format(start)} – ${timeFmt.format(end)}`;
  }

  return `${dateFmt.format(start)}, ${timeFmt.format(start)} – ${dateFmt.format(end)}, ${timeFmt.format(end)}`;
}
