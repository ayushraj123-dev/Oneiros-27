import type { AudienceType, RegistrationType } from './enums';

export interface FeeInput {
  audience: AudienceType;
  registrationType: RegistrationType;
  feeInHousePaise: number;
  feeOuthousePaise: number;
  teamMemberCount: number;
}

/**
 * Computes event fee in paise (integer currency unit to avoid float bugs).
 */
export function calculateEventFeePaise(input: FeeInput): number {
  if (input.registrationType === 'free_solo') return 0;

  const baseFee =
    input.audience === 'in_house'
      ? input.feeInHousePaise
      : input.feeOuthousePaise;

  if (input.registrationType === 'per_user_team') {
    return baseFee * Math.max(1, input.teamMemberCount);
  }

  return baseFee;
}

/**
 * Computes Outhouse accommodation total in paise (per-day flat rate).
 * In-House students are not eligible for accommodation.
 */
export function calculateAccommodationFeePaise(
  perDayRatePaise: number,
  dayCount: number,
): number {
  return Math.max(0, perDayRatePaise) * Math.max(0, dayCount);
}

export function formatInr(paise: number): string {
  if (paise <= 0) return 'Free';
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}
