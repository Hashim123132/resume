-- Migration: Brevo marketing-consent synchronization
-- Run in the Supabase SQL editor AFTER 20261016000000_marketing_consent.sql.
-- This file is intentionally gitignored; run it manually.
--
-- Additive only:
-- * marketing_consent gains brevo_synced_at + brevo_sync_status so failed or
--   conflicted syncs are visible and can be reconciled (never silent).
-- * consent sources gain 'brevo_webhook' (Brevo-side unsubscribes).
-- * brevo_webhook_events: idempotency ledger for the Brevo webhook endpoint.
-- * marketing_opted_in_users view gains the sync columns.

-- ---------------------------------------------------------------------------
-- 1. Sync status columns on marketing_consent
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'marketing_consent'
  ) THEN
    ALTER TABLE public.marketing_consent
      ADD COLUMN IF NOT EXISTS brevo_synced_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS brevo_sync_status TEXT;

    ALTER TABLE public.marketing_consent
      DROP CONSTRAINT IF EXISTS marketing_consent_brevo_sync_status_check;
    ALTER TABLE public.marketing_consent
      ADD CONSTRAINT marketing_consent_brevo_sync_status_check
      CHECK (brevo_sync_status IS NULL OR brevo_sync_status IN ('synced', 'failed', 'conflict'));
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Allow 'brevo_webhook' as a consent source (current state + audit log)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'marketing_consent'
  ) THEN
    ALTER TABLE public.marketing_consent
      DROP CONSTRAINT IF EXISTS marketing_consent_consent_source_check;
    ALTER TABLE public.marketing_consent
      ADD CONSTRAINT marketing_consent_consent_source_check
      CHECK (consent_source IS NULL OR consent_source IN
        ('signup', 'settings', 'unsubscribe_link', 'admin', 'brevo_webhook'));
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'marketing_consent_events'
  ) THEN
    ALTER TABLE public.marketing_consent_events
      DROP CONSTRAINT IF EXISTS marketing_consent_events_source_check;
    ALTER TABLE public.marketing_consent_events
      ADD CONSTRAINT marketing_consent_events_source_check
      CHECK (source IN ('signup', 'settings', 'unsubscribe_link', 'admin', 'brevo_webhook'));
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Webhook idempotency ledger
--    status 'received'  = processing started (or crashed mid-flight)
--    status 'processed' = handled successfully; redeliveries are no-ops
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.brevo_webhook_events (
  event_key TEXT PRIMARY KEY,
  event_type TEXT,
  email TEXT,
  campaign_id BIGINT,
  payload JSONB,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'processed')),
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_brevo_webhook_events_received_at
  ON public.brevo_webhook_events(received_at DESC);

ALTER TABLE public.brevo_webhook_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.brevo_webhook_events FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.brevo_webhook_events TO service_role;

-- ---------------------------------------------------------------------------
-- 4. Export view: only explicit opt-ins, now with Brevo sync state so a
--    campaign build can skip rows whose sync failed or conflicted.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.marketing_opted_in_users
WITH (security_invoker = on) AS
  SELECT user_id, email, consent_updated_at, consent_source,
         brevo_sync_status, brevo_synced_at
  FROM public.marketing_consent
  WHERE email_marketing_consent = TRUE;

REVOKE ALL ON public.marketing_opted_in_users FROM anon, authenticated;
GRANT SELECT ON public.marketing_opted_in_users TO service_role;
