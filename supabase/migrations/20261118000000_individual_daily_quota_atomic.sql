-- Atomic individual daily quota for the six AI endpoints.
--
-- Scope: rate_limits.day_count only. This does NOT replace, modify, or call the
-- global quota RPCs (reserve_ai_request / release_ai_request / rollback_reservation).
--
-- The endpoint pre-check remains for fast 429 responses. This function is the
-- authoritative consume step after a provider request succeeds, so concurrent
-- requests serialize on the rate_limits row and cannot all pass the limit.
--
-- A missing row is created with day_count = 1. Concurrent first calls are safe:
-- INSERT ... ON CONFLICT (user_id) serializes on the rate_limits key, so one
-- call creates the row and the others take the UPDATE branch against it; none
-- raises a duplicate-key error. An expired day_reset is reset to 1 and advanced
-- to p_day_reset. A row already at p_limit is not updated and returns
-- allowed = false. Any SQL error raises, so callers can fail closed.
--
-- The endpoints' own pre-check insert also tolerates a 23505 by re-reading the
-- row, so two simultaneous first requests never surface a duplicate-key 500.
--
-- Apply this migration before deploying the endpoint changes: if the function
-- is missing, the endpoints fail closed (500) rather than allowing usage.
-- Assumes rate_limits.user_id is unique (the endpoints already read it with
-- .single(), so production must have at most one row per user).

CREATE OR REPLACE FUNCTION public.consume_individual_daily_quota(
  p_user_id  UUID,
  p_limit    INTEGER,
  p_day_reset TIMESTAMPTZ
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'consume_individual_daily_quota: p_user_id is required';
  END IF;

  IF p_limit IS NULL OR p_limit < 1 THEN
    RAISE EXCEPTION 'consume_individual_daily_quota: p_limit must be at least 1';
  END IF;

  IF p_day_reset IS NULL THEN
    RAISE EXCEPTION 'consume_individual_daily_quota: p_day_reset is required';
  END IF;

  INSERT INTO public.rate_limits (user_id, day_count, day_reset, hour_count, minute_count)
  VALUES (p_user_id, 1, p_day_reset, 0, 0)
  ON CONFLICT (user_id) DO UPDATE
     SET day_count = CASE
           WHEN public.rate_limits.day_reset IS NULL
             OR public.rate_limits.day_reset <= now()
           THEN 1
           ELSE COALESCE(public.rate_limits.day_count, 0) + 1
         END,
         day_reset = CASE
           WHEN public.rate_limits.day_reset IS NULL
             OR public.rate_limits.day_reset <= now()
           THEN EXCLUDED.day_reset
           ELSE public.rate_limits.day_reset
         END
   WHERE public.rate_limits.day_reset IS NULL
      OR public.rate_limits.day_reset <= now()
      OR COALESCE(public.rate_limits.day_count, 0) < p_limit
  RETURNING day_count INTO v_count;

  IF NOT FOUND THEN
    SELECT day_count INTO v_count
      FROM public.rate_limits
     WHERE user_id = p_user_id;

    RETURN jsonb_build_object(
      'allowed', FALSE,
      'day_count', COALESCE(v_count, p_limit)
    );
  END IF;

  RETURN jsonb_build_object('allowed', TRUE, 'day_count', v_count);
END;
$$;

REVOKE ALL ON FUNCTION public.consume_individual_daily_quota(UUID, INTEGER, TIMESTAMPTZ)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.consume_individual_daily_quota(UUID, INTEGER, TIMESTAMPTZ)
  TO service_role;
