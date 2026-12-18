import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { supabase } from "./lib/supabaseClient";
import { handleOptions } from "./lib/cors";
import { adminJson, clamp, isUuid, requireAdmin } from "./lib/adminAuth";

// The audit log is append-only from the dashboard's point of view: this
// endpoint is read-only, RLS grants authenticated users nothing, and no
// function anywhere exposes an UPDATE or DELETE on admin_audit_logs.
const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return handleOptions(event);
  if (event.httpMethod !== "GET") {
    return adminJson(405, event, { error: "Method not allowed" });
  }

  const auth = await requireAdmin(event);
  if (!auth.ok) return adminJson(auth.statusCode, event, { error: auth.error });

  try {
    const page = clamp(event.queryStringParameters?.page, 1, 1000, 1);
    const perPage = clamp(event.queryStringParameters?.perPage, 1, 100, 50);
    const target = (event.queryStringParameters?.target || "").trim();

    let query = supabase
      .from("admin_audit_logs")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range((page - 1) * perPage, (page - 1) * perPage + perPage - 1);

    if (target && isUuid(target)) {
      query = query.eq("target_user_id", target);
    }

    const { data, error, count } = await query;
    if (error) throw new Error(error.message);

    return adminJson(200, event, { total: count ?? 0, page, perPage, entries: data || [] });
  } catch (err: any) {
    return adminJson(500, event, { error: err.message || "Failed to load audit log" });
  }
};

export { handler };
