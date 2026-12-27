CREATE TYPE "public"."audience_type" AS ENUM('in_house', 'outhouse');--> statement-breakpoint
CREATE TYPE "public"."check_in_status" AS ENUM('not_arrived', 'checked_in', 'checked_out');--> statement-breakpoint
CREATE TYPE "public"."document_status" AS ENUM('not_uploaded', 'pending_review', 'verified', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."event_category" AS ENUM('technical', 'cultural', 'other');--> statement-breakpoint
CREATE TYPE "public"."event_tier" AS ENUM('major', 'minor');--> statement-breakpoint
CREATE TYPE "public"."invitation_status" AS ENUM('pending', 'accepted', 'rejected', 'revoked', 'expired');--> statement-breakpoint
CREATE TYPE "public"."map_layer" AS ENUM('venues', 'facilities', 'barricades_gates');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('ccavenue', 'upi_manual');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('pending', 'submitted', 'verified', 'failed', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."registration_type" AS ENUM('free_solo', 'paid_solo', 'flat_fee_team', 'per_user_team');--> statement-breakpoint
CREATE TYPE "public"."team_status" AS ENUM('pending_payment', 'forming', 'complete', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('participant', 'super_admin', 'hostel_admin', 'dsw_admin', 'club_portal');--> statement-breakpoint
CREATE TABLE "accommodation_bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"dates" date[] NOT NULL,
	"eta" timestamp with time zone NOT NULL,
	"amount_paise" integer NOT NULL,
	"payment_id" uuid,
	"document_status" "document_status" DEFAULT 'not_uploaded' NOT NULL,
	"id_document_object_keys" text[] DEFAULT '{}' NOT NULL,
	"room_number" text,
	"wifi_credential_id" uuid,
	"gatepass_unlocked" boolean DEFAULT false NOT NULL,
	"check_in_status" "check_in_status" DEFAULT 'not_arrived' NOT NULL,
	"checked_in_at" timestamp with time zone,
	"checked_out_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accommodation_amount_paise_check" CHECK ("accommodation_bookings"."amount_paise" >= 0)
);
--> statement-breakpoint
CREATE TABLE "ca_referral_credits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"payment_id" uuid NOT NULL,
	"referral_code" text NOT NULL,
	"synced_to_ca_portal_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clubs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"contact_email" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clubs_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"tier" "event_tier" DEFAULT 'minor' NOT NULL,
	"category" "event_category" NOT NULL,
	"club_id" uuid,
	"registration_type" "registration_type" NOT NULL,
	"fee_in_house_paise" integer DEFAULT 0 NOT NULL,
	"fee_outhouse_paise" integer DEFAULT 0 NOT NULL,
	"min_team_size" integer DEFAULT 1 NOT NULL,
	"max_team_size" integer DEFAULT 1 NOT NULL,
	"allow_mixed_teams" boolean DEFAULT false NOT NULL,
	"capacity" integer,
	"registered_count" integer DEFAULT 0 NOT NULL,
	"prize_pool" text,
	"venue_name" text,
	"map_pin_id" uuid,
	"banner_url" text,
	"rulebook_url" text,
	"external_ticket_url" text,
	"coordinators" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"is_published" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_min_team_size_check" CHECK ("events"."min_team_size" >= 1),
	CONSTRAINT "events_max_team_size_check" CHECK ("events"."max_team_size" >= "events"."min_team_size"),
	CONSTRAINT "events_fee_in_house_check" CHECK ("events"."fee_in_house_paise" >= 0),
	CONSTRAINT "events_fee_outhouse_check" CHECK ("events"."fee_outhouse_paise" >= 0),
	CONSTRAINT "events_registered_count_check" CHECK ("events"."registered_count" >= 0),
	CONSTRAINT "events_capacity_check" CHECK ("events"."capacity" IS NULL OR "events"."capacity" >= 0),
	CONSTRAINT "events_dates_check" CHECK ("events"."starts_at" IS NULL OR "events"."ends_at" IS NULL OR "events"."starts_at" <= "events"."ends_at")
);
--> statement-breakpoint
CREATE TABLE "map_pins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"layer" "map_layer" NOT NULL,
	"audience_visibility" text DEFAULT 'all' NOT NULL,
	"description" text,
	"x" double precision NOT NULL,
	"y" double precision NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"method" "payment_method" NOT NULL,
	"status" "payment_status" DEFAULT 'pending' NOT NULL,
	"amount_paise" integer NOT NULL,
	"currency" text DEFAULT 'INR' NOT NULL,
	"gateway_order_id" text,
	"gateway_tracking_id" text,
	"gateway_payload" jsonb,
	"utr_number" text,
	"screenshot_object_key" text,
	"ca_referral_code" text,
	"verified_by_id" uuid,
	"verified_at" timestamp with time zone,
	"rejection_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_amount_paise_check" CHECK ("payments"."amount_paise" >= 0)
);
--> statement-breakpoint
CREATE TABLE "registration_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" uuid,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"is_leader" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "registrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"leader_id" uuid NOT NULL,
	"audience_type" "audience_type" NOT NULL,
	"team_name" text,
	"intended_team_size" integer DEFAULT 1 NOT NULL,
	"paid_seat_count" integer,
	"team_status" "team_status" DEFAULT 'pending_payment' NOT NULL,
	"amount_paise" integer DEFAULT 0 NOT NULL,
	"payment_id" uuid,
	"is_locked" boolean DEFAULT false NOT NULL,
	"is_confirmed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "registrations_id_event_unique" UNIQUE("id","event_id"),
	CONSTRAINT "registrations_intended_team_size_check" CHECK ("registrations"."intended_team_size" >= 1),
	CONSTRAINT "registrations_paid_seat_count_check" CHECK ("registrations"."paid_seat_count" IS NULL OR "registrations"."paid_seat_count" >= 1),
	CONSTRAINT "registrations_amount_paise_check" CHECK ("registrations"."amount_paise" >= 0),
	CONSTRAINT "registrations_paid_seats_le_intended_check" CHECK ("registrations"."paid_seat_count" IS NULL OR "registrations"."paid_seat_count" <= "registrations"."intended_team_size")
);
--> statement-breakpoint
CREATE TABLE "team_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"invited_by_user_id" uuid NOT NULL,
	"invited_email" text NOT NULL,
	"token_hash" text NOT NULL,
	"status" "invitation_status" DEFAULT 'pending' NOT NULL,
	"accepted_by_user_id" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"responded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"college_name" text,
	"audience_type" "audience_type" NOT NULL,
	"role" "user_role" DEFAULT 'participant' NOT NULL,
	"club_id" uuid,
	"email_verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wifi_credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ssid" text NOT NULL,
	"username" text NOT NULL,
	"password" text NOT NULL,
	"batch_label" text,
	"assigned_user_id" uuid,
	"assigned_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "accommodation_bookings" ADD CONSTRAINT "accommodation_bookings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accommodation_bookings" ADD CONSTRAINT "accommodation_bookings_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accommodation_bookings" ADD CONSTRAINT "accommodation_bookings_wifi_credential_id_wifi_credentials_id_fk" FOREIGN KEY ("wifi_credential_id") REFERENCES "public"."wifi_credentials"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ca_referral_credits" ADD CONSTRAINT "ca_referral_credits_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_map_pin_id_map_pins_id_fk" FOREIGN KEY ("map_pin_id") REFERENCES "public"."map_pins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_verified_by_id_users_id_fk" FOREIGN KEY ("verified_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registration_members" ADD CONSTRAINT "registration_members_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registration_members" ADD CONSTRAINT "registration_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registration_members" ADD CONSTRAINT "reg_members_reg_event_fk" FOREIGN KEY ("registration_id","event_id") REFERENCES "public"."registrations"("id","event_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_leader_id_users_id_fk" FOREIGN KEY ("leader_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_invitations" ADD CONSTRAINT "team_invitations_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_invitations" ADD CONSTRAINT "team_invitations_invited_by_user_id_users_id_fk" FOREIGN KEY ("invited_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_invitations" ADD CONSTRAINT "team_invitations_accepted_by_user_id_users_id_fk" FOREIGN KEY ("accepted_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_invitations" ADD CONSTRAINT "team_invitations_reg_event_fk" FOREIGN KEY ("registration_id","event_id") REFERENCES "public"."registrations"("id","event_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wifi_credentials" ADD CONSTRAINT "wifi_credentials_assigned_user_id_users_id_fk" FOREIGN KEY ("assigned_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accommodation_user_idx" ON "accommodation_bookings" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "accommodation_doc_status_idx" ON "accommodation_bookings" USING btree ("document_status");--> statement-breakpoint
CREATE UNIQUE INDEX "ca_credit_payment_unique_idx" ON "ca_referral_credits" USING btree ("payment_id");--> statement-breakpoint
CREATE INDEX "ca_credit_code_idx" ON "ca_referral_credits" USING btree ("referral_code");--> statement-breakpoint
CREATE UNIQUE INDEX "events_slug_unique_idx" ON "events" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "events_tier_category_idx" ON "events" USING btree ("tier","category");--> statement-breakpoint
CREATE INDEX "events_club_idx" ON "events" USING btree ("club_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payments_utr_unique_idx" ON "payments" USING btree ("utr_number");--> statement-breakpoint
CREATE UNIQUE INDEX "payments_gateway_order_unique_idx" ON "payments" USING btree ("gateway_order_id");--> statement-breakpoint
CREATE INDEX "payments_status_idx" ON "payments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "reg_members_email_idx" ON "registration_members" USING btree ("email");--> statement-breakpoint
CREATE INDEX "reg_members_registration_idx" ON "registration_members" USING btree ("registration_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reg_members_event_user_unique_idx" ON "registration_members" USING btree ("event_id","user_id") WHERE "registration_members"."user_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "reg_members_event_email_lower_unique_idx" ON "registration_members" USING btree ("event_id",lower(btrim("email")));--> statement-breakpoint
CREATE INDEX "registrations_event_idx" ON "registrations" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "registrations_leader_idx" ON "registrations" USING btree ("leader_id");--> statement-breakpoint
CREATE UNIQUE INDEX "team_invitations_token_hash_unique_idx" ON "team_invitations" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "team_invitations_reg_status_idx" ON "team_invitations" USING btree ("registration_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "team_invitations_reg_email_pending_unique_idx" ON "team_invitations" USING btree ("registration_id",lower(btrim("invited_email"))) WHERE "team_invitations"."status" = 'pending';--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower_unique_idx" ON "users" USING btree (lower(btrim("email")));--> statement-breakpoint
CREATE UNIQUE INDEX "wifi_username_unique_idx" ON "wifi_credentials" USING btree ("username");