-- Migration: Admin-controllable AI quotas (global daily + monthly, per-user
-- daily + monthly), one-time reservation releases, and the admin audit log.
--
-- SUPERSEDES 20261117000000_admin_quotas_and_audit.sql AND the first revision
-- of this file. Neither of those may be run — apply only this file.
--
-- ---------------------------------------------------------------------------
-- LIVE SCHEMA THIS WAS WRITTEN AGAINST (read-only introspection, 2026-11-17)
-- ---------------------------------------------------------------------------
--   ai_system_settings   id boolean, monthly_request_limit integer,
--                        updated_at timestamptz       -> 1 row: true / 500
--   ai_monthly_usage     month_start date, request_count integer,
--                        updated_at timestamptz       -> Nov row = 0
--   admin_audit_logs     id bigint, admin_email text NOT NULL?, target_user_id
--                        uuid, action, new_value jsonb, reason,
--                        created_at timestamptz       -> 0 rows, and NO
--                        admin_id, NO field, NO old_value
--   reserve_ai_request() / release_ai_request()       -> LEGACY overloads that
--         take no p_period / no named parameters and still write
--         ai_monthly_usage.
--   Absent: ai_daily_usage, user_quota_overrides, user_quota_usage, and every
--   helper RPC this file installs.
--
-- ---------------------------------------------------------------------------
-- PRODUCTION DATA: PRESERVED
-- ---------------------------------------------------------------------------
--   * monthly_request_limit stays 500. Nothing here overwrites it; the daily
--     limit is seeded to 500 as configured, and the seed only fires when the
--     settings row does not exist.
--   * The existing ai_monthly_usage counter is neither reset nor re-derived.
--   * No table, column, index, policy, row or trigger is dropped. admin_audit_logs
--     is evolved in place. The functions dropped are only the superseded shapes
--     listed by exact parameter list in section 1.
--   * rate_limits and ai_usage are untouched, so the credits UI (usage.ts, web
--     and mobile) and all token/cost tracking behave exactly as before.
--   * Frontend compatibility: adminAudit.ts and adminOverview.ts both read
--     admin_audit_logs with select("*"), so the added columns are ignored by the
--     existing UI rather than breaking it.
--
-- ---------------------------------------------------------------------------
-- WHAT THIS VERSION GUARANTEES
-- ---------------------------------------------------------------------------
--   1. CUSTOM API KEYS BYPASS BOTH QUOTAS. reserve_ai_request takes an explicit
--      p_platform_funded flag mirroring ai_usage.is_platform_funded; when it is
--      FALSE nothing at all is charged — no global window, no per-user window,
--      no reservation row. This matches the existing behaviour in
--      aiCostController.guardQuota(), which returns early for hasCustomKey and
--      never calls the RPC, so nothing changes for today's traffic; the flag
--      exists so that any caller that DOES reach the database declares the
--      exemption instead of silently being charged the global windows. Note that
--      p_enforce_user_limit alone does NOT mean "user key": it only exempts the
--      caller's personal allowance, which is a different thing.
--   2. RELEASES ARE GENUINELY ONE-TIME. Reservations are rows in
--      ai_request_reservations, keyed by a UUID token, storing exactly which
--      windows were charged and the boundaries of those windows at the time.
--      release_ai_request locks the row, refuses if released_at is already set,
--      decrements, and marks it — so replaying the same token can never
--      decrement twice. Storing the boundaries also fixes the object-token
--      design, which recomputed now() at release time and would have refunded
--      the NEW window when a request crossed midnight or a month boundary while
--      leaving the charged one inflated.
--   3. GLOBAL PROTECTION FAILS CLOSED. A missing settings row raises, and a
--      NULL or non-positive limit blocks the request instead of skipping the
--      window. Misconfiguration can no longer turn into untracked spend.
--   4. ADMIN CHANGES AND THEIR AUDIT ROWS ARE ATOMIC. adjust_user_quota and
--      set_global_limit insert their own audit row inside the same transaction
--      as the change, so a committed change always has a committed audit record
--      and a failed audit rolls the change back with it. The function layer's
--      existing write_admin_audit_log call is unchanged and now completes that
--      row's attribution (admin id/email/reason) instead of inserting a
--      duplicate — which is how the acting admin's email still reaches the log,
--      since set_global_limit is called with period and limit only.
--   5. LEGACY REMOVAL IS EXACT. Only public.reserve_ai_request() and
--      public.release_ai_request() are dropped, matched on their canonical
--      identity signatures. Any OTHER pre-existing overload of a name this file
--      owns aborts the migration instead of being dropped by guesswork, because
--      a surviving stray overload makes the RPC ambiguous to PostgREST.
--
-- ---------------------------------------------------------------------------
-- SIGNATURES vs THE APPLICATION (verified against the callers, unchanged)
-- ---------------------------------------------------------------------------
--   aiCostController.ts:117   reserve_ai_request(p_period [, p_user_id, p_tier,
--                                                     p_enforce_user_limit])
--                           -> new p_platform_funded is trailing DEFAULTed, so
--                              the existing named-argument call still resolves.
--   aiCostController.ts:138   release_ai_request(p_token) with whatever the
--                              reservation returned; a UUID is accepted, and an
--                              unrecognised token refunds nothing.
--   adminUserUsage.ts:88      adjust_user_quota(p_admin_id, p_admin_email,
--                              p_target_user, p_field, p_period, p_delta
--                              [, p_new_limit, p_reason])
--   adminUserUsage.ts:106     write_admin_audit_log(p_admin_id, p_admin_email,
--   adminLimits.ts:60            p_target_user_id, p_action, p_field,
--                              p_old_value, p_new_value, p_reason)
--                           -> new p_source is trailing DEFAULTed.
--   adminLimits.ts:51         set_global_limit(p_period, p_limit)
--                           -> new attribution params are trailing DEFAULTed.
--
-- Run in the Supabase SQL editor as one transaction.

-- ===========================================================================
-- 0. PREFLIGHT — refuse to continue on a schema this file cannot handle
-- ===========================================================================
DO $preflight$
DECLARE
  v_missing text[] := '{}';
  v_t       text;
