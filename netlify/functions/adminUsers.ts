import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { supabase } from "./lib/supabaseClient";
import { handleOptions } from "./lib/cors";
import { adminJson, clamp, isUuid, requireAdmin, AuthUser } from "./lib/adminAuth";
import { allUsers } from "./lib/adminUserCache";
import { resolveTier } from "./lib/access";
import type { Tier } from "./lib/lemonsqueezy";

export const PLAN_DEFAULTS: Record<string, { daily: number; monthly: number }> = {
  // Must mirror public.user_effective_limit() in
  // supabase/migrations/20261117000000_admin_quotas_and_audit.sql.
  free: { daily: 3, monthly: 3 * 31 },
  pro: { daily: 30, monthly: 30 * 31 },
  premium: { daily: 100, monthly: 100 * 31 },
};

export interface AdminUserRow {
  id: string;
  email: string | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  tier: Tier;
  hasApiKey: boolean;
  dayCount: number;
  limits: {
    daily: { effective: number; source: "plan" | "override"; consumed: number; remaining: number };
    monthly: { effective: number; source: "plan" | "override"; consumed: number; remaining: number };
  };
}

// Attaches server-side allowance and consumed counters to one user. Nothing
// here trusts a client-supplied number: allowance comes from the plan plus any
// admin override, usage comes from user_quota_usage.
export async function buildUserRow(user: AuthUser): Promise<AdminUserRow> {
  const [overrideRes, dailyRes, monthlyRes, keyRes, rateLimitRes] = await Promise.all([
    supabase
      .from("user_quota_overrides")
      .select("daily_limit, monthly_limit")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.rpc("user_consumed", { p_user_id: user.id, p_period: "daily" }),
    supabase.rpc("user_consumed", { p_user_id: user.id, p_period: "monthly" }),
    supabase
      .from("api_keys")
      .select("provider")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle(),
    supabase.from("rate_limits").select("tier, day_count").eq("user_id", user.id).maybeSingle(),
  ]);

  const tier = await resolveTier(supabase, user.id, (rateLimitRes.data?.tier as Tier) || "free");
  const defaults = PLAN_DEFAULTS[tier] || PLAN_DEFAULTS.free;

  const window = (override: number | null, fallback: number, consumed: number) => ({
    effective: override ?? fallback,
    source: override === null ? ("plan" as const) : ("override" as const),
    consumed,
    remaining: Math.max(0, (override ?? fallback) - consumed),
  });

  const dailyOverride = overrideRes.data?.daily_limit ?? null;
  const monthlyOverride = overrideRes.data?.monthly_limit ?? null;
  const dailyConsumed = Number(dailyRes.data ?? 0) || 0;
  const monthlyConsumed = Number(monthlyRes.data ?? 0) || 0;

  return {
    id: user.id,
    email: user.email ?? null,
    created_at: user.created_at ?? null,
    last_sign_in_at: user.last_sign_in_at ?? null,
    tier,
    hasApiKey: !!keyRes.data,
    dayCount: rateLimitRes.data?.day_count ?? 0,
    limits: {
      daily: window(dailyOverride, defaults.daily, dailyConsumed),
      monthly: window(monthlyOverride, defaults.monthly, monthlyConsumed),
    },
  };
}

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return handleOptions(event);
  if (event.httpMethod !== "GET") {
    return adminJson(405, event, { error: "Method not allowed" });
  }

  const auth = await requireAdmin(event);
  if (!auth.ok) return adminJson(auth.statusCode, event, { error: auth.error });

  try {
    const q = (event.queryStringParameters?.q || "").trim();
    const page = clamp(event.queryStringParameters?.page, 1, 1_000_000, 1);
    const perPage = clamp(event.queryStringParameters?.perPage, 1, 50, 20);

    const { users: all, complete } = await allUsers();
    const totalUsers = all.length;

    let matched: AuthUser[];
    if (q && isUuid(q)) {
      matched = all.filter((u) => u.id.toLowerCase() === q.toLowerCase());
    } else if (q) {
      const needle = q.toLowerCase();
      matched = all.filter((u) => (u.email || "").toLowerCase().includes(needle));
    } else {
      matched = all;
    }

    const start = (page - 1) * perPage;
    const rows = await Promise.all(matched.slice(start, start + perPage).map(buildUserRow));

    return adminJson(200, event, {
      totalUsers,
      // A capped scan means the number shown is a floor, not the truth.
      totalUsersComplete: complete,
      matched: matched.length,
      page,
      perPage,
      users: rows,
    });
  } catch (err: any) {
    return adminJson(500, event, { error: err.message || "Failed to list users" });
  }
};

export { handler };

