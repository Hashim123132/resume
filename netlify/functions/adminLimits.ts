import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { supabase } from "./lib/supabaseClient";
import { handleOptions } from "./lib/cors";
import { adminJson, clamp, requireAdmin } from "./lib/adminAuth";

const MAX_LIMIT = 10_000_000;

// Global RezLens-funded limits. These numbers are backend-only: this endpoint
// is reachable exclusively by allowlisted admins, and the user-facing
// responses in the AI endpoints never reveal them.
const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return handleOptions(event);
  if (event.httpMethod !== "GET" && event.httpMethod !== "PATCH") {
    return adminJson(405, event, { error: "Method not allowed" });
  }

  const auth = await requireAdmin(event);
  if (!auth.ok) return adminJson(auth.statusCode, event, { error: auth.error });

  try {
    if (event.httpMethod === "GET") {
      const { data, error } = await supabase
        .from("ai_system_settings")
        .select("daily_request_limit, monthly_request_limit, updated_at")
        .eq("id", true)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return adminJson(200, event, { limits: data });
    }

    let body: any;
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return adminJson(400, event, { error: "Invalid JSON body" });
    }

    const period = body.period;
    if (period !== "daily" && period !== "monthly") {
      return adminJson(400, event, { error: "Invalid period" });
    }
    const limit = clamp(body.limit, 1, MAX_LIMIT, -1);
    if (limit < 0) {
      return adminJson(400, event, { error: "A global limit must be a whole number of at least 1" });
    }
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 500) : "";

    // set_global_limit locks the settings row and returns what it actually
    // replaced, so the audit entry cannot describe a value the database never
    // held.
    const { data, error } = await supabase.rpc("set_global_limit", {
      p_period: period,
      p_limit: limit,
    });
    if (error) {
      return adminJson(400, event, { error: "Change rejected", detail: error.message });
    }

    const row: any = Array.isArray(data) ? data[0] : data;
    await supabase.rpc("write_admin_audit_log", {
      p_admin_id: auth.actor.id,
      p_admin_email: auth.actor.email,
      p_target_user_id: null,
      p_action: "global_limit",
      p_field: `${period}_limit`,
      p_old_value: row?.old_value ?? null,
      p_new_value: row?.new_value ?? null,
      p_reason: reason || null,
    });

    return adminJson(200, event, {
      period,
      oldValue: row?.old_value ?? null,
      newValue: row?.new_value ?? limit,
    });
  } catch (err: any) {
    return adminJson(500, event, { error: err.message || "Failed to update global limits" });
  }
};

export { handler };