BEGIN
  FOREACH v_t IN ARRAY ARRAY['ai_system_settings', 'ai_monthly_usage', 'ai_usage', 'rate_limits']
  LOOP
    IF to_regclass('public.' || v_t) IS NULL THEN
      v_missing := array_append(v_missing, v_t);
    END IF;
  END LOOP;

  IF v_missing <> '{}'::text[] THEN
    RAISE EXCEPTION
      'Aborting: expected pre-existing table(s) % are absent. This migration was '
      'written against the deployed schema; do not improvise around a missing one.',
      array_to_string(v_missing, ', ');
  END IF;
END
$preflight$;

-- ===========================================================================
-- 1. Retire the KNOWN legacy overloads — and nothing else
-- ===========================================================================
-- Nothing is dropped by name. Each droppable shape is listed with its exact
-- parameter list, and both sides are reduced to canonical type-name arrays (an
-- int4 parameter reads back as 'integer'). to_regprocedure() cannot be used here:
-- most of the signatures in this file describe functions that do not exist until
-- it has run, so a lookup would return NULL and the comparison would silently
-- widen to "drop whatever is there". Anything that is neither a listed shape nor
-- the definition installed below aborts the migration instead of being dropped.
DO $retire$
DECLARE
  r record;
BEGIN
  FOR r IN
    WITH expected(name, argtypes) AS (
      VALUES ('quota_period_start',    ARRAY['text']),
             ('user_effective_limit',  ARRAY['uuid','text','text']),
             ('user_consumed',         ARRAY['uuid','text']),
             ('admin_audit_identity',  ARRAY['text','text','integer','integer','uuid']),
             ('reserve_ai_request',    ARRAY['text','uuid','text','boolean','boolean']),
             ('release_ai_request',    ARRAY['jsonb']),
             ('rollback_reservation',  ARRAY['jsonb','uuid']),
             ('adjust_user_quota',     ARRAY['uuid','text','uuid','text','text',
                                             'integer','integer','text']),
             ('set_global_limit',      ARRAY['text','integer','uuid','text','text','text']),
             ('write_admin_audit_log', ARRAY['uuid','text','uuid','text','text',
                                             'jsonb','jsonb','text','text'])
    ),
    -- Every shape this migration is willing to remove, spelled out. Each is a
    -- pre-admin or draft-migration generation of the same RPC, superseded by the
    -- definition below; PostgREST would otherwise resolve the old arity too.
    retire_list(name, argtypes) AS (
      VALUES ('reserve_ai_request',    NULL::text[])                        -- ()
            ,('reserve_ai_request',    ARRAY['text'])
            ,('reserve_ai_request',    ARRAY['text','uuid'])
            ,('reserve_ai_request',    ARRAY['text','uuid','text'])
            ,('reserve_ai_request',    ARRAY['text','uuid','text','boolean'])
            ,('release_ai_request',    NULL::text[])                        -- ()
            ,('release_ai_request',    ARRAY['text'])
            ,('release_ai_request',    ARRAY['uuid'])
            ,('set_global_limit',      ARRAY['text','integer'])
            ,('user_effective_limit',  ARRAY['uuid','text'])
            ,('write_admin_audit_log', ARRAY['uuid','text','uuid','text','text',
                                             'jsonb','jsonb','text'])
    ),
    overload AS (
      SELECT p.oid::regprocedure::text AS ident,
             p.proname                 AS name,
             coalesce(ARRAY(
                      SELECT (x.t)::regtype::text
                      FROM unnest(p.proargtypes::oid[]) WITH ORDINALITY AS x(t, n)
                      ORDER BY x.n
                    ),
                      ARRAY[]::text[]) AS actual
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public'
         AND p.proname IN (SELECT name FROM expected)
    )
    SELECT o.ident,
           o.name,
           CASE
             WHEN EXISTS (SELECT 1 FROM retire_list l
                           WHERE l.name = o.name
                             AND coalesce(l.argtypes, ARRAY[]::text[]) = o.actual)
                                                                  THEN 'legacy'
             -- Same identity as the definition installed below, so
             -- CREATE OR REPLACE replaces it in place: nothing to drop.
             WHEN o.actual = e.argtypes                           THEN 'replace'
             ELSE 'stray'
           END AS verdict
      FROM overload o
      JOIN expected e ON e.name = o.name
     ORDER BY o.ident
  LOOP
    IF r.verdict = 'legacy' THEN
      EXECUTE format('DROP FUNCTION %s', r.ident);
      RAISE NOTICE 'dropped listed legacy overload %', r.ident;
    ELSIF r.verdict = 'replace' THEN
      RAISE NOTICE '% exists and will be replaced in place', r.ident;
    ELSE
      RAISE EXCEPTION
        'Unexpected overload % exists. This migration retires only the shapes listed '
        'in section 1; leaving % in place makes the RPC ambiguous to PostgREST, so '
        'inspect it and either add it to that list or drop it deliberately.',
        r.ident, r.ident;
    END IF;
  END LOOP;
END
$retire$;

-- ===========================================================================
-- 2. Global daily limit
-- ===========================================================================
ALTER TABLE public.ai_system_settings
  ADD COLUMN IF NOT EXISTS daily_request_limit INTEGER;

-- Backfilled in discrete steps so a re-run never depends on whether the ADD
-- COLUMN above was applied, and so the live monthly limit is left untouched.
ALTER TABLE public.ai_system_settings
  ALTER COLUMN daily_request_limit SET DEFAULT 500;

UPDATE public.ai_system_settings
   SET daily_request_limit = 500
 WHERE daily_request_limit IS NULL;

ALTER TABLE public.ai_system_settings
  ALTER COLUMN daily_request_limit SET NOT NULL;

DO $chk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.ai_system_settings'::regclass
       AND conname  = 'ai_system_settings_daily_request_limit_positive'
  ) THEN
    ALTER TABLE public.ai_system_settings
      ADD CONSTRAINT ai_system_settings_daily_request_limit_positive
      CHECK (daily_request_limit > 0);
  END IF;
END
$chk$;

-- The settings row is addressed as WHERE id = true everywhere, so it needs a
-- unique index whatever the table was created with. Verified, not assumed.
DO $idkey$
DECLARE
  v_unique     boolean;
  v_singletons int;
