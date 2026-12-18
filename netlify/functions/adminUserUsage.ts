import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { supabase } from "./lib/supabaseClient";
import { handleOptions } from "./lib/cors";
import { adminJson, clamp, isUuid, requireAdmin } from "./lib/adminAuth";
import { invalidateUserCache } from "./lib/adminUserCache";
import { PLAN_DEFAULTS, buildUserRow } from "./adminUsers";

const MAX_LIMIT = 1_000_000;

// Allowance changes and usage changes are deliberately separate code paths:
// a refund never moves a maximum, and a maximum never moves usage. The heavy
// lifting is in public.adjust_user_quota(), which decides both values
// atomically and returns the authoritative before/after pair.
const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return handleOptions(event);
  if (event.httpMethod !== "POST") {
    return adminJson(405, event, { error: "Method not allowed" });
  }

  const auth = await requireAdmin(event);
  if (!auth.ok) return adminJson(auth.statusCode, event, { error: auth.error });

  let body: any;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return adminJson(400, event, { error: "Invalid JSON body" });
  }

  const targetUserId = String(body.target_user_id || "");
  const field = body.field;
  const period = body.period;
  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 500) : "";

  if (!isUuid(targetUserId)) {
    return adminJson(400, event, { error: "Invalid user" });
  }
  if (field !== "consumed" && field !== "limit") {
    return adminJson(400, event, { error: "Invalid field" });
  }
  if (period !== "daily" && period !== "monthly") {
    return adminJson(400, event, { error: "Invalid period" });
  }

  try {
    const { data: target } = await supabase.auth.admin.getUserById(targetUserId);
    if (!target.user) {
      return adminJson(404, event, { error: "No such user" });
    }

    const args: Record<string, unknown> = {
      p_admin_id: auth.actor.id,
      p_admin_email: auth.actor.email,
      p_target_user: targetUserId,
      p_field: field,
      p_period: period,
      p_reason: reason || null,
    };

    if (field === "consumed") {
      const delta = Number(body.delta);
      if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 100_000) {
        return adminJson(400, event, { error: "Invalid adjustment" });
      }
      args.p_delta = delta;
    } else {
      // A new allowance must be a whole number the plan could plausibly mean,
      // and it cannot be below what the user has already consumed in that
      // window, or the next request would be charged against a negative
      // balance.
      const newLimit = clamp(body.new_limit, 0, MAX_LIMIT, -1);
      if (newLimit < 0) {
        return adminJson(400, event, { error: "Invalid limit" });
      }
      const { data: consumed } = await supabase.rpc("user_consumed", {
        p_user_id: targetUserId,
        p_period: period,
      });
      if (newLimit < Number(consumed ?? 0)) {
        return adminJson(400, event, {
          error: `This user has already used ${Number(consumed ?? 0)} requests in the current ${period} window. Refund usage first.`,
        });
      }
      args.p_delta = 0;
      args.p_new_limit = newLimit;
    }

    const { data: result, error } = await supabase.rpc("adjust_user_quota", args);
    if (error) {
      // The database function raised (malformed input that survived our
      // checks, or a constraint). Nothing was written.
      return adminJson(400, event, { error: "Adjustment rejected", detail: error.message });
    }

    const row: any = Array.isArray(result) ? result[0] : result;
    if (!row?.ok) {
      return adminJson(409, event, {
        error:
          row?.reason === "refund_exceeds_consumed"
            ? `This user has only ${row.old_value} consumed ${period} requests — the refund would take usage below zero. Nothing was changed.`
            : "Adjustment rejected. Nothing was changed.",
        oldValue: row?.old_value ?? null,
      });
    }

    await supabase.rpc("write_admin_audit_log", {
      p_admin_id: auth.actor.id,
      p_admin_email: auth.actor.email,
      p_target_user_id: targetUserId,
      p_action: field === "consumed" ? (Number(row.new_value) < Number(row.old_value) ? "refund" : "usage_adjust") : "limit_override",
      p_field: `${period}_${field}`,
      p_old_value: row.old_value ?? null,
      p_new_value: row.new_value ?? null,
      p_reason: reason || null,
    });

    invalidateUserCache();
    const updated = await buildUserRow(target.user as any);

    return adminJson(200, event, {
      result: {
        field,
        period,
        oldValue: row.old_value,
        newValue: row.new_value,
        planDefaults: PLAN_DEFAULTS[updated.tier] || PLAN_DEFAULTS.free,
      },
      user: updated,
    });
  } catch (err: any) {
    return adminJson(500, event, { error: err.message || "Failed to apply adjustment" });
  }
};

export { handler };
