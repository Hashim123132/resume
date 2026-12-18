import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { timingSafeEqual } from "node:crypto";
import { supabase } from "./lib/supabaseClient";
import { corsHeadersFor, handleOptions } from "./lib/cors";

/**
 * Export users who EXPLICITLY opted in to marketing emails.
 *
 * GET /.netlify/functions/export-marketing-consent
 *   Authorization: Bearer <MARKETING_EXPORT_API_KEY>
 *
 * - Requires the server-side MARKETING_EXPORT_API_KEY env var (never shipped
 *   to the client). The service-role key stays inside Netlify Functions.
 * - Returns only rows where email_marketing_consent = true, via the
 *   marketing_opted_in_users view. Users with no row, or consent = false,
 *   are never included — nothing is ever assumed opted in.
 * - Safe to call repeatedly; it never mutates data and never contacts Brevo.
 */

function fail(event: HandlerEvent, statusCode: number, error: string): HandlerResponse {
  return { statusCode, headers: corsHeadersFor(event), body: JSON.stringify({ error }) };
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return handleOptions(event);
  if (event.httpMethod !== "GET") return fail(event, 405, "Method not allowed");

  try {
    const apiKey = process.env.MARKETING_EXPORT_API_KEY;
    if (!apiKey) return fail(event, 503, "Export is not configured");

    const authHeader = event.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) return fail(event, 401, "Missing authorization");
    if (!safeEqual(authHeader.replace("Bearer ", ""), apiKey)) return fail(event, 403, "Forbidden");

    const { data, error } = await supabase
      .from("marketing_opted_in_users")
      .select("user_id, email, consent_updated_at, consent_source, brevo_sync_status, brevo_synced_at")
      .order("consent_updated_at", { ascending: true });

    if (error) return fail(event, 500, "Failed to load opted-in users");

    return {
      statusCode: 200,
      headers: corsHeadersFor(event),
      body: JSON.stringify({
        count: data?.length ?? 0,
        generatedAt: new Date().toISOString(),
        users: (data ?? []).map((row: any) => ({
          userId: row.user_id,
          email: row.email,
          consentUpdatedAt: row.consent_updated_at,
          consentSource: row.consent_source,
          brevoSyncStatus: row.brevo_sync_status ?? null,
          brevoSyncedAt: row.brevo_synced_at ?? null,
        })),
      }),
    };
  } catch (err: any) {
    return fail(event, 500, err.message || "Internal error");
  }
};

export { handler };