BEGIN
  SELECT count(*) INTO v_singletons FROM public.ai_system_settings WHERE id = true;

  IF v_singletons > 1 THEN
    RAISE EXCEPTION
      'ai_system_settings has % rows with id = true. Exactly one is expected: '
      'reserve_ai_request reads both limits from it, so more than one makes the '
      'enforced limit nondeterministic. Reconcile the rows, then re-run.',
      v_singletons;
  ELSIF v_singletons = 0 THEN
    RAISE NOTICE 'ai_system_settings has no id = true row; section 5 creates it.';
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM pg_index i
     WHERE i.indrelid = 'public.ai_system_settings'::regclass
       AND i.indisunique
       AND i.indnatts = 1
       AND (SELECT a.attname FROM pg_attribute a
             WHERE a.attrelid = i.indrelid AND a.attnum = i.indkey[0]) = 'id'
  ) INTO v_unique;

  IF NOT v_unique THEN
    RAISE NOTICE 'ai_system_settings.id has no unique index; creating ai_system_settings_id_key.';
    CREATE UNIQUE INDEX ai_system_settings_id_key ON public.ai_system_settings (id);
  END IF;
END
$idkey$;

-- ===========================================================================
-- 3. New backing tables
-- ===========================================================================
CREATE TABLE IF NOT EXISTS public.ai_daily_usage (
  day_start     DATE PRIMARY KEY,
  request_count INT NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Reservation ledger. One row per RezLens-funded provider call that took a
-- slot, so a release is a fact about a stored reservation rather than a guess
-- from a self-describing token.
CREATE TABLE IF NOT EXISTS public.ai_request_reservations (
  token         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID,
  -- Which windows this reservation charged: monthly, daily, user_daily,
  -- user_monthly. Copied verbatim by the release.
  charged       JSONB NOT NULL DEFAULT '{}'::jsonb,
  -- The window boundaries AT RESERVATION TIME. A release must refund the window
  -- that was charged, not whatever window now() happens to be in.
  day_start     DATE NOT NULL,
  month_start   DATE NOT NULL,
  reserved_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  released_at   TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS ai_request_reservations_open_idx
  ON public.ai_request_reservations (reserved_at)
  WHERE released_at IS NULL;

-- ===========================================================================
-- 4. Global monthly counter: same guarantee for the pre-existing table
-- ===========================================================================
-- reserve_ai_request does ON CONFLICT (month_start) here. Duplicates are
-- reported and stop the run; no row is deleted or merged without someone
-- deciding which one is right.
DO $monthkey$
DECLARE
  v_unique    boolean;
  v_duplicate bigint;
BEGIN
  SELECT EXISTS (
    SELECT 1
      FROM pg_index i
     WHERE i.indrelid = 'public.ai_monthly_usage'::regclass
       AND i.indisunique
       AND i.indnatts = 1
       AND (SELECT a.attname FROM pg_attribute a
             WHERE a.attrelid = i.indrelid AND a.attnum = i.indkey[0]) = 'month_start'
  ) INTO v_unique;

  IF NOT v_unique THEN
    SELECT count(*) INTO v_duplicate FROM (
      SELECT month_start FROM public.ai_monthly_usage
       GROUP BY month_start HAVING count(*) > 1) d;

    IF v_duplicate > 0 THEN
      RAISE EXCEPTION
        'ai_monthly_usage has % duplicated month_start value(s). Reconcile them by '
        'hand, then re-run: ON CONFLICT (month_start) cannot work without a unique key.',
        v_duplicate;
    END IF;

    RAISE NOTICE 'ai_monthly_usage.month_start has no unique index; creating ai_monthly_usage_month_start_key.';
    CREATE UNIQUE INDEX ai_monthly_usage_month_start_key
      ON public.ai_monthly_usage (month_start);
  END IF;
END
$monthkey$;

-- ===========================================================================
-- 5. The settings singleton, created only when absent
-- ===========================================================================
-- No ON CONFLICT, so this works whether the unique index was just created or was
-- already there — and it can never overwrite the live 500.
INSERT INTO public.ai_system_settings (id, daily_request_limit, monthly_request_limit)
SELECT true, 500, 500
 WHERE NOT EXISTS (SELECT 1 FROM public.ai_system_settings WHERE id = true);

-- ===========================================================================
-- 6. Per-user allowance (maximum) and consumed usage
-- ===========================================================================
-- Absent row, or a NULL column, means "fall back to the plan default".
-- Subscription state and rate_limits.tier are never modified here.
CREATE TABLE IF NOT EXISTS public.user_quota_overrides (
  user_id       UUID PRIMARY KEY,
  daily_limit   INT CHECK (daily_limit IS NULL OR daily_limit >= 0),
  monthly_limit INT CHECK (monthly_limit IS NULL OR monthly_limit >= 0),
  reason        TEXT,
  updated_by    UUID,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One consumed counter per user per period. period_start is the start of the
-- window; a period switch inserts a fresh row, which implements the reset
-- without a cron job. Counters start at zero on deploy: deliberately not
-- backfilled from rate_limits.day_count, because over-counting would block
-- paying users at the first boundary.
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

-- ===========================================================================
-- 7. Admin audit log — evolve the deployed table, never replace it
-- ===========================================================================
-- Used only where the table does not exist yet; its shape matches what is
-- already deployed (bigint id, jsonb values).
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id              BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  admin_id        UUID,
  admin_email     TEXT NOT NULL,
  target_user_id  UUID,
  action          TEXT NOT NULL,
  field           TEXT,
  old_value       JSONB,
  new_value       JSONB,
  reason          TEXT,
  auto_recorded   BOOLEAN NOT NULL DEFAULT FALSE,
  source          TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- On the live database the CREATE was skipped and these genuinely do not exist.
-- Types match their deployed neighbours (new_value is jsonb, target_user_id is
-- uuid), and the two additions serve section 15: auto_recorded marks the rows
-- the value-changing RPCs wrote themselves, and source says which path wrote one.
ALTER TABLE public.admin_audit_logs ADD COLUMN IF NOT EXISTS admin_id      UUID;
ALTER TABLE public.admin_audit_logs ADD COLUMN IF NOT EXISTS field         TEXT;
ALTER TABLE public.admin_audit_logs ADD COLUMN IF NOT EXISTS old_value     JSONB;
ALTER TABLE public.admin_audit_logs ADD COLUMN IF NOT EXISTS auto_recorded BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.admin_audit_logs ADD COLUMN IF NOT EXISTS source        TEXT;

-- A bigint id with no default would reject every insert that omits it. Convert
-- only when it has neither a default nor an existing identity, and start the
-- sequence above what is already stored so the first insert cannot collide.
DO $auditid$
DECLARE
  v_hasdef boolean;
  v_ident  "char";
  v_next   bigint;
BEGIN
  SELECT a.atthasdef, a.attidentity INTO v_hasdef, v_ident
    FROM pg_attribute a
   WHERE a.attrelid = 'public.admin_audit_logs'::regclass
     AND a.attname  = 'id';

  IF v_hasdef OR v_ident IN ('a', 'd') THEN
    RETURN;
  END IF;

  SELECT COALESCE(max(id), 0) + 1 INTO v_next FROM public.admin_audit_logs;

  RAISE NOTICE 'admin_audit_logs.id has no default; converting it to an identity starting at %.', v_next;
  EXECUTE format(
    'ALTER TABLE public.admin_audit_logs ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (START WITH %s)',
    v_next);
END
$auditid$;

-- Attribution must never be lost: the row the RPC writes inside its own
-- transaction may not know the admin yet (set_global_limit is called with period
-- and limit only), so admin_email carries a placeholder until the function layer
-- completes it.
DO $auditnn$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.admin_audit_logs'::regclass
       AND contype  = 'c'
       AND conname  = 'admin_audit_logs_admin_email_not_blank'
  ) THEN
    ALTER TABLE public.admin_audit_logs
      ADD CONSTRAINT admin_audit_logs_admin_email_not_blank
      CHECK (admin_email IS NOT NULL AND admin_email <> '');
  END IF;
END
$auditnn$;

CREATE INDEX IF NOT EXISTS admin_audit_logs_created_at_idx
  ON public.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS admin_audit_logs_target_idx
  ON public.admin_audit_logs (target_user_id, created_at DESC);
-- Serves the "was this already recorded by the RPC?" lookup in section 15.
CREATE INDEX IF NOT EXISTS admin_audit_logs_auto_idx
  ON public.admin_audit_logs (created_at DESC) WHERE auto_recorded;

-- ===========================================================================
-- 8. Lock the counters and the audit log down
-- ===========================================================================
-- These seven tables are backend-only: no policy is ever added, so anon and
-- authenticated see nothing, and all access goes through Netlify Functions
-- holding the service-role key. Admin identity itself is checked against the
-- server-side ADMIN_EMAILS allowlist in the function layer, never here.
--
-- The settings and monthly tables pre-date this file, so a policy may already
-- exist on them. Existing policies are reported and the lockdown is applied
-- anyway — the notice names the reader that must be re-verified. No policy is
-- ever dropped.
DO $rls$
DECLARE
  v_t        text;
  v_policies bigint;
  v_enabled  text;
BEGIN
  FOREACH v_t IN ARRAY ARRAY['ai_system_settings', 'ai_monthly_usage', 'ai_daily_usage',
                             'ai_request_reservations', 'user_quota_overrides',
                             'user_quota_usage', 'admin_audit_logs']
  LOOP
    SELECT c.relrowsecurity::text INTO v_enabled
      FROM pg_class c WHERE c.oid = ('public.' || v_t)::regclass;

    SELECT count(*) INTO v_policies FROM pg_policies
     WHERE schemaname = 'public' AND tablename = v_t;

    IF v_policies > 0 THEN
      RAISE NOTICE '% already has % policy row(s). RLS stays enabled and no policy is '
                   'dropped, but any NON-service_role reader must be re-verified.', v_t, v_policies;
    END IF;

    IF v_enabled <> 'true' THEN
      RAISE NOTICE 'enabling RLS on % (was off)', v_t;
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_t);
    END IF;

    -- PUBLIC as well as anon/authenticated: a grant to PUBLIC would reach the
    -- browser keys anyway. The explicit service_role grants below follow this
    -- loop, so they survive it.
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', v_t);
  END LOOP;
END
$rls$;

-- Direct privileges too, so nothing depends on the bypassrls attribute. (The
-- functions are also SECURITY DEFINER, which covers it.)
GRANT SELECT, UPDATE, INSERT             ON public.ai_system_settings     TO service_role;
GRANT SELECT, UPDATE, INSERT             ON public.ai_monthly_usage       TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE     ON public.ai_daily_usage         TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE     ON public.ai_request_reservations TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE     ON public.user_quota_overrides   TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE     ON public.user_quota_usage       TO service_role;
-- No UPDATE or DELETE: an audit trail is append-only. The one exception is the
-- attribution backfill in section 15, which runs as the function owner and
-- touches only admin_id / admin_email / reason, never a recorded value.
GRANT SELECT, INSERT                     ON public.admin_audit_logs       TO service_role;

-- ===========================================================================
-- 9. Shared helpers
-- ===========================================================================
-- Single definition of a period boundary, evaluated from the database clock
-- (UTC on Supabase, which is what adminOverview.ts mirrors).
CREATE OR REPLACE FUNCTION public.quota_period_start(p_period TEXT)
RETURNS DATE
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN p_period = 'monthly' THEN date_trunc('month', now())::date
    ELSE now()::date
  END;
$$;

-- Effective maximum allowance for one user/period: the admin override when
-- present, otherwise the plan default. p_tier comes from the server-side
-- resolveTier() helper, never from the client. The monthly fallback is the plan's
-- daily allowance times 31: RezLens has never enforced a monthly ceiling, so a
-- tighter default would start blocking paying users the moment this ships.
CREATE OR REPLACE FUNCTION public.user_effective_limit(
  p_user_id UUID,
  p_period  TEXT,
  p_tier    TEXT
)
RETURNS INT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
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
SECURITY DEFINER
SET search_path = public, pg_temp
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

-- The audit row shape is decided in ONE place so the value-changing RPCs and the
-- function layer cannot drift apart, and so the de-duplication lookup in
-- write_admin_audit_log matches what was actually recorded.
--   action: refund | usage_adjust | limit_override | global_limit
--   field : daily_consumed | monthly_limit | daily_limit | ...
CREATE OR REPLACE FUNCTION public.admin_audit_identity(
  p_action  TEXT,
  p_field   TEXT,
  p_old     INT,
  p_new     INT,
  p_target  UUID
)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'action',         p_action,
    'field',          p_field,
    'old_value',      COALESCE(to_jsonb(p_old), 'null'::jsonb),
    'new_value',      COALESCE(to_jsonb(p_new), 'null'::jsonb),
    'target_user_id', p_target);
