import { createHash, randomBytes } from 'node:crypto';

export const DEFAULT_INVITATION_EXPIRY_DAYS = 7;

export function generateInviteToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashInviteToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function computeInviteExpiry(
  now: Date = new Date(),
  days: number = DEFAULT_INVITATION_EXPIRY_DAYS,
): Date {
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
}
