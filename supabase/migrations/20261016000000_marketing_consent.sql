-- Migration: Marketing email consent (opt-in only)
-- Additive only: creates two new tables and one view. It does NOT modify,
-- drop, or rewrite any existing table, column, or row.
--
-- Run this in the Supabase SQL editor (or `supabase db push`) BEFORE deploying
-- the signup/settings changes that write to these tables.
--
-- Design notes:
-- * Consent is OPT-IN. There is intentionally NO backfill: existing users have
--   no row here, and application code treats a missing row as consent=false.
--   Never mark an existing user as opted in.
-- * Accepting the Terms of Service / Privacy Policy at signup is a SEPARATE
--   checkbox and is NOT recorded as marketing consent.
-- * All writes happen server-side (Netlify Functions / edge function) via the
--   service role. Clients can only SELECT their own current state.

-- ---------------------------------------------------------------------------
-- Current state: one row per user. Created lazily (at signup or first change).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.marketing_consent (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  email_marketing_consent BOOLEAN NOT NULL DEFAULT FALSE,
  consent_source TEXT CHECK (consent_source IS NULL OR consent_source IN ('signup', 'settings', 'unsubscribe_link', 'admin')),
  consent_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_marketing_consent_email
  ON public.marketing_consent(lower(email));

-- ---------------------------------------------------------------------------
-- Append-only audit log: every consent grant/withdrawal with source + time.
-- user_id becomes NULL (row is kept, anonymized) if the account is deleted,
-- so we retain proof of the consent decision without retaining identity.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.marketing_consent_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  consent BOOLEAN NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('signup', 'settings', 'unsubscribe_link', 'admin')),
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_marketing_consent_events_user_id
  ON public.marketing_consent_events(user_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- Row Level Security.
-- marketing_consent: users may read their own row only; no client writes.
-- marketing_consent_events: no client access at all (service-role only).
-- ---------------------------------------------------------------------------
ALTER TABLE public.marketing_consent ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketing_consent_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own marketing consent"
  ON public.marketing_consent;
CREATE POLICY "Users can read their own marketing consent"
  ON public.marketing_consent
  FOR SELECT
  USING (auth.uid() = user_id);

GRANT SELECT ON public.marketing_consent TO authenticated;
REVOKE ALL ON public.marketing_consent_events FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.marketing_consent_events TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.marketing_consent TO service_role;

-- ---------------------------------------------------------------------------
-- Export view: ONLY users who explicitly opted in. Used by the
-- export-marketing-consent Netlify function and safe to query from the
-- Supabase SQL editor. security_invoker so RLS of the caller applies;
-- granted to service_role only, never to anon/authenticated.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.marketing_opted_in_users
WITH (security_invoker = on) AS
  SELECT user_id, email, consent_updated_at, consent_source
  FROM public.marketing_consent
  WHERE email_marketing_consent = TRUE;

REVOKE ALL ON public.marketing_opted_in_users FROM anon, authenticated;
GRANT SELECT ON public.marketing_opted_in_users TO service_role;
