import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const audienceTypeEnum = pgEnum('audience_type', ['in_house', 'outhouse']);

export const userRoleEnum = pgEnum('user_role', [
  'participant',
  'super_admin',
  'hostel_admin',
  'dsw_admin',
  'club_portal',
]);

export const eventTierEnum = pgEnum('event_tier', ['major', 'minor']);

export const eventCategoryEnum = pgEnum('event_category', [
  'technical',
  'cultural',
  'other',
]);

export const registrationTypeEnum = pgEnum('registration_type', [
  'free_solo',
  'paid_solo',
  'flat_fee_team',
  'per_user_team',
]);

export const teamStatusEnum = pgEnum('team_status', [
  'pending_payment',
  'forming',
  'complete',
  'cancelled',
]);

export const invitationStatusEnum = pgEnum('invitation_status', [
  'pending',
  'accepted',
  'rejected',
  'revoked',
  'expired',
]);

export const paymentMethodEnum = pgEnum('payment_method', [
  'ccavenue',
  'upi_manual',
]);

export const paymentStatusEnum = pgEnum('payment_status', [
  'pending',
  'submitted',
  'verified',
  'failed',
  'rejected',
]);

export const documentStatusEnum = pgEnum('document_status', [
  'not_uploaded',
  'pending_review',
  'verified',
  'rejected',
]);

export const checkInStatusEnum = pgEnum('check_in_status', [
  'not_arrived',
  'checked_in',
  'checked_out',
]);

export const mapLayerEnum = pgEnum('map_layer', [
  'venues',
  'facilities',
  'barricades_gates',
]);

export const clubs = pgTable('clubs', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  contactEmail: text('contact_email'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}).enableRLS();

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull(),
    name: text('name').notNull(),
    phone: text('phone'),
    collegeName: text('college_name'),
    audienceType: audienceTypeEnum('audience_type').notNull(),
    role: userRoleEnum('role').default('participant').notNull(),
    clubId: uuid('club_id').references(() => clubs.id, { onDelete: 'set null' }),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('users_email_lower_unique_idx').on(sql`lower(btrim(${t.email}))`),
  ],
).enableRLS();

export const mapPins = pgTable('map_pins', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  layer: mapLayerEnum('layer').notNull(),
  audienceVisibility: text('audience_visibility').default('all').notNull(),
  description: text('description'),
  x: doublePrecision('x').notNull(),
  y: doublePrecision('y').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}).enableRLS();

