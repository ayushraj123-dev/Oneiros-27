import { z } from 'zod';
import {
  AudienceTypeSchema,
  EventCategorySchema,
  EventTierSchema,
  MapLayerSchema,
  PaymentMethodSchema,
  RegistrationTypeSchema,
} from './enums';

export const TeammateInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email(),
});
export type TeammateInput = z.infer<typeof TeammateInputSchema>;

export const CreateRegistrationSchema = z.object({
  eventId: z.string().uuid(),
  teamName: z.string().trim().min(1).max(100).optional(),
  teammates: z.array(TeammateInputSchema).max(25).default([]),
  caReferralCode: z.string().trim().toUpperCase().max(32).optional(),
});
export type CreateRegistrationInput = z.infer<typeof CreateRegistrationSchema>;

export const UpdateRegistrationTeamSchema = z.object({
  teamName: z.string().trim().min(1).max(100).nullable().optional(),
  teammates: z.array(TeammateInputSchema).max(25),
});
export type UpdateRegistrationTeamInput = z.infer<
  typeof UpdateRegistrationTeamSchema
>;

export const RegistrationStatusSchema = z.enum([
  'confirmed',
  'pending_payment',
]);
export type RegistrationStatus = z.infer<typeof RegistrationStatusSchema>;

export const RegistrationMemberSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid().nullable(),
  name: z.string(),
  email: z.string(),
  isLeader: z.boolean(),
  isLinked: z.boolean(),
  isCurrentUser: z.boolean(),
});
export type RegistrationMember = z.infer<typeof RegistrationMemberSchema>;

export const RegistrationEventSummarySchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  tier: EventTierSchema,
  category: EventCategorySchema,
  registrationType: RegistrationTypeSchema,
  venueName: z.string().nullable(),
  prizePool: z.string().nullable(),
  minTeamSize: z.number().int().positive(),
  maxTeamSize: z.number().int().positive(),
  bannerUrl: z.string().nullable(),
  startsAt: z.string().nullable(),
  endsAt: z.string().nullable(),
});
export type RegistrationEventSummary = z.infer<
  typeof RegistrationEventSummarySchema
>;

export const RegistrationRecordSchema = z.object({
  id: z.string().uuid(),
  eventId: z.string().uuid(),
  leaderId: z.string().uuid(),
  isLeader: z.boolean(),
  teamName: z.string().nullable(),
  amountPaise: z.number().int().nonnegative(),
  paymentId: z.string().uuid().nullable(),
  isLocked: z.boolean(),
  isConfirmed: z.boolean(),
  status: RegistrationStatusSchema,
  createdAt: z.string(),
  event: RegistrationEventSummarySchema,
  members: z.array(RegistrationMemberSchema),
});
export type RegistrationRecord = z.infer<typeof RegistrationRecordSchema>;

export const CreateAccommodationSchema = z.object({
  dates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).min(1).max(10),
  eta: z.string().datetime(),
  caReferralCode: z.string().trim().toUpperCase().max(32).optional(),
});
export type CreateAccommodationInput = z.infer<typeof CreateAccommodationSchema>;

export const SubmitManualUpiSchema = z.object({
  paymentId: z.string().uuid(),
  utrNumber: z.string().regex(/^\d{12}$/, 'UTR must be exactly 12 digits'),
  screenshotObjectKey: z.string().min(1),
});
export type SubmitManualUpiInput = z.infer<typeof SubmitManualUpiSchema>;

export const EventQuerySchema = z.object({
  tier: EventTierSchema.optional(),
  category: EventCategorySchema.optional(),
  pricing: z.enum(['free', 'paid']).optional(),
  mode: z.enum(['solo', 'team']).optional(),
  audience: AudienceTypeSchema.optional(),
});
export type EventQuery = z.infer<typeof EventQuerySchema>;

export const EventCoordinatorSchema = z.object({
  name: z.string(),
  phone: z.string().optional(),
  email: z.string().optional(),
});
export type EventCoordinator = z.infer<typeof EventCoordinatorSchema>;

export const EventSummarySchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  tier: EventTierSchema,
  category: EventCategorySchema,
  registrationType: RegistrationTypeSchema,
  feeInHousePaise: z.number().int().nonnegative(),
  feeOuthousePaise: z.number().int().nonnegative(),
  minTeamSize: z.number().int().positive(),
  maxTeamSize: z.number().int().positive(),
  prizePool: z.string().nullable(),
  venueName: z.string().nullable(),
  mapPinId: z.string().uuid().nullable(),
  rulebookUrl: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  startsAt: z.string().nullable(),
});
export type EventSummary = z.infer<typeof EventSummarySchema>;

export const EventDetailSchema = EventSummarySchema.extend({
  capacity: z.number().int().nonnegative().nullable(),
  registeredCount: z.number().int().nonnegative(),
  externalTicketUrl: z.string().nullable(),
  coordinators: z.array(EventCoordinatorSchema),
  endsAt: z.string().nullable(),
});
export type EventDetail = z.infer<typeof EventDetailSchema>;

export const EventListResponseSchema = z.object({
  items: z.array(EventSummarySchema),
  filters: EventQuerySchema,
});
export type EventListResponse = z.infer<typeof EventListResponseSchema>;

export const MapPinSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  layer: MapLayerSchema,
  audienceVisibility: z.enum(['all', 'in_house', 'outhouse']),
  description: z.string().nullable(),
  x: z.number(),
  y: z.number(),
});
export type MapPin = z.infer<typeof MapPinSchema>;

export const PaymentInitiateSchema = z.object({
  method: PaymentMethodSchema,
  registrationIds: z.array(z.string().uuid()).default([]),
  accommodationBookingId: z.string().uuid().optional(),
  caReferralCode: z.string().trim().toUpperCase().max(32).optional(),
});
export type PaymentInitiateInput = z.infer<typeof PaymentInitiateSchema>;
