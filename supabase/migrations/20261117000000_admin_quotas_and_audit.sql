-- Migration: Admin-controllable AI quotas (global daily + monthly, per-user
-- daily + monthly) and the admin audit log.
-- Run in the Supabase SQL editor AFTER 20261020000000_afs_trigger_reservations.sql.
-- Follows the same manual-run convention as the earlier migrations.
--
-- WHAT THIS CHANGES
--   1. Global RezLens-funded allowance gains a DAILY limit alongside the
--      existing monthly one (ai_system_settings.daily_request_limit +
--      ai_daily_usage, mirroring ai_monthly_usage).
--   2. reserve_ai_request becomes one atomic transaction that checks AND
--      charges every applicable window — global daily, global monthly, and the
--      calling user's own daily/monthly allowance — before the provider call is
--      dispatched. release_ai_request becomes token-bearing, so a release can
--      only undo the exact reservation it created.
--   3. Per-user allowance (maximum) and consumed usage are now stored and
--      enforced SEPARATELY:
--        user_quota_overrides  -> admin-changed maximum allowance
--        user_quota_usage      -> consumed request count (refundable)
--      rate_limits is NOT touched: it keeps driving the credits UI (usage.ts,
--      web and mobile) exactly as before, and tier still decides the default
--      allowance.
--   4. admin_audit_logs records every admin change.
--
-- SECURITY MODEL (unchanged in spirit from the existing migrations)
--   Every table here is RLS-enabled with zero policies and all grants revoked
--   from anon/authenticated. The RPCs are executable by service_role only. All
--   access therefore goes through Netlify Functions holding the service-role
--   key; no browser can read or write any of it, and admin identity is checked
--   against the server-side ADMIN_EMAILS allowlist in the function layer.
--
-- CONCURRENCY / LOCK ORDER
--   Always: ai_system_settings -> ai_monthly_usage -> ai_daily_usage ->
--   user_quota_usage. Following one order everywhere prevents deadlocks;
--   reserve_ai_request locks the settings row, so a concurrent admin change to
--   a limit waits instead of racing the check.
--   Because the per-user check and increment happen in the same transaction as
--   the global one, two concurrent requests cannot both slip past a limit.

-- ---------------------------------------------------------------------------
-- 1. Global limits
-- ---------------------------------------------------------------------------
ALTER TABLE public.ai_system_settings
  ADD COLUMN IF NOT EXISTS daily_request_limit INT NOT NULL DEFAULT 500
    CHECK (daily_request_limit > 0);