export const events = pgTable(
  'events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    tier: eventTierEnum('tier').default('minor').notNull(),
    category: eventCategoryEnum('category').notNull(),
    clubId: uuid('club_id').references(() => clubs.id, { onDelete: 'set null' }),
    registrationType: registrationTypeEnum('registration_type').notNull(),
    feeInHousePaise: integer('fee_in_house_paise').default(0).notNull(),
    feeOuthousePaise: integer('fee_outhouse_paise').default(0).notNull(),
    minTeamSize: integer('min_team_size').default(1).notNull(),
    maxTeamSize: integer('max_team_size').default(1).notNull(),
    allowMixedTeams: boolean('allow_mixed_teams').default(false).notNull(),
    capacity: integer('capacity'),
    registeredCount: integer('registered_count').default(0).notNull(),
    prizePool: text('prize_pool'),
    venueName: text('venue_name'),
    mapPinId: uuid('map_pin_id').references(() => mapPins.id, { onDelete: 'set null' }),
    bannerUrl: text('banner_url'),
    rulebookUrl: text('rulebook_url'),
    externalTicketUrl: text('external_ticket_url'),
    coordinators: jsonb('coordinators')
      .$type<Array<{ name: string; phone?: string; email?: string }>>()
      .default([])
      .notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    isPublished: boolean('is_published').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('events_slug_unique_idx').on(t.slug),
    index('events_tier_category_idx').on(t.tier, t.category),
    index('events_club_idx').on(t.clubId),
    check('events_min_team_size_check', sql`${t.minTeamSize} >= 1`),
    check(
      'events_max_team_size_check',
      sql`${t.maxTeamSize} >= ${t.minTeamSize}`,
    ),
    check('events_fee_in_house_check', sql`${t.feeInHousePaise} >= 0`),
    check('events_fee_outhouse_check', sql`${t.feeOuthousePaise} >= 0`),
    check('events_registered_count_check', sql`${t.registeredCount} >= 0`),
    check(
      'events_capacity_check',
      sql`${t.capacity} IS NULL OR ${t.capacity} >= 0`,
    ),
    check(
      'events_dates_check',
      sql`${t.startsAt} IS NULL OR ${t.endsAt} IS NULL OR ${t.startsAt} <= ${t.endsAt}`,
    ),
  ],
).enableRLS();

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'restrict' })
      .notNull(),
    method: paymentMethodEnum('method').notNull(),
    status: paymentStatusEnum('status').default('pending').notNull(),
    amountPaise: integer('amount_paise').notNull(),
    currency: text('currency').default('INR').notNull(),
    // CCAvenue fields
    gatewayOrderId: text('gateway_order_id'),
    gatewayTrackingId: text('gateway_tracking_id'),
    gatewayPayload: jsonb('gateway_payload').$type<Record<string, unknown>>(),
    // Manual UPI QR fallback fields
    utrNumber: text('utr_number'),
    screenshotObjectKey: text('screenshot_object_key'),
    // Optional Outhouse CA referral code (credited on verified payment)
    caReferralCode: text('ca_referral_code'),
    verifiedById: uuid('verified_by_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    rejectionReason: text('rejection_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('payments_utr_unique_idx').on(t.utrNumber),
    uniqueIndex('payments_gateway_order_unique_idx').on(t.gatewayOrderId),
    index('payments_status_idx').on(t.status),
    check('payments_amount_paise_check', sql`${t.amountPaise} >= 0`),
  ],
).enableRLS();

export const registrations = pgTable(
  'registrations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .references(() => events.id, { onDelete: 'restrict' })
      .notNull(),
    leaderId: uuid('leader_id')
      .references(() => users.id, { onDelete: 'restrict' })
      .notNull(),
    audienceType: audienceTypeEnum('audience_type').notNull(),
    teamName: text('team_name'),
    intendedTeamSize: integer('intended_team_size').default(1).notNull(),
    paidSeatCount: integer('paid_seat_count'),
    teamStatus: teamStatusEnum('team_status')
      .default('pending_payment')
      .notNull(),
    amountPaise: integer('amount_paise').default(0).notNull(),
    paymentId: uuid('payment_id').references(() => payments.id, {
      onDelete: 'set null',
    }),
    isLocked: boolean('is_locked').default(false).notNull(),
    isConfirmed: boolean('is_confirmed').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('registrations_event_idx').on(t.eventId),
    index('registrations_leader_idx').on(t.leaderId),
    unique('registrations_id_event_unique').on(t.id, t.eventId),
    uniqueIndex('registrations_payment_id_unique_idx')
      .on(t.paymentId)
      .where(sql`${t.paymentId} IS NOT NULL`),
    check('registrations_intended_team_size_check', sql`${t.intendedTeamSize} >= 1`),
    check(
      'registrations_paid_seat_count_check',
      sql`${t.paidSeatCount} IS NULL OR ${t.paidSeatCount} >= 1`,
    ),
    check('registrations_amount_paise_check', sql`${t.amountPaise} >= 0`),
    check(
      'registrations_paid_seats_le_intended_check',
      sql`${t.paidSeatCount} IS NULL OR ${t.paidSeatCount} <= ${t.intendedTeamSize}`,
    ),
  ],
).enableRLS();

