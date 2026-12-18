import type { SupabaseClient } from "@supabase/supabase-js";
import { subscriptionGrantsAccess, tierRank, type Tier } from "./lemonsqueezy";

/**
 * Server-side source of truth for paid access.
 *
 * Reads Lemon Squeezy subscription rows (written only by the signed webhook)
 * and derives the tier from the live status. Nothing on the client can
 * influence this value.
 *
 * Returns `null` when the user has no Lemon Squeezy subscription rows at all,
 * which means the caller should fall back to its legacy server-maintained
 * tier (e.g. a Safepay order) instead of dropping existing access.
 *
 * Returns a concrete tier (possibly `free`) as soon as any Lemon Squeezy row
 * exists, so an expired/failed subscription can never be masked by a stale
 * tier stored elsewhere.
 */
export async function getVerifiedTier(
  supabase: SupabaseClient,
  userId: string
): Promise<Tier | null> {
  const { data, error } = await supabase
    .from("lemonsqueezy_subscriptions")
    .select("plan, status, ends_at")
    .eq("user_id", userId);

  if (error) {
    console.error("[ls:access] subscription lookup failed:", error.message);
    return null;
  }

  if (!data || data.length === 0) return null;

  let best: Tier = "free";
  for (const row of data as Array<{
    plan: string | null;
    status: string | null;
    ends_at: string | null;
  }>) {
    const grants =
      (row.plan === "pro" || row.plan === "premium") &&
      subscriptionGrantsAccess(row.status, row.ends_at);
    if (grants && tierRank(row.plan as Tier) > tierRank(best)) {
      best = row.plan as Tier;
    }
  }

  return best;
}

/**
 * Combines verified Lemon Squeezy status with the caller's existing
 * server-maintained tier. Verified status wins whenever Lemon Squeezy data
 * exists for the user; otherwise the legacy tier is preserved.
 */
export async function resolveTier(
  supabase: SupabaseClient,
  userId: string,
  legacyTier: Tier
): Promise<Tier> {
  const verified = await getVerifiedTier(supabase, userId);
  return verified === null ? legacyTier : verified;
}