$$;

-- ===========================================================================
-- 10. Audit writer
-- ===========================================================================
-- Two callers, one row per change:
--   * the value-changing RPCs, inside the transaction that made the change
--     (p_source = the RPC name) — this is what makes an audit record
--     unavoidable;
--   * the Netlify functions, as they already do today. Their call carries the
--     authenticated admin's id/email/reason, so instead of inserting a second
--     row it completes the attribution of the row the RPC just committed.
--
-- p_source is a trailing DEFAULTed parameter: the existing eight-argument calls
-- in adminUserUsage.ts:106 and adminLimits.ts:60 resolve unchanged.
CREATE OR REPLACE FUNCTION public.write_admin_audit_log(
  p_admin_id       UUID,
  p_admin_email    TEXT,
  p_target_user_id UUID,
  p_action         TEXT,
  p_field          TEXT,
  p_old_value      JSONB,
  p_new_value      JSONB,
  p_reason         TEXT,
  p_source         TEXT DEFAULT 'function_layer'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row  admin_audit_logs%ROWTYPE;
  v_auto BOOLEAN;
BEGIN
  -- Only a row written by an in-transaction RPC may be picked up for
  -- attribution later, so only such a row may be flagged. The function layer
  -- calls with the DEFAULT source and always writes an ordinary row.
  v_auto := (p_source IS DISTINCT FROM 'function_layer');

  -- Match the RPC's own row: same change, same values, recorded moments ago.
  -- The window only has to cover the gap between two HTTP requests from one
  -- admin action; anything older is a different action and gets its own row.
  SELECT a INTO v_row
    FROM public.admin_audit_logs a
   WHERE a.auto_recorded
     AND a.action  = p_action
     AND a.field   IS NOT DISTINCT FROM p_field
     AND a.target_user_id IS NOT DISTINCT FROM p_target_user_id
     AND a.old_value      IS NOT DISTINCT FROM COALESCE(p_old_value, 'null'::jsonb)
     AND a.new_value      IS NOT DISTINCT FROM COALESCE(p_new_value, 'null'::jsonb)
     AND a.created_at    >= now() - interval '90 seconds'
   ORDER BY a.created_at DESC, a.id DESC
   LIMIT 1
     FOR UPDATE;

  IF FOUND THEN
    UPDATE public.admin_audit_logs
       SET admin_id    = COALESCE(v_row.admin_id, p_admin_id),
           admin_email = CASE WHEN p_admin_email IS NOT NULL AND p_admin_email <> ''
                              THEN p_admin_email ELSE admin_email END,
           reason      = COALESCE(reason, p_reason)
     WHERE id = v_row.id;
    RETURN;
  END IF;

  -- Nothing recorded this change, so record it here. An action with no RPC-side
  -- writer at all still lands in the log exactly as it does today.
  INSERT INTO public.admin_audit_logs
    (admin_id, admin_email, target_user_id, action, field, old_value, new_value,
     reason, auto_recorded, source)
  VALUES
    (p_admin_id,
     COALESCE(NULLIF(p_admin_email, ''), 'unattributed:service_role'),
     p_target_user_id, p_action, p_field,
     COALESCE(p_old_value, 'null'::jsonb), COALESCE(p_new_value, 'null'::jsonb),
     p_reason, v_auto, p_source);
END;
$$;

-- ===========================================================================
-- 11. Reservation, rollback and release
-- ===========================================================================
-- Decrements exactly the windows a reservation charged, from the maps held in
-- this call's own transaction. Guarded by "> 0" so it is a harmless no-op when a
-- window has already rolled over. Only ever called by reserve_ai_request when a
-- later window in the SAME reservation refused.
CREATE OR REPLACE FUNCTION public.rollback_reservation(p_touched JSONB, p_user UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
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
  IF (p_touched ->> 'monthly') = 'true' THEN
    UPDATE public.ai_monthly_usage
       SET request_count = request_count - 1, updated_at = now()
     WHERE month_start = v_month AND request_count > 0;
  END IF;

  IF (p_touched ->> 'daily') = 'true' THEN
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

-- Reserves one slot for a single RezLens-funded provider call. In ONE
-- transaction it checks and charges, in this order:
--     global monthly -> global daily -> user daily -> user monthly
-- Any window that refuses gives back everything this call had taken and reports
-- itself, so a blocked request consumes nothing anywhere.
--
--   p_platform_funded FALSE  -> user-owned API key: the user's own provider
--                               account pays, so NEITHER the global windows NOR
--                               the caller's allowance is touched and no
--                               reservation is recorded. Nothing to release.
--   p_user_id / p_enforce_user_limit govern the CALLER'S OWN allowance only.
--   p_tier is resolved server-side, never from the client.
--
-- The token is the primary key of the reservation row, not a self-describing
-- blob: what was charged, and which window boundaries were charged, are read back
-- from the database, which is what makes a replayed release a no-op.
DROP FUNCTION IF EXISTS public.reserve_ai_request(TEXT, UUID, TEXT, BOOLEAN, BOOLEAN);

CREATE FUNCTION public.reserve_ai_request(
  p_period             TEXT    DEFAULT 'monthly',
  p_user_id            UUID    DEFAULT NULL,
  p_tier               TEXT    DEFAULT 'free',
  p_enforce_user_limit BOOLEAN DEFAULT TRUE,
  p_platform_funded    BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings      public.ai_system_settings%ROWTYPE;
  v_limit         INT;
  v_start         DATE;
  v_count         INT;
  v_touched       JSONB := '{}'::jsonb;
  v_global_period TEXT;
  v_user_period   TEXT;
  v_day           DATE;
  v_month         DATE;
  v_token         UUID;
BEGIN
  IF p_period NOT IN ('daily', 'monthly') THEN
    RAISE EXCEPTION 'reserve_ai_request: period must be daily or monthly';
  END IF;

  -- 1. Traffic RezLens does not pay for is exempt from everything. Checked
  -- before the settings row so a misconfigured global limit cannot leak spend
  -- onto the user's own key either.
  IF NOT COALESCE(p_platform_funded, TRUE) THEN
    RETURN jsonb_build_object(
      'allowed', TRUE, 'scope', 'none', 'period', p_period,
      'current_count', NULL, 'request_limit', NULL, 'token', NULL);
  END IF;

  -- 2. Lock the settings row first: no limit may change mid-reservation, and a
  --    missing row means there is no enforceable configuration at all.
  SELECT * INTO v_settings FROM public.ai_system_settings WHERE id = true FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION
      'reserve_ai_request: the global settings row (ai_system_settings.id = true) is '
      'missing. Refusing to dispatch RezLens-funded work without an enforceable limit.';
  END IF;

  v_day   := public.quota_period_start('daily');
  v_month := public.quota_period_start('monthly');

  ---------------------------------------------------------------------------
  -- Global windows
  ---------------------------------------------------------------------------
  FOR v_global_period IN
    SELECT unnest(CASE WHEN p_period = 'monthly' THEN ARRAY['monthly', 'daily']
                       ELSE ARRAY['daily'] END)
  LOOP
    v_limit := CASE WHEN v_global_period = 'daily'
                    THEN v_settings.daily_request_limit
                    ELSE v_settings.monthly_request_limit END;
    v_start := CASE WHEN v_global_period = 'daily' THEN v_day ELSE v_month END;

    -- FAIL CLOSED. An unset or non-positive global limit is a configuration
    -- failure, and the safe reading of "no configured headroom" is that there is
    -- none. Skipping the window here would silently remove the spend guard.
    IF v_limit IS NULL OR v_limit < 1 THEN
      PERFORM public.rollback_reservation(v_touched, p_user_id);
      RETURN jsonb_build_object(
        'allowed', false, 'scope', 'global', 'period', v_global_period,
        'current_count', v_count, 'request_limit', v_limit, 'token', NULL,
        'reason', 'global_limit_unconfigured');
    END IF;

    IF v_global_period = 'daily' THEN
      IF NOT EXISTS (SELECT 1 FROM public.ai_daily_usage WHERE day_start = v_start) THEN
        -- First reservation of a new day: tidy the ledger here rather than
        -- needing a cron job. A reservation older than its own windows can never
        -- be released again, so pruning it cannot refund anything real.
      DELETE FROM public.ai_request_reservations
      WHERE released_at IS NOT NULL
        AND reserved_at < now() - interval '90 days';
        END IF;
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
  -- The caller's own allowance, after the global windows (fixed lock order)
  ---------------------------------------------------------------------------
  IF p_enforce_user_limit AND p_user_id IS NOT NULL THEN
    FOR v_user_period IN SELECT unnest(ARRAY['daily', 'monthly'])
    LOOP
      v_limit := public.user_effective_limit(p_user_id, v_user_period, p_tier);
      v_start := CASE WHEN v_user_period = 'daily' THEN v_day ELSE v_month END;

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

  ---------------------------------------------------------------------------
  -- Record the reservation. Nothing is released unless this row exists.
  ---------------------------------------------------------------------------
  INSERT INTO public.ai_request_reservations
           (user_id, charged, day_start, month_start)
      VALUES (p_user_id, v_touched, v_day, v_month)
  RETURNING token INTO v_token;

  RETURN jsonb_build_object(
    'allowed', TRUE,
    'scope', CASE WHEN p_enforce_user_limit AND p_user_id IS NOT NULL
                  THEN 'global+user' ELSE 'global' END,
    'period', p_period, 'current_count', NULL, 'request_limit', NULL,
    'token', v_token);
END;
$$;

-- Gives a reservation back, once. Requires the token the reservation returned:
-- a reservation whose provider call was already dispatched is never released,
-- because the provider may still have processed or billed it even when it
-- returned an error or timed out — and the application only calls this when the
-- request demonstrably never left RezLens.
--
-- The token is a UUID naming a stored reservation. Any other shape refunds
-- nothing, which is the safe direction: an unrecognised token must never be able
-- to decrement a counter it did not reserve.
CREATE OR REPLACE FUNCTION public.release_ai_request(p_token JSONB DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_raw     TEXT;
  v_token   UUID;
  v_res     public.ai_request_reservations%ROWTYPE;
  v_charged JSONB;
BEGIN
  IF p_token IS NULL THEN
    RETURN;
  END IF;

  IF jsonb_typeof(p_token) = 'string' THEN
    v_raw := p_token #>> '{}';
  ELSIF jsonb_typeof(p_token) = 'number' THEN
    v_raw := p_token #>> '{}';
  ELSE
    -- Object/array/bool/null: not a token this database ever issued.
    RAISE WARNING 'release_ai_request: unrecognised token shape (%); nothing refunded.',
      jsonb_typeof(p_token);
    RETURN;
  END IF;

  -- Validated rather than cast, so a malformed token is a no-op instead of an
  -- error on a path the application deliberately treats as best-effort.
  IF v_raw IS NULL OR v_raw !~* '^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$' THEN
    RAISE WARNING 'release_ai_request: % is not a reservation token; nothing refunded.', left(v_raw, 64);
    RETURN;
  END IF;
  v_token := v_raw::UUID;

  -- One reservation, one refund. FOR UPDATE plus the released_at test makes two
  -- concurrent replays serialise, and only the first finds an open row.
  SELECT * INTO v_res
    FROM public.ai_request_reservations
   WHERE token = v_token
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE WARNING 'release_ai_request: no reservation % (pruned or never issued); nothing refunded.', v_token;
    RETURN;
  END IF;

  IF v_res.released_at IS NOT NULL THEN
    RAISE WARNING 'release_ai_request: reservation % was already released at %; ignored.',
      v_token, v_res.released_at;
    RETURN;
  END IF;

  -- Mark first, then decrement: if anything below fails, the whole transaction
  -- including this flag is rolled back, and a token can never be half-refunded.
  UPDATE public.ai_request_reservations
     SET released_at = now()
   WHERE token = v_token
     AND released_at IS NULL;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  v_charged := COALESCE(v_res.charged, '{}'::jsonb);

  -- Same lock order as reserve_ai_request: monthly before daily. The boundaries
  -- come from the reservation, so a release after a calendar rollover still
  -- refunds the window that was actually charged.
  IF (v_charged ->> 'monthly') = 'true' THEN
    UPDATE public.ai_monthly_usage
       SET request_count = request_count - 1, updated_at = now()
     WHERE month_start = v_res.month_start AND request_count > 0;
  END IF;

  IF (v_charged ->> 'daily') = 'true' THEN
    UPDATE public.ai_daily_usage
       SET request_count = request_count - 1, updated_at = now()
     WHERE day_start = v_res.day_start AND request_count > 0;
  END IF;

  IF v_res.user_id IS NOT NULL THEN
    IF (v_charged ->> 'user_daily') = 'true' THEN
      UPDATE public.user_quota_usage
         SET consumed = consumed - 1, updated_at = now()
       WHERE user_id = v_res.user_id AND period = 'daily'
         AND period_start = v_res.day_start AND consumed > 0;
    END IF;
    IF (v_charged ->> 'user_monthly') = 'true' THEN
      UPDATE public.user_quota_usage
         SET consumed = consumed - 1, updated_at = now()
       WHERE user_id = v_res.user_id AND period = 'monthly'
         AND period_start = v_res.month_start AND consumed > 0;
    END IF;
  END IF;
END;
$$;

-- ===========================================================================
-- 12. Admin writes: allowance override and consumed usage
-- ===========================================================================
-- The single admin write path for per-user quotas. Allowance and consumed are
-- separate branches, which is what makes a refund impossible to confuse with a
-- limit change:
--
--   p_field = 'consumed' -> changes consumed only (delta -1 refunds one
--                           request). Never touches any maximum allowance.
--   p_field = 'limit'    -> changes the admin override only. Never touches
--                           consumed usage.
--
-- Refunding more than the user has consumed is refused as a whole (ok=false)
-- rather than clamped, and consumed can never go below zero (guard plus CHECK).
-- The audit row is written here, in the same transaction as the change: either
-- both commit or neither does. The values are decided through the same helper the
-- function layer uses, so the two cannot drift.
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
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_start DATE;
  v_old   INT;
  v_new   INT;
  v_ident JSONB;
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
      -- Nothing changed, so nothing is audited as changed.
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

    -- Same wording the function layer uses today, so its call matches this row.
    v_ident := public.admin_audit_identity(
      CASE WHEN v_new < v_old THEN 'refund' ELSE 'usage_adjust' END,
      p_period || '_' || p_field, v_old, v_new, p_target_user);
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

    v_ident := public.admin_audit_identity(
      'limit_override', p_period || '_' || p_field, v_old, v_new, p_target_user);
  END IF;

  PERFORM public.write_admin_audit_log(
    p_admin_id, p_admin_email, p_target_user,
    v_ident ->> 'action', v_ident ->> 'field',
    v_ident -> 'old_value', v_ident -> 'new_value',
    p_reason, 'adjust_user_quota');

  RETURN jsonb_build_object(
    'ok', TRUE, 'field', p_field, 'period', p_period, 'period_start', v_start,
    'old_value', v_old, 'new_value', v_new, 'target_user_id', p_target_user);
END;
$$;

-- ===========================================================================
-- 13. Admin write: global limits
-- ===========================================================================
-- Locks the settings row, returns the authoritative old value, and writes its
-- audit row in the same transaction. p_admin_email is not supplied by
-- adminLimits.ts:60 (it only sends period and limit), so the row starts with a
-- placeholder and the function layer's own call completes it — the reason those
-- three parameters exist. All are trailing DEFAULTed, so the current two-argument
-- call resolves to this function unchanged.
CREATE OR REPLACE FUNCTION public.set_global_limit(
  p_period       TEXT,
  p_limit        INT,
  p_admin_id     UUID DEFAULT NULL,
  p_admin_email  TEXT DEFAULT NULL,
  p_reason       TEXT DEFAULT NULL,
  p_source       TEXT DEFAULT 'set_global_limit'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_old   INT;
  v_ident JSONB;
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

  IF NOT FOUND THEN
    RAISE EXCEPTION 'set_global_limit: no settings row with id = true';
  END IF;

  UPDATE public.ai_system_settings
     SET daily_request_limit   = CASE WHEN p_period = 'daily'   THEN p_limit
                                      ELSE daily_request_limit   END,
         monthly_request_limit = CASE WHEN p_period = 'monthly' THEN p_limit
                                      ELSE monthly_request_limit END,
         updated_at = now()
   WHERE id = true;

  v_ident := public.admin_audit_identity(
    'global_limit', p_period || '_limit', v_old, p_limit, NULL);

  PERFORM public.write_admin_audit_log(
    p_admin_id, p_admin_email, NULL,
    v_ident ->> 'action', v_ident ->> 'field',
    v_ident -> 'old_value', v_ident -> 'new_value',
    p_reason, p_source);

  RETURN jsonb_build_object('ok', TRUE, 'period', p_period,
                            'old_value', v_old, 'new_value', p_limit);
END;
$$;

-- ===========================================================================
-- 14. Function grants: service_role only
-- ===========================================================================
REVOKE ALL ON FUNCTION public.quota_period_start(TEXT)                       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.user_effective_limit(UUID, TEXT, TEXT)         FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.user_consumed(UUID, TEXT)                      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_audit_identity(TEXT, TEXT, INT, INT, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reserve_ai_request(TEXT, UUID, TEXT, BOOLEAN, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rollback_reservation(JSONB, UUID)              FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_ai_request(JSONB)                      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.adjust_user_quota(UUID, TEXT, UUID, TEXT, TEXT, INT, INT, TEXT)
                                                                             FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_global_limit(TEXT, INT, UUID, TEXT, TEXT, TEXT)
                                                                             FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.write_admin_audit_log(UUID, TEXT, UUID, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT)
                                                                             FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.quota_period_start(TEXT)                       TO service_role;
GRANT EXECUTE ON FUNCTION public.user_effective_limit(UUID, TEXT, TEXT)         TO service_role;
GRANT EXECUTE ON FUNCTION public.user_consumed(UUID, TEXT)                      TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_audit_identity(TEXT, TEXT, INT, INT, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.reserve_ai_request(TEXT, UUID, TEXT, BOOLEAN, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.rollback_reservation(JSONB, UUID)              TO service_role;
GRANT EXECUTE ON FUNCTION public.release_ai_request(JSONB)                      TO service_role;
GRANT EXECUTE ON FUNCTION public.adjust_user_quota(UUID, TEXT, UUID, TEXT, TEXT, INT, INT, TEXT)
                                                                                TO service_role;
GRANT EXECUTE ON FUNCTION public.set_global_limit(TEXT, INT, UUID, TEXT, TEXT, TEXT)
                                                                                TO service_role;
GRANT EXECUTE ON FUNCTION public.write_admin_audit_log(UUID, TEXT, UUID, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT)
                                                                                TO service_role;

-- ===========================================================================
-- 15. POSTFLIGHT — what the dashboard and the AI endpoints depend on
-- ===========================================================================
-- Read-only assertions. Every WARNING below is a real gap between this database
-- and the code that is about to rely on it.
DO $postflight$
DECLARE
  r            record;
  v_settings   public.ai_system_settings;
BEGIN
  -- Same canonical comparison as section 1, now run after the definitions
  -- exist: every owned function must be present with exactly the parameter list
  -- the application calls, and no other overload may survive alongside it.
  FOR r IN
    WITH expected(name, argtypes) AS (
      VALUES ('quota_period_start',    ARRAY['text']),
             ('user_effective_limit',  ARRAY['uuid','text','text']),
             ('user_consumed',         ARRAY['uuid','text']),
             ('admin_audit_identity',  ARRAY['text','text','integer','integer','uuid']),
             ('reserve_ai_request',    ARRAY['text','uuid','text','boolean','boolean']),
             ('release_ai_request',    ARRAY['jsonb']),
             ('rollback_reservation',  ARRAY['jsonb','uuid']),
             ('adjust_user_quota',     ARRAY['uuid','text','uuid','text','text',
                                             'integer','integer','text']),
             ('set_global_limit',      ARRAY['text','integer','uuid','text','text','text']),
             ('write_admin_audit_log', ARRAY['uuid','text','uuid','text','text',
                                             'jsonb','jsonb','text','text'])
    ),
    found AS (
      SELECT p.proname AS name, count(*) AS overloads
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public' AND p.proname IN (SELECT name FROM expected)
       GROUP BY p.proname
    ),
    shapes AS (
      SELECT p.oid::regprocedure::text AS ident,
             p.proname AS name,
             ARRAY(SELECT (x.t)::regtype::text
                     FROM unnest(p.proargtypes::oid[]) WITH ORDINALITY AS x(t, n)
                    ORDER BY x.n) AS actual
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public' AND p.proname IN (SELECT name FROM expected)
    )
    SELECT 'missing'  AS issue, e.name::text AS detail
      FROM expected e LEFT JOIN found f ON f.name = e.name
     WHERE f.name IS NULL
    UNION ALL
    SELECT 'ambiguous', s.ident FROM shapes s JOIN expected e ON e.name = s.name
     WHERE s.actual <> e.argtypes
    UNION ALL
    SELECT 'duplicate overloads', e.name::text || ' (' || f.overloads || ')'
      FROM expected e JOIN found f ON f.name = e.name
     WHERE f.overloads > 1
    ORDER BY 2
  LOOP
    RAISE WARNING 'postflight: % -- %', r.issue, r.detail;
  END LOOP;

  IF to_regprocedure('public.reserve_ai_request()') IS NOT NULL THEN
    RAISE WARNING 'postflight: the legacy zero-argument reserve_ai_request() still '
                  'exists; it can charge ai_monthly_usage behind the ledger.';
  END IF;
  IF to_regprocedure('public.release_ai_request()') IS NOT NULL THEN
    RAISE WARNING 'postflight: the legacy zero-argument release_ai_request() still '
                  'exists; it can decrement ai_monthly_usage without a reservation.';
  END IF;

  SELECT * INTO v_settings FROM public.ai_system_settings WHERE id = true;
  IF NOT FOUND THEN
    RAISE WARNING 'postflight: no ai_system_settings row with id = true, so every '
                  'RezLens-funded call will now be refused (fail closed).';
  ELSIF v_settings.daily_request_limit IS NULL OR v_settings.monthly_request_limit IS NULL THEN
    RAISE WARNING 'postflight: a global limit is NULL (daily = %, monthly = %); the '
                  'endpoints will fail closed.', v_settings.daily_request_limit,
                  v_settings.monthly_request_limit;
  END IF;

  IF (SELECT count(*) FROM pg_attribute
       WHERE attrelid = 'public.admin_audit_logs'::regclass
         AND attname IN ('admin_id', 'field', 'old_value', 'auto_recorded', 'source')) <> 5 THEN
    RAISE WARNING 'postflight: admin_audit_logs is missing one of admin_id / field / '
                  'old_value / auto_recorded / source.';
  END IF;

  RAISE NOTICE 'postflight: global limits are daily=% / monthly=%; the dashboard reads '
               'those as global.dailyLimit / global.monthlyLimit.',
    (SELECT daily_request_limit FROM public.ai_system_settings WHERE id = true),
    (SELECT monthly_request_limit FROM public.ai_system_settings WHERE id = true);
END
$postflight$;

SELECT id,
       daily_request_limit,
       monthly_request_limit,
       updated_at,
       'ai_daily_usage rows: '      || (SELECT count(*) FROM public.ai_daily_usage)::text      ||
       ' | ai_monthly_usage rows: ' || (SELECT count(*) FROM public.ai_monthly_usage)::text     ||
       ' | open reservations: '      || (SELECT count(*) FROM public.ai_request_reservations
                                          WHERE released_at IS NULL)::text                       ||
       ' | audit rows: '            || (SELECT count(*) FROM public.admin_audit_logs)::text     AS counters
  FROM public.ai_system_settings;
