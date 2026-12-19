import type { SupabaseClient } from "@supabase/supabase-js";

export interface IndividualDailyQuotaResult {
  allowed: boolean;
  dayCount: number;
}

// Next local midnight, matching the day_reset value the endpoints already use.
export function nextDailyReset(now = new Date()): string {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  today.setDate(today.getDate() + 1);
  return today.toISOString();
}

// Atomically consumes one individual daily quota unit. The RPC performs the
// reset, limit check, and increment in a single statement. Any database error
// is thrown so the endpoint fails closed instead of returning success.
export async function consumeIndividualDailyQuota(
  supabase: SupabaseClient,
  userId: string,
  dailyLimit: number,
  dayReset: string
): Promise<IndividualDailyQuotaResult> {
  const { data, error } = await supabase.rpc("consume_individual_daily_quota", {
    p_user_id: userId,
    p_limit: dailyLimit,
    p_day_reset: dayReset,
  });

  if (error) {
    throw new Error(`Failed to consume individual daily quota: ${error.message}`);
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row.allowed !== "boolean") {
    throw new Error("Failed to consume individual daily quota: invalid RPC response");
  }

  return {
    allowed: row.allowed,
    dayCount: typeof row.day_count === "number" ? row.day_count : 0,
  };
}

// Restores one individual daily quota unit. The caller supplies a single
// per-request key; the database records that key and performs the decrement
// in one transaction, so retrying the RPC or invoking it twice for the same
// request can never refund more than once.
export async function refundIndividualDailyQuota(
  supabase: SupabaseClient,
  userId: string,
  refundKey: string
): Promise<boolean> {
  if (!userId || !refundKey) return false;

  let lastError: any = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await supabase.rpc("refund_individual_daily_quota", {
      p_user_id: userId,
      p_refund_key: refundKey,
    });

    if (error) {
      lastError = error;
      continue;
    }

    const row: any = Array.isArray(data) ? data[0] : data;
    if (row && typeof row.refunded === "boolean") {
      return row.refunded === true;
    }
    lastError = new Error("refund_individual_daily_quota returned an invalid response");
  }

  console.error(
    "[individualDailyQuota] refund failed:",
    lastError?.message || "invalid RPC response"
  );
  return false;
}
