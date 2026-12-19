-- One-time refunds for the individual daily AI credit counter.
--
-- consume_individual_daily_quota increments rate_limits.day_count before a
-- provider dispatch. If every AI response attempt is rejected by validation,
-- the endpoint restores that single unit using a server-generated refund key.
-- The primary key on individual_quota_refunds makes the decrement idempotent:
-- retries or duplicate calls with the same key are no-ops.

CREATE TABLE IF NOT EXISTS public.individual_quota_refunds (
  refund_key  UUID PRIMARY KEY,
  user_id     UUID NOT NULL,
  refunded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS individual_quota_refunds_user_idx
  ON public.individual_quota_refunds (user_id, refunded_at DESC);

ALTER TABLE public.individual_quota_refunds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.individual_quota_refunds FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.individual_quota_refunds TO service_role;

CREATE OR REPLACE FUNCTION public.refund_individual_daily_quota(
  p_user_id    UUID,
  p_refund_key UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inserted  UUID;
  v_day_count INTEGER;
BEGIN
  IF p_user_id IS NULL OR p_refund_key IS NULL THEN
    RAISE EXCEPTION 'refund_individual_daily_quota: p_user_id and p_refund_key are required';
  END IF;

  -- Claim the refund key exactly once. A concurrent replay blocks on the
  -- primary key and then returns without decrementing again.
  INSERT INTO public.individual_quota_refunds (refund_key, user_id)
  VALUES (p_refund_key, p_user_id)
  ON CONFLICT (refund_key) DO NOTHING
  RETURNING refund_key INTO v_inserted;

  IF v_inserted IS NULL THEN
    RETURN jsonb_build_object('refunded', FALSE, 'duplicate', TRUE);
  END IF;

  UPDATE public.rate_limits
     SET day_count = day_count - 1
   WHERE user_id = p_user_id
     AND COALESCE(day_count, 0) > 0
     AND (day_reset IS NULL OR day_reset > now())
  RETURNING day_count INTO v_day_count;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('refunded', FALSE, 'reason', 'nothing_to_refund');
  END IF;

  RETURN jsonb_build_object('refunded', TRUE, 'day_count', v_day_count);
END;
$$;

REVOKE ALL ON FUNCTION public.refund_individual_daily_quota(UUID, UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_individual_daily_quota(UUID, UUID)
  TO service_role;
