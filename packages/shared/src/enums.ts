import { z } from 'zod';

export const AudienceTypeSchema = z.enum(['in_house', 'outhouse']);
export type AudienceType = z.infer<typeof AudienceTypeSchema>;

export const UserRoleSchema = z.enum([
  'participant',
  'super_admin',
  'hostel_admin',
  'dsw_admin',
  'club_portal',
]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const EventCategorySchema = z.enum(['technical', 'cultural', 'other']);
export type EventCategory = z.infer<typeof EventCategorySchema>;

export const EventTierSchema = z.enum(['major', 'minor']);
export type EventTier = z.infer<typeof EventTierSchema>;

export const RegistrationTypeSchema = z.enum([
  'free_solo',
  'paid_solo',
  'flat_fee_team',
  'per_user_team',
]);
export type RegistrationType = z.infer<typeof RegistrationTypeSchema>;

export const TeamStatusSchema = z.enum([
  'pending_payment',
  'forming',
  'complete',
  'cancelled',
]);
export type TeamStatus = z.infer<typeof TeamStatusSchema>;

export const InvitationStatusSchema = z.enum([
  'pending',
  'accepted',
  'rejected',
  'revoked',
  'expired',
]);
export type InvitationStatus = z.infer<typeof InvitationStatusSchema>;

export const PaymentMethodSchema = z.enum(['ccavenue', 'upi_manual']);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export const PaymentStatusSchema = z.enum([
  'pending',
  'submitted',
  'verified',
  'failed',
  'rejected',
]);
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;

export const DocumentStatusSchema = z.enum([
  'not_uploaded',
  'pending_review',
  'verified',
  'rejected',
]);
export type DocumentStatus = z.infer<typeof DocumentStatusSchema>;

export const CheckInStatusSchema = z.enum([
  'not_arrived',
  'checked_in',
  'checked_out',
]);
export type CheckInStatus = z.infer<typeof CheckInStatusSchema>;

export const MapLayerSchema = z.enum([
  'venues',
  'facilities',
  'barricades_gates',
]);
export type MapLayer = z.infer<typeof MapLayerSchema>;
