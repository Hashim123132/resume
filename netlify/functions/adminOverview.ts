import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { supabase } from "./lib/supabaseClient";
import { handleOptions } from "./lib/cors";
import { adminJson, requireAdmin } from "./lib/adminAuth";
import { allUsers } from "./lib/adminUserCache";

// Period boundaries are computed here and must match public.quota_period_start(),
// which uses the database clock in UTC.
function utcDayStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function utcMonthStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return handleOptions(event);
  if (event.httpMethod !== "GET") {
    return adminJson(405, event, { error: "Method not allowed" });
  }

  const auth = await requireAdmin(event);
  if (!auth.ok) return adminJson(auth.statusCode, event, { error: auth.error });

  try {
    const now = new Date();
    const dayStart = utcDayStart(now).toISOString();
    const monthStart = utcMonthStart(now).toISOString();

    const [
      settingsRes,
      dailyUsageRes,
      monthlyUsageRes,
      todayRes,
      monthRes,
      monthRowsRes,
      auditRes,
      users,
    ] = await Promise.all([
      supabase.from("ai_system_settings").select("daily_request_limit, monthly_request_limit").eq("id", true).maybeSingle(),
      supabase.from("ai_daily_usage").select("day_start, request_count").order("day_start", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("ai_monthly_usage").select("month_start, request_count").order("month_start", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("ai_usage").select("id", { count: "exact", head: true }).gte("timestamp", dayStart),
      supabase.from("ai_usage").select("id", { count: "exact", head: true }).gte("timestamp", monthStart),
      // Grouped in code: PostgREST aggregate views are not deployed here.
      supabase.from("ai_usage").select("provider, is_platform_funded").gte("timestamp", monthStart).limit(20000),
      supabase.from("admin_audit_logs").select("*").order("created_at", { ascending: false }).limit(10),
      allUsers(),
    ]);

    const providerBreakdown: Record<string, number> = {};
    let platformFunded = 0;
    let userKeyFunded = 0;
    for (const row of monthRowsRes.data || []) {
      providerBreakdown[row.provider] = (providerBreakdown[row.provider] || 0) + 1;
      if (row.is_platform_funded) platformFunded += 1;
      else userKeyFunded += 1;
    }

    const todayKey = utcDayStart(now).toISOString().slice(0, 10);
    const monthKey = utcMonthStart(now).toISOString().slice(0, 10);

    return adminJson(200, event, {
      users: {
        total: users.users.length,
        complete: users.complete,
      },
      requests: {
        today: todayRes.count ?? 0,
        month: monthRes.count ?? 0,
        monthTruncated: (monthRowsRes.data || []).length >= 20000,
      },
      global: {
        dailyLimit: settingsRes.data?.daily_request_limit ?? null,
        monthlyLimit: settingsRes.data?.monthly_request_limit ?? null,
        // Only compare counters that belong to the CURRENT window; an older
        // row means nothing has been spent in this one yet.
        dailyUsed: dailyUsageRes.data?.day_start === todayKey ? dailyUsageRes.data.request_count : 0,
        monthlyUsed: monthlyUsageRes.data?.month_start === monthKey ? monthlyUsageRes.data.request_count : 0,
      },
      providerBreakdown,
      funding: { platformFunded, userKeyFunded },
      recentAdminActivity: auditRes.data || [],
    });
  } catch (err: any) {
    return adminJson(500, event, { error: err.message || "Failed to load overview" });
  }
};

export { handler };
