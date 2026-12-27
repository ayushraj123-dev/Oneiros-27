# Oneiros 2027 — Registration Lifecycle & Database Operations

This document describes the implemented event registration lifecycle, security invariants, cross-module contracts, known limitations, and secure Supabase migration workflow.

## 1. Registration Lifecycle & States

Registrations progress through four `team_status` enum states:

| State | Meaning |
| --- | --- |
| `pending_payment` | Created by a verified leader; payment is not yet verified. Teammate invitations are blocked. |
| `forming` | Payment verified (or zero-cost team confirmed), `paid_seat_count` locked, and open seats remain (`filled < paid_seat_count`). |
| `complete` | All paid seats are filled (`filled === paid_seat_count`), including `free_solo`, `paid_solo`, and full teams. |
| `cancelled` | Reserved state; preserved by `computeTeamStatus()`. Cancellation/refund endpoints are deferred (see Section 8). |

### Leader-Paid Team Registration
1. Leader creates a registration with `eventId`, optional `teamName`, and `intendedTeamSize` (leader is always counted as `1`).
2. Teammates are **not** collected before payment.
3. The server computes `amountPaise` in integer paise from PostgreSQL event pricing and the leader's verified database `audienceType`:
   - `free_solo`: `0` paise, immediately `complete` with `paidSeatCount = 1`.
   - `paid_solo`: fixed single fee, `pending_payment` until verified payment.
   - `flat_fee_team`: one fixed team fee regardless of `intendedTeamSize`.
   - `per_user_team`: `feePerUser * intendedTeamSize`.
4. Before payment attachment or confirmation, the leader may update `teamName` and `intendedTeamSize` via `PATCH /v1/registrations/:id/team` (`SELECT ... FOR UPDATE` + conditional `UPDATE`).
5. Once verified payment is attached (or a zero-cost team is confirmed), `isLocked = true`, `isConfirmed = true`, `paidSeatCount = intendedTeamSize`, and team size/pricing are immutable for v1.

## 2. Paid-Seat & Invitation Rules
- **Post-payment gate:** `POST /v1/registrations/:id/invitations` checks actual `payments.status === 'verified'` in PostgreSQL (unless the team is a confirmed zero-cost team).
- **Seat accounting:** `filled_members + active_pending_invitations < paid_seat_count`.
- **Token storage:** Raw tokens are generated with `crypto.randomBytes(32)` and returned **once**. Only SHA-256 hashes (`token_hash`) are stored in `team_invitations`.
- **Default expiry:** 7 days from creation.
- **Lazy expiry + background worker:** Even before the background expiry job runs:
  - `createInvitation()` lazily marks overdue `pending` rows for that registration as `expired` inside the `FOR UPDATE` transaction before counting active pending seats.
  - `acceptInvitation()` and `rejectInvitation()` reject overdue tokens (`409 Conflict`) and mark them `expired`.
  - `previewInvitation()` and `listInvitations()` report effective status `'expired'` when `expiresAt <= now`.
  - `RegistrationsService.expirePendingInvitations()` remains available for future BullMQ scheduling.
- **Lock ordering:** Transactions lock `registrations` first, then `team_invitations` to prevent deadlocks.

## 3. Verified Identity & Mixed-Team Pricing Assumption
- Both `create()` and `acceptInvitation()` require `users.emailVerifiedAt IS NOT NULL` in PostgreSQL.
- `audienceType` (`in_house` / `outhouse`) is always read from the database user row and snapshotted onto `registrations.audience_type` — never trusted from client input.
- `events.allowMixedTeams` defaults to `false`. When `false`, invite acceptance rejects cross-audience users (`403 Forbidden`).
- **v1 Mixed-Team Pricing Assumption:** When `events.allowMixedTeams` is `true`, the leader's snapshotted fee remains authoritative for v1; dynamic cross-audience repricing is not implemented.