export const registrationMembers = pgTable(
  'registration_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    registrationId: uuid('registration_id').notNull(),
    eventId: uuid('event_id')
      .references(() => events.id, { onDelete: 'restrict' })
      .notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    email: text('email').notNull(),
    isLeader: boolean('is_leader').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      name: 'reg_members_reg_event_fk',
      columns: [t.registrationId, t.eventId],
      foreignColumns: [registrations.id, registrations.eventId],
    }).onDelete('cascade'),
    index('reg_members_email_idx').on(t.email),
    index('reg_members_registration_idx').on(t.registrationId),
    uniqueIndex('reg_members_event_user_unique_idx')
      .on(t.eventId, t.userId)
      .where(sql`${t.userId} IS NOT NULL`),
    uniqueIndex('reg_members_event_email_lower_unique_idx').on(
      t.eventId,
      sql`lower(btrim(${t.email}))`,
    ),
  ],
).enableRLS();

export const teamInvitations = pgTable(
  'team_invitations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    registrationId: uuid('registration_id').notNull(),
    eventId: uuid('event_id')
      .references(() => events.id, { onDelete: 'restrict' })
      .notNull(),
    invitedByUserId: uuid('invited_by_user_id')
      .references(() => users.id, { onDelete: 'restrict' })
      .notNull(),
    invitedEmail: text('invited_email').notNull(),
    tokenHash: text('token_hash').notNull(),
    status: invitationStatusEnum('status').default('pending').notNull(),
    acceptedByUserId: uuid('accepted_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      name: 'team_invitations_reg_event_fk',
      columns: [t.registrationId, t.eventId],
      foreignColumns: [registrations.id, registrations.eventId],
    }).onDelete('cascade'),
    uniqueIndex('team_invitations_token_hash_unique_idx').on(t.tokenHash),
    index('team_invitations_reg_status_idx').on(t.registrationId, t.status),
    uniqueIndex('team_invitations_reg_email_pending_unique_idx')
      .on(t.registrationId, sql`lower(btrim(${t.invitedEmail}))`)
      .where(sql`${t.status} = 'pending'`),
  ],
).enableRLS();

export const wifiCredentials = pgTable(
  'wifi_credentials',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ssid: text('ssid').notNull(),
    username: text('username').notNull(),
    password: text('password').notNull(),
    batchLabel: text('batch_label'),
    assignedUserId: uuid('assigned_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    assignedAt: timestamp('assigned_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('wifi_username_unique_idx').on(t.username)],
).enableRLS();

export const accommodationBookings = pgTable(
  'accommodation_bookings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'restrict' })
      .notNull(),
    dates: date('dates').array().notNull(),
    eta: timestamp('eta', { withTimezone: true }).notNull(),
    amountPaise: integer('amount_paise').notNull(),
    paymentId: uuid('payment_id').references(() => payments.id, {
      onDelete: 'set null',
    }),
    documentStatus: documentStatusEnum('document_status')
      .default('not_uploaded')
      .notNull(),
    idDocumentObjectKeys: text('id_document_object_keys')
      .array()
      .default([])
      .notNull(),
    roomNumber: text('room_number'),
    wifiCredentialId: uuid('wifi_credential_id').references(
      () => wifiCredentials.id,
      { onDelete: 'set null' },
    ),
    gatepassUnlocked: boolean('gatepass_unlocked').default(false).notNull(),
    checkInStatus: checkInStatusEnum('check_in_status')
      .default('not_arrived')
      .notNull(),
    checkedInAt: timestamp('checked_in_at', { withTimezone: true }),
    checkedOutAt: timestamp('checked_out_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('accommodation_user_idx').on(t.userId),
    index('accommodation_doc_status_idx').on(t.documentStatus),
    check('accommodation_amount_paise_check', sql`${t.amountPaise} >= 0`),
  ],
).enableRLS();

export const caReferralCredits = pgTable(
  'ca_referral_credits',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    paymentId: uuid('payment_id')
      .references(() => payments.id, { onDelete: 'restrict' })
      .notNull(),
    referralCode: text('referral_code').notNull(),
    syncedToCaPortalAt: timestamp('synced_to_ca_portal_at', {
      withTimezone: true,
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('ca_credit_payment_unique_idx').on(t.paymentId),
    index('ca_credit_code_idx').on(t.referralCode),
  ],
).enableRLS();
