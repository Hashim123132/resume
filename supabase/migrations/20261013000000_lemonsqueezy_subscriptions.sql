-- Migration: Lemon Squeezy subscriptions + webhook idempotency ledger
-- Additive only: creates two new tables. It does NOT modify, drop, or rewrite
-- any existing table, column, or row (orders, rate_limits, api_keys, resumes...).
--
-- Run this in the Supabase SQL editor (or `supabase db push`) before enabling
-- Lemon Squeezy webhooks.

-- One row per Lemon Squeezy subscription. user_id is resolved server-side from
-- the checkout's verified custom.user_id (or a verified email match) and is
-- nullable so a subscription is never lost if the account is later deleted.
CREATE TABLE IF NOT EXISTS public.lemonsqueezy_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ls_customer_id TEXT,
  ls_subscription_id TEXT NOT NULL UNIQUE,
  ls_order_id TEXT,
  store_id TEXT,
  variant_id TEXT,
  plan TEXT CHECK (plan IS NULL OR plan IN ('pro', 'premium')),
  billing_interval TEXT CHECK (billing_interval IS NULL OR billing_interval IN ('month', 'year')),
  status TEXT NOT NULL,
  product_name TEXT,
  variant_name TEXT,
  renews_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  trial_ends_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lemonsqueezy_subscriptions_user_id
  ON public.lemonsqueezy_subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_lemonsqueezy_subscriptions_status
  ON public.lemonsqueezy_subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_lemonsqueezy_subscriptions_variant_id
  ON public.lemonsqueezy_subscriptions(variant_id);

-- Idempotency ledger: one row per processed webhook event. The primary key on
-- event_id makes repeated deliveries a no-op instead of a double apply.
CREATE TABLE IF NOT EXISTS public.lemonsqueezy_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_name TEXT NOT NULL,
  subscription_id TEXT,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'processed', 'skipped')),
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_lemonsqueezy_webhook_events_received_at
  ON public.lemonsqueezy_webhook_events(received_at DESC);

-- Row Level Security: only the service role (used by Netlify Functions) writes.
-- Authenticated users may read their own subscription rows only.
ALTER TABLE public.lemonsqueezy_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lemonsqueezy_webhook_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own Lemon Squeezy subscriptions"
  ON public.lemonsqueezy_subscriptions;
CREATE POLICY "Users can read their own Lemon Squeezy subscriptions"
  ON public.lemonsqueezy_subscriptions
  FOR SELECT
  USING (auth.uid() = user_id);

GRANT SELECT ON public.lemonsqueezy_subscriptions TO authenticated;

-- Fallback identity resolution for webhooks: Lemon Squeezy guarantees
-- meta.custom.user_id, but if a subscription ever arrives without it we need a
-- server-side way to match the checkout email to an account. SECURITY DEFINER
-- so the function owner (postgres) can read auth.users, and executable by the
-- service role ONLY — never by anon/authenticated, so no client can probe
-- emails through it.
CREATE OR REPLACE FUNCTION public.lemonsqueezy_user_id_by_email(p_email TEXT)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT id FROM auth.users WHERE lower(email) = lower(p_email) LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.lemonsqueezy_user_id_by_email(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.lemonsqueezy_user_id_by_email(TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.lemonsqueezy_user_id_by_email(TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.lemonsqueezy_user_id_by_email(TEXT) TO service_role;