## 4. Database-Level Duplicate Protection
| Protection | Database Object |
| --- | --- |
| Case-insensitive user email uniqueness | `users_email_lower_unique_idx` (`lower(btrim(email))`) |
| One registration per verified user per event | `reg_members_event_user_unique_idx` (`(event_id, user_id) WHERE user_id IS NOT NULL`) |
| One normalized email per event | `reg_members_event_email_lower_unique_idx` (`(event_id, lower(btrim(email)))`) |
| One pending invite per email per registration | `team_invitations_reg_email_pending_unique_idx` (`(registration_id, lower(btrim(invited_email))) WHERE status = 'pending'`) |
| Single-use invite token hash | `team_invitations_token_hash_unique_idx` |
| Same registration/event pair integrity | Composite FKs `reg_members_reg_event_fk` & `team_invitations_reg_event_fk` |
| One registration per non-null payment | `registrations_payment_id_unique_idx` (`(payment_id) WHERE payment_id IS NOT NULL`, migration `0002`) |

## 5. `PaymentsModule` Integration Contract
`RegistrationsService.confirmVerifiedPayment(registrationId, paymentId)` is an **internal service method** (never expose it directly as an HTTP endpoint).

When called by `PaymentsModule` after gateway or manual UPI verification:
1. Opens a PostgreSQL transaction and locks the `registrations` row `FOR UPDATE`.
2. Reads the `payments` row directly from PostgreSQL.
3. Enforces:
   - `payment.status === 'verified'` (`409 Conflict` otherwise)
   - `payment.currency === 'INR'` (`409 Conflict` otherwise)
   - `payment.userId === registration.leaderId` (`403 Forbidden` otherwise)
   - `payment.amountPaise === registration.amountPaise` (`409 Conflict` otherwise)
4. Supports idempotent repeat calls for the same `(registrationId, paymentId)`.
5. Rejects attaching a different `paymentId` to an already-confirmed registration (`409 Conflict`).
6. Rejects reusing a `paymentId` already attached to another registration both via an in-transaction pre-check and by mapping PostgreSQL SQLSTATE `23505` on `registrations_payment_id_unique_idx` to `409 Conflict` (unrelated DB errors are rethrown).

> **Important Security Requirement:** `registrations_payment_id_unique_idx` only prevents reusing the same `payment_id` across multiple rows in `registrations`. It does **not** guarantee that a payment was created for the intended registration or prevent reusing a payment across different payment-consuming modules (e.g., `accommodation_bookings`). `PaymentsModule` **must** bind each payment record to its intended target registration ID and payment purpose before invoking `confirmVerifiedPayment()`.

## 6. Configured Capacity Limitation
- Events with `capacity = NULL` continue to accept registrations normally.
- Events with a **non-null `capacity`** are currently rejected with `409 Conflict` in `RegistrationsService.create()` so the system never silently ignores a configured cap before atomic capacity enforcement/reservation semantics are approved and implemented.
- No arbitrary reservation timeout is introduced.

## 7. Deferred Policies (Organizer Decisions Required)
- Atomic event-wide capacity enforcement and seat-release rules.
- Registration and team-edit deadline timestamps.
- Cancellation, refund, and post-cancellation seat-release policies.
- Dynamic pricing for `allowMixedTeams: true` events (if changed from the leader-audience snapshot).
- BullMQ cron scheduling for `expirePendingInvitations()`.

## 8. Secure Supabase Setup & Migration Workflow
- **Direct access hardening (`0001_database_access_hardening`):** RLS is enabled on all 11 application tables without permissive policies (and without `FORCE ROW LEVEL SECURITY`, preserving trusted backend access). Direct table privileges are revoked from `PUBLIC` and, where present, `anon`, `authenticated`, and `service_role`.
- **Verified TLS:** Remote database connections require `SUPABASE_CA_CERT_PATH` and enforce certificate + hostname verification (`rejectUnauthorized: true`). Never use `rejectUnauthorized: false` or `NODE_TLS_REJECT_UNAUTHORIZED=0`.
- **Never commit or print secrets:** Keep `DATABASE_URL`, `SUPABASE_MIGRATION_URL`, and `SUPABASE_CA_CERT_PATH` in git-ignored `.env` files.
- **Do not run `db:push` or `db:seed` against shared Supabase.** Always use reviewed Drizzle SQL migrations:

```bash
# 1. Read-only preflight before applying migration 0002
npm run db:preflight:payments --workspace=@oneiros/db

# 2. Apply migrations using the dedicated TLS-verified Supabase config
npx drizzle-kit migrate --config packages/db/drizzle-supabase.config.ts
```

For local isolated testing, point `DATABASE_URL` to a disposable local PostgreSQL database (`localhost:5432`) and never target shared Supabase with general integration test suites.
