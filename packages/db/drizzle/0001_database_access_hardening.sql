ALTER TABLE "accommodation_bookings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ca_referral_credits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clubs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "map_pins" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "registration_members" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "registrations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "team_invitations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "wifi_credentials" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
-- Revoke direct table privileges from PUBLIC on all 11 application tables.
REVOKE ALL ON TABLE
  "public"."users",
  "public"."clubs",
  "public"."events",
  "public"."map_pins",
  "public"."payments",
  "public"."registrations",
  "public"."registration_members",
  "public"."team_invitations",
  "public"."accommodation_bookings",
  "public"."wifi_credentials",
  "public"."ca_referral_credits"
FROM PUBLIC;--> statement-breakpoint
-- Revoke direct table privileges from Supabase API roles where those roles exist.
-- Handled gracefully on local PostgreSQL where these roles are absent.
DO $$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format(
        'REVOKE ALL ON TABLE
          public.users,
          public.clubs,
          public.events,
          public.map_pins,
          public.payments,
          public.registrations,
          public.registration_members,
          public.team_invitations,
          public.accommodation_bookings,
          public.wifi_credentials,
          public.ca_referral_credits
        FROM %I',
        role_name
      );
    END IF;
  END LOOP;
END $$;