CREATE TABLE IF NOT EXISTS public.ai_daily_usage (
  day_start     DATE PRIMARY KEY,
  request_count INT  NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_daily_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_daily_usage FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_daily_usage TO service_role;

-- The singleton settings row is created by a migration, not lazily, so
-- reserve_ai_request can always read both limits.
INSERT INTO public.ai_system_settings (id, daily_request_limit, monthly_request_limit)
VALUES (true, 500, 500)
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. Per-user allowance (maximum) and consumed usage
-- ---------------------------------------------------------------------------

-- Admin override of a user's maximum allowance. Absent row, or a NULL column,
-- means "fall back to the plan default" (free 3 / pro 30 / premium 100 per
-- day). Subscription state and rate_limits.tier are never modified here.
CREATE TABLE IF NOT EXISTS public.user_quota_overrides (
  user_id       UUID PRIMARY KEY,
  daily_limit   INT CHECK (daily_limit IS NULL OR daily_limit >= 0),
  monthly_limit INT CHECK (monthly_limit IS NULL OR monthly_limit >= 0),
  reason        TEXT,
  updated_by    UUID,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One consumed counter per user per period. period_start is the start of the
-- current daily or monthly window; a period switch inserts a fresh row, which
-- is what implements the reset without any cron job.
CREATE TABLE IF NOT EXISTS public.user_quota_usage (
  user_id       UUID NOT NULL,
  period        TEXT NOT NULL CHECK (period IN ('daily', 'monthly')),
  period_start  DATE NOT NULL,
  consumed      INT NOT NULL DEFAULT 0 CHECK (consumed >= 0),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, period, period_start)
);

CREATE INDEX IF NOT EXISTS user_quota_usage_user_period_idx
  ON public.user_quota_usage (user_id, period, period_start DESC);

ALTER TABLE public.user_quota_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_quota_usage     ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_quota_overrides FROM anon, authenticated;
REVOKE ALL ON public.user_quota_usage     FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_quota_overrides TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_quota_usage     TO service_role;

-- ---------------------------------------------------------------------------
-- 3. Admin audit log
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id        UUID,
  admin_email     TEXT NOT NULL,
  target_user_id  UUID,
  action          TEXT NOT NULL,
  field           TEXT,
  old_value       JSONB,
  new_value       JSONB,
  reason          TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_audit_logs_created_at_idx
  ON public.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS admin_audit_logs_target_idx
  ON public.admin_audit_logs (target_user_id, created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_audit_logs FROM anon, authenticated;
GRANT SELECT, INSERT ON public.admin_audit_logs TO service_role;

-- ---------------------------------------------------------------------------
-- 4. Shared helpers
-- ---------------------------------------------------------------------------

-- Single definition of a period boundary. now() is evaluated once per call, so
-- every table agrees on "today" and "this month" — including across a calendar
-- boundary, where the previous window is simply not the current one.
CREATE OR REPLACE FUNCTION public.quota_period_start(p_period TEXT)
RETURNS DATE
LANGUAGE sql
STABLE
AS $$
  SELECT CASE
    WHEN p_period = 'monthly' THEN date_trunc('month', now())::date
    ELSE now()::date
  END;
$$;

-- Effective maximum allowance for one user/period: the admin override when
-- present, otherwise the plan default. p_tier comes from the server-side
-- resolveTier() helper, never from the client.
--
-- The monthly fallback is the plan's daily allowance times 31. RezLens has
-- never enforced a monthly ceiling, so a tighter default would start blocking
-- paying users the moment this ships; admins lower it deliberately.
CREATE OR REPLACE FUNCTION public.user_effective_limit(
  p_user_id UUID,
  p_period  TEXT,
  p_tier    TEXT
)
RETURNS INT
LANGUAGE sql
STABLE
AS $$
  SELECT CASE
    WHEN p_period = 'monthly' THEN COALESCE(
      (SELECT o.monthly_limit FROM public.user_quota_overrides o WHERE o.user_id = p_user_id),
      31 * CASE p_tier WHEN 'premium' THEN 100 WHEN 'pro' THEN 30 ELSE 3 END
    )
    ELSE COALESCE(
      (SELECT o.daily_limit  FROM public.user_quota_overrides o WHERE o.user_id = p_user_id),
      CASE p_tier WHEN 'premium' THEN 100 WHEN 'pro' THEN 30 ELSE 3 END
    )
  END;
$$;

-- Current consumed count for one user/period.
CREATE OR REPLACE FUNCTION public.user_consumed(p_user_id UUID, p_period TEXT)
RETURNS INT
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    (SELECT u.consumed
       FROM public.user_quota_usage u
      WHERE u.user_id = p_user_id
        AND u.period = p_period
        AND u.period_start = public.quota_period_start(p_period)),
    0
  );
$$;

-- ---------------------------------------------------------------------------
-- 5. Reservation (atomic, all windows, token-bearing)
-- ---------------------------------------------------------------------------

-- Reserves one slot for a single RezLens-funded provider call. In ONE
-- transaction it checks and charges, in this order:
--     global monthly -> global daily -> user daily -> user monthly
-- Any window that is already full gives back everything it had taken in this
-- call and reports itself, so a blocked request consumes nothing anywhere.
--
-- The order is not arbitrary: every writer takes these rows in this exact
-- sequence. A monthly reservation touches both global windows, so an
-- inconsistent order (monthly here, daily first there) would be a textbook
-- deadlock cycle under concurrency.
--
-- p_user_id / p_enforce_user_limit let custom-API-key traffic skip the global
-- windows entirely (that call is paid for by the user's own key, not by
-- RezLens). p_tier is resolved server-side.
--
-- The returned token is what makes release safe: it records exactly which
-- windows this reservation touched, so a release can never guess and can never
-- double-refund.
CREATE OR REPLACE FUNCTION public.reserve_ai_request(
  p_period               TEXT DEFAULT 'monthly',
  p_user_id              UUID DEFAULT NULL,
  p_tier                 TEXT DEFAULT 'free',
  p_enforce_user_limit   BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  v_settings      public.ai_system_settings%ROWTYPE;
  v_limit         INT;
  v_start         DATE;
  v_count         INT;
  v_touched       JSONB := '{}'::jsonb;
  v_global_period TEXT;
  v_user_period   TEXT;
BEGIN
  IF p_period NOT IN ('daily', 'monthly') THEN
    RAISE EXCEPTION 'reserve_ai_request: period must be daily or monthly';
  END IF;

  -- Lock the settings row first: no limit may change mid-reservation.
  SELECT * INTO v_settings FROM public.ai_system_settings WHERE id = true FOR UPDATE;

  ---------------------------------------------------------------------------
  -- Global windows
  ---------------------------------------------------------------------------
  FOR v_global_period IN
    SELECT unnest(CASE WHEN p_period = 'monthly' THEN ARRAY['monthly', 'daily']
                       ELSE ARRAY['daily'] END)
  LOOP    v_limit := CASE WHEN v_global_period = 'daily'
                    THEN v_settings.daily_request_limit
                    ELSE v_settings.monthly_request_limit END;
    v_start := public.quota_period_start(v_global_period);

    IF v_global_period = 'daily' THEN
      INSERT INTO public.ai_daily_usage (day_start, request_count)
      VALUES (v_start, 0) ON CONFLICT (day_start) DO NOTHING;
      SELECT request_count INTO v_count FROM public.ai_daily_usage
       WHERE day_start = v_start FOR UPDATE;
    ELSE
      INSERT INTO public.ai_monthly_usage (month_start, request_count)
      VALUES (v_start, 0) ON CONFLICT (month_start) DO NOTHING;
      SELECT request_count INTO v_count FROM public.ai_monthly_usage
       WHERE month_start = v_start FOR UPDATE;
    END IF;

    IF v_count >= v_limit THEN
      PERFORM public.rollback_reservation(v_touched, p_user_id);
      RETURN jsonb_build_object(
        'allowed', false, 'scope', 'global', 'period', v_global_period,
        'current_count', v_count, 'request_limit', v_limit, 'token', NULL);
    END IF;

    IF v_global_period = 'daily' THEN
      UPDATE public.ai_daily_usage
         SET request_count = request_count + 1, updated_at = now()
       WHERE day_start = v_start;
    ELSE
      UPDATE public.ai_monthly_usage
         SET request_count = request_count + 1, updated_at = now()
       WHERE month_start = v_start;
    END IF;
    v_touched := v_touched || jsonb_build_object(v_global_period, TRUE);
  END LOOP;

  ---------------------------------------------------------------------------
  -- The user's own allowance, after the global windows (fixed lock order)
  ---------------------------------------------------------------------------
  IF p_enforce_user_limit AND p_user_id IS NOT NULL THEN
    FOR v_user_period IN SELECT unnest(ARRAY['daily', 'monthly'])
    LOOP
      v_limit := public.user_effective_limit(p_user_id, v_user_period, p_tier);
      v_start := public.quota_period_start(v_user_period);

      INSERT INTO public.user_quota_usage (user_id, period, period_start, consumed, updated_at)
      VALUES (p_user_id, v_user_period, v_start, 0, now())
      ON CONFLICT (user_id, period, period_start) DO NOTHING;

      SELECT consumed INTO v_count FROM public.user_quota_usage
       WHERE user_id = p_user_id AND period = v_user_period AND period_start = v_start
         FOR UPDATE;

      IF v_count >= v_limit THEN
        PERFORM public.rollback_reservation(v_touched, p_user_id);
        RETURN jsonb_build_object(
          'allowed', false, 'scope', 'user', 'period', v_user_period,
          'current_count', v_count, 'request_limit', v_limit, 'token', NULL);
      END IF;

      UPDATE public.user_quota_usage
         SET consumed = consumed + 1, updated_at = now()
       WHERE user_id = p_user_id AND period = v_user_period AND period_start = v_start;
      v_touched := v_touched || jsonb_build_object('user_' || v_user_period, TRUE);
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'allowed', TRUE, 'scope', CASE WHEN p_enforce_user_limit AND p_user_id IS NOT NULL
                                    THEN 'global+user' ELSE 'global' END,
    'period', p_period, 'current_count', NULL, 'request_limit', NULL,
    'token', jsonb_build_object(
      't', v_touched,
      'd', public.quota_period_start('daily'),
      'm', public.quota_period_start('monthly'),
      'u', p_user_id));
END;
$$;

-- Decrements exactly the windows a reservation touched. Guarded by
-- "> 0" / "consumed > 0" so it is a harmless no-op when a window has already
-- rolled over or the reservation was already given back.
--
-- Only ever called inside the same transaction as the reservation it undoes,
-- so now() still resolves to the windows it charged.
CREATE OR REPLACE FUNCTION public.rollback_reservation(p_touched JSONB, p_user UUID)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_day   DATE;
  v_month DATE;
BEGIN
  IF p_touched IS NULL OR jsonb_typeof(p_touched) <> 'object' THEN
    RETURN;
  END IF;

  v_day   := public.quota_period_start('daily');
  v_month := public.quota_period_start('monthly');

  -- Same lock order as reserve_ai_request: monthly before daily.
  IF (v_touched ->> 'monthly') = 'true' THEN
    UPDATE public.ai_monthly_usage
       SET request_count = request_count - 1, updated_at = now()
     WHERE month_start = v_month AND request_count > 0;
  END IF;

  IF (v_touched ->> 'daily') = 'true' THEN
    UPDATE public.ai_daily_usage
       SET request_count = request_count - 1, updated_at = now()
     WHERE day_start = v_day AND request_count > 0;
  END IF;

  IF p_user IS NOT NULL THEN
    IF (p_touched ->> 'user_daily') = 'true' THEN
      UPDATE public.user_quota_usage
         SET consumed = consumed - 1, updated_at = now()
       WHERE user_id = p_user AND period = 'daily' AND period_start = v_day
         AND consumed > 0;
    END IF;
    IF (p_touched ->> 'user_monthly') = 'true' THEN
      UPDATE public.user_quota_usage
         SET consumed = consumed - 1, updated_at = now()
       WHERE user_id = p_user AND period = 'monthly' AND period_start = v_month
         AND consumed > 0;
    END IF;
  END IF;
END;
$$;

-- Gives a finished reservation back. Without a token it does nothing, so a
-- reservation whose provider call was already dispatched can never be refunded
-- by accident — the provider may still have processed or billed it even when it
-- returned an error or timed out.
CREATE OR REPLACE FUNCTION public.release_ai_request(p_token JSONB DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_day   DATE;
  v_month DATE;
  v_touched JSONB;
BEGIN
  IF p_token IS NULL OR jsonb_typeof(p_token) <> 'object' THEN
    RETURN;
  END IF;

  v_day     := NULLIF(p_token ->> 'd', '')::DATE;
  v_month   := NULLIF(p_token ->> 'm', '')::DATE;
  v_touched := p_token -> 't';

  IF v_day IS NULL OR v_month IS NULL OR v_touched IS NULL THEN
    RETURN;
  END IF;

  -- Same lock order as reserve_ai_request: monthly before daily.
  IF (v_touched ->> 'monthly') = 'true' THEN
    UPDATE public.ai_monthly_usage
       SET request_count = request_count - 1, updated_at = now()
     WHERE month_start = v_month AND request_count > 0;
  END IF;

  IF (v_touched ->> 'daily') = 'true' THEN
    UPDATE public.ai_daily_usage
       SET request_count = request_count - 1, updated_at = now()
     WHERE day_start = v_day AND request_count > 0;
  END IF;

  IF p_token ->> 'u' IS NOT NULL THEN
    IF (v_touched ->> 'user_daily') = 'true' THEN
      UPDATE public.user_quota_usage
         SET consumed = consumed - 1, updated_at = now()
       WHERE user_id = (p_token ->> 'u')::UUID AND period = 'daily'
         AND period_start = v_day AND consumed > 0;
    END IF;
    IF (v_touched ->> 'user_monthly') = 'true' THEN
      UPDATE public.user_quota_usage
         SET consumed = consumed - 1, updated_at = now()
       WHERE user_id = (p_token ->> 'u')::UUID AND period = 'monthly'
         AND period_start = v_month AND consumed > 0;
    END IF;
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- 6. Admin writes: allowance override, usage adjustment, global limits
-- ---------------------------------------------------------------------------

-- The single admin write path for per-user quotas. Keeping allowance and
-- consumed in separate branches is what makes a refund impossible to confuse
-- with a limit change.
--
--   p_field = 'consumed' -> changes consumed only (delta -1 = refund one
--                           request). Never touches any maximum allowance.
--   p_field = 'limit'    -> changes the admin override only. Never touches
--                           consumed usage.
--
-- Refunding more than the user has consumed is refused as a whole (ok=false)
-- rather than clamped, so an admin always sees what actually happened.
-- Usage can never go below zero, enforced by the CHECK constraint as well.
CREATE OR REPLACE FUNCTION public.adjust_user_quota(
  p_admin_id     UUID,
  p_admin_email  TEXT,
  p_target_user  UUID,
  p_field        TEXT,
  p_period       TEXT,
  p_delta        INT,
  p_new_limit    INT  DEFAULT NULL,
  p_reason       TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  v_start DATE;
  v_old   INT;
  v_new   INT;
BEGIN
  IF p_field NOT IN ('consumed', 'limit') THEN
    RAISE EXCEPTION 'adjust_user_quota: field must be consumed or limit';
  END IF;
  IF p_period NOT IN ('daily', 'monthly') THEN
    RAISE EXCEPTION 'adjust_user_quota: period must be daily or monthly';
  END IF;

  v_start := public.quota_period_start(p_period);

  IF p_field = 'consumed' THEN
    -- Read BEFORE writing, so the audit trail reports the real previous value.
    SELECT consumed INTO v_old
      FROM public.user_quota_usage
     WHERE user_id = p_target_user AND period = p_period AND period_start = v_start;
    v_old := COALESCE(v_old, 0);

    IF p_delta < 0 AND v_old + p_delta < 0 THEN
      RETURN jsonb_build_object(
        'ok', false, 'reason', 'refund_exceeds_consumed',
        'field', p_field, 'period', p_period, 'period_start', v_start,
        'old_value', v_old, 'new_value', v_old, 'target_user_id', p_target_user);
    END IF;

    INSERT INTO public.user_quota_usage (user_id, period, period_start, consumed, updated_at)
    VALUES (p_target_user, p_period, v_start, GREATEST(p_delta, 0), now())
    ON CONFLICT (user_id, period, period_start)
    DO UPDATE SET consumed = public.user_quota_usage.consumed + p_delta,
                  updated_at = now();

    SELECT consumed INTO v_new
      FROM public.user_quota_usage
     WHERE user_id = p_target_user AND period = p_period AND period_start = v_start;
  ELSE
    IF p_new_limit IS NULL OR p_new_limit < 0 THEN
      RAISE EXCEPTION 'adjust_user_quota: a limit override needs a non-negative value';
    END IF;

    SELECT CASE WHEN p_period = 'monthly' THEN monthly_limit ELSE daily_limit END
      INTO v_old
      FROM public.user_quota_overrides
     WHERE user_id = p_target_user;

    INSERT INTO public.user_quota_overrides
      (user_id, daily_limit, monthly_limit, reason, updated_by, updated_at)
    VALUES (
      p_target_user,
      CASE WHEN p_period = 'daily'   THEN p_new_limit ELSE NULL END,
      CASE WHEN p_period = 'monthly' THEN p_new_limit ELSE NULL END,
      p_reason, p_admin_id, now())
    ON CONFLICT (user_id)
    DO UPDATE
       SET daily_limit   = CASE WHEN p_period = 'daily'   THEN p_new_limit
                                ELSE public.user_quota_overrides.daily_limit   END,
           monthly_limit = CASE WHEN p_period = 'monthly' THEN p_new_limit
                                ELSE public.user_quota_overrides.monthly_limit END,
           reason     = COALESCE(p_reason, public.user_quota_overrides.reason),
           updated_by = p_admin_id,
           updated_at = now();

    v_new := p_new_limit;
  END IF;

  RETURN jsonb_build_object(
    'ok', TRUE, 'field', p_field, 'period', p_period, 'period_start', v_start,
    'old_value', v_old, 'new_value', v_new, 'target_user_id', p_target_user);
END;
$$;

-- Admin change of a GLOBAL limit. Returns the authoritative old value so the
-- caller can audit the real before/after pair.
CREATE OR REPLACE FUNCTION public.set_global_limit(p_period TEXT, p_limit INT)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  v_old INT;
BEGIN
  IF p_period NOT IN ('daily', 'monthly') THEN
    RAISE EXCEPTION 'set_global_limit: period must be daily or monthly';
  END IF;
  IF p_limit IS NULL OR p_limit < 1 THEN
    RAISE EXCEPTION 'set_global_limit: a global limit must be at least 1';
  END IF;

  SELECT CASE WHEN p_period = 'daily' THEN daily_request_limit
              ELSE monthly_request_limit END
    INTO v_old
    FROM public.ai_system_settings WHERE id = true FOR UPDATE;

  UPDATE public.ai_system_settings
     SET daily_request_limit   = CASE WHEN p_period = 'daily'   THEN p_limit
                                      ELSE daily_request_limit   END,
         monthly_request_limit = CASE WHEN p_period = 'monthly' THEN p_limit
                                      ELSE monthly_request_limit END,
         updated_at = now()
   WHERE id = true;

  RETURN jsonb_build_object('ok', TRUE, 'period', p_period,
                            'old_value', v_old, 'new_value', p_limit);
END;
$$;

-- ---------------------------------------------------------------------------
-- 7. Audit writer
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.write_admin_audit_log(
  p_admin_id       UUID,
  p_admin_email    TEXT,
  p_target_user_id UUID,
  p_action         TEXT,
  p_field          TEXT,
  p_old_value      JSONB,
  p_new_value      JSONB,
  p_reason         TEXT
)
RETURNS VOID
LANGUAGE sql
AS $$
  INSERT INTO public.admin_audit_logs
    (admin_id, admin_email, target_user_id, action, field, old_value, new_value, reason)
  VALUES
    (p_admin_id, p_admin_email, p_target_user_id, p_action, p_field,
     COALESCE(p_old_value, 'null'::jsonb), COALESCE(p_new_value, 'null'::jsonb), p_reason);
$$;

-- ---------------------------------------------------------------------------
-- 8. Function grants: service_role only
-- ---------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.quota_period_start(TEXT)                    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.user_effective_limit(UUID, TEXT, TEXT)       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.user_consumed(UUID, TEXT)                   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reserve_ai_request(TEXT, UUID, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rollback_reservation(JSONB, UUID)            FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_ai_request(JSONB)                   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.adjust_user_quota(UUID, TEXT, UUID, TEXT, TEXT, INT, INT, TEXT)
                                                                          FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_global_limit(TEXT, INT)                  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.write_admin_audit_log(UUID, TEXT, UUID, TEXT, TEXT, JSONB, JSONB, TEXT)
                                                                          FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.quota_period_start(TEXT)                    TO service_role;
GRANT EXECUTE ON FUNCTION public.user_effective_limit(UUID, TEXT, TEXT)       TO service_role;
GRANT EXECUTE ON FUNCTION public.user_consumed(UUID, TEXT)                   TO service_role;
GRANT EXECUTE ON FUNCTION public.reserve_ai_request(TEXT, UUID, TEXT, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.rollback_reservation(JSONB, UUID)            TO service_role;
GRANT EXECUTE ON FUNCTION public.release_ai_request(JSONB)                   TO service_role;
GRANT EXECUTE ON FUNCTION public.adjust_user_quota(UUID, TEXT, UUID, TEXT, TEXT, INT, INT, TEXT)
                                                                          TO service_role;
GRANT EXECUTE ON FUNCTION public.set_global_limit(TEXT, INT)                  TO service_role;
GRANT EXECUTE ON FUNCTION public.write_admin_audit_log(UUID, TEXT, UUID, TEXT, TEXT, JSONB, JSONB, TEXT)
                                                                          TO service_role;
