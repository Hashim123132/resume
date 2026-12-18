-- Migration: Trustpilot AFS invitation reservations
-- Run in the Supabase SQL editor AFTER 20261017000000_brevo_sync.sql.
-- Follows the same manual-run convention as the Brevo sync migration.
--
-- Purpose: atomic per-user throttle for Trustpilot Automatic Feedback
-- Service trigger emails sent after a successful ATS analysis.
--
-- State machine (afs_trigger_reservations.status):
--   pending         = reservation held; email not yet known to have sent
--   sent            = email sent AND DB confirmation succeeded
--   sent_unconfirmed= email sent BUT DB confirmation failed (treat as sent
--                     for throttling — the BCC already reached Trustpilot)
--   released        = send failed, crashed-before-send (stale timeout), or
--                     reservation abandoned; does NOT count toward the
--                     90-day window, so a later analysis may retry.
--
-- Concurrency: partial unique index allows at most one 'pending' row per
-- user, so parallel analyzeResume invocations cannot double-send.

-- ---------------------------------------------------------------------------
-- 1. Reservation table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.afs_trigger_reservations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL,
  reference_id  TEXT NOT NULL UNIQUE,
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'sent', 'sent_unconfirmed', 'released')),
  error         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_afs_trigger_reservations_user_id
  ON public.afs_trigger_reservations (user_id);

CREATE INDEX IF NOT EXISTS idx_afs_trigger_reservations_user_completed
  ON public.afs_trigger_reservations (user_id, status, completed_at DESC);

-- At most one in-flight (pending) reservation per user. Concurrent
-- INSERTs violate this index; exactly one caller wins the reservation.
CREATE UNIQUE INDEX IF NOT EXISTS afs_trigger_one_pending_per_user
  ON public.afs_trigger_reservations (user_id)
  WHERE status = 'pending';

-- ---------------------------------------------------------------------------
-- 2. Lock down to service_role only (server-side Netlify Function)
-- ---------------------------------------------------------------------------
ALTER TABLE public.afs_trigger_reservations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.afs_trigger_reservations FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.afs_trigger_reservations TO service_role;

-- No client-facing policies: anon/authenticated have zero grants above.
