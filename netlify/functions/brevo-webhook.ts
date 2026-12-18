import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { timingSafeEqual } from "node:crypto";
import { supabase } from "./lib/supabaseClient";
import { corsHeadersFor, handleOptions } from "./lib/cors";
import { syncMarketingOptOut } from "./lib/brevo";
import { classifyMarketingUnsubscribe, buildMarketingUnsubscribeEventKey } from "./lib/brevoWebhook";

/**
 * Brevo marketing webhook: syncs Brevo-side unsubscribes back into Supabase.
 *
 * POST /.netlify/functions/brevo-webhook
 *
 * Configure in Brevo (Settings -> Webhooks) as a MARKETING webhook with
 * event "unsubscribed" and auth type "bearer" using the same token as the
 * BREVO_WEBHOOK_TOKEN env var:
 *   url:   https://rezlens.app/api/brevo-webhook
 *   type:  marketing
 *   events: ["unsubscribed"]
 *   auth:  { "type": "bearer", "token": "<BREVO_WEBHOOK_TOKEN>" }
 *
 * Security: only Bearer-token-authenticated requests are processed
 * (timing-safe compare). Payloads from anywhere else get 401.
 *
 * Unsubscribe SCOPE (see lib/brevoWebhook.ts): the payload's `list_id` array
 * names the lists the recipient unsubscribed from. Events whose list_id
 * names other lists only are acknowledged and ignored — they do not concern
 * RezLens marketing. Events for our list, or whose scope cannot be
 * determined (list_id missing), result in local consent=false plus an
 * idempotent removal from the RezLens marketing list ONLY. This handler
 * never sets or clears the global email blacklist: a campaign-level
 * unsubscribe is respected at its own scope, and a global block (if Brevo
 * applied one) is left exactly as Brevo set it.
 *
 * Idempotency: every in-scope event is hashed into brevo_webhook_events
 * (PK). A redelivered "processed" event is acknowledged without side
 * effects; a crashed attempt ("received") is safely reprocessed because all
 * writes are idempotent. Processing failures return 5xx so Brevo can
 * redeliver.
 *
 * This only affects marketing consent. Supabase Auth emails (verification,
 * password resets) are never touched.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ok(event: HandlerEvent, body: Record<string, unknown>): HandlerResponse {
  return { statusCode: 200, headers: corsHeadersFor(event), body: JSON.stringify(body) };
}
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
  if (event.httpMethod !== "POST") return fail(event, 405, "Method not allowed");

  try {
    const token = process.env.BREVO_WEBHOOK_TOKEN;
    if (!token) return fail(event, 503, "Webhook is not configured");

    const authHeader = event.headers.authorization || event.headers.Authorization;
    if (!authHeader?.startsWith("Bearer ") || !safeEqual(authHeader.replace("Bearer ", ""), token)) {
      return fail(event, 401, "Unauthorized");
    }

    let payload: Record<string, any>;
    try {
      payload = JSON.parse(event.body || "{}");
    } catch {
      return fail(event, 400, "Invalid payload");
    }

    // Marketing webhook sends event: "unsubscribe"; tolerate the
    // transactional spelling too. Everything else is acknowledged and
    // ignored so Brevo does not keep retrying.
    const eventType = typeof payload.event === "string" ? payload.event : "";
    if (eventType !== "unsubscribe" && eventType !== "unsubscribed") {
      return ok(event, { ignored: true, event: eventType || "unknown" });
    }

    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    if (!email || !EMAIL_RE.test(email)) {
      return fail(event, 400, "Missing or invalid email");
    }

    // ------------------------------------------------------------------
    // Unsubscribe scope: only events that concern the RezLens marketing
    // list change anything. Events naming other lists only are acked and
    // ignored. Unknown scope (list_id missing/unusable) is handled
    // conservatively as an in-scope unsubscribe — see classifyMarketingUnsubscribe.
    // ------------------------------------------------------------------
    const listId = Number(process.env.BREVO_MARKETING_LIST_ID);
    const scope = classifyMarketingUnsubscribe(payload, listId);
    if (scope === "out_of_scope") {
      return ok(event, { ignored: "out_of_scope" });
    }

    // ------------------------------------------------------------------
    // Idempotency ledger.
    // ------------------------------------------------------------------
    const eventKey = buildMarketingUnsubscribeEventKey(payload, email);
    const { data: inserted, error: insertError } = await supabase
      .from("brevo_webhook_events")
      .insert({
        event_key: eventKey,
        event_type: eventType,
        email,
        campaign_id: typeof payload.camp_id === "number" ? payload.camp_id : null,
        payload,
        status: "received",
      })
      .select("status")
      .single();

    if (insertError) {
      if (insertError.code === "23505") {
        // Already seen. Acknowledge processed duplicates; reprocess a stale
        // "received" row (previous attempt crashed or failed mid-flight).
        const { data: existing } = await supabase
          .from("brevo_webhook_events")
          .select("status")
          .eq("event_key", eventKey)
          .maybeSingle();
        if (existing?.status === "processed") {
          return ok(event, { duplicate: true });
        }
      } else {
        console.error("[brevo-webhook] failed to record event:", insertError.message);
        return fail(event, 500, "Failed to record event");
      }
    }

    // ------------------------------------------------------------------
    // Resolve the email to a RezLens account (service-role only SQL
    // function; no client can probe emails through it).
    // ------------------------------------------------------------------
    const { data: userId, error: rpcError } = await supabase.rpc("lemonsqueezy_user_id_by_email", {
      p_email: email,
    });
    if (rpcError) {
      console.error("[brevo-webhook] user lookup failed:", rpcError.message);
      return fail(event, 500, "User lookup failed");
    }

    if (!userId || typeof userId !== "string" || !UUID_RE.test(userId)) {
      // Not a RezLens account — nothing to sync locally. Acknowledge so the
      // event is not redelivered forever.
      await supabase
        .from("brevo_webhook_events")
        .update({ status: "processed", processed_at: new Date().toISOString() })
        .eq("event_key", eventKey);
      return ok(event, { ignored: "no_matching_user" });
    }

    // ------------------------------------------------------------------
    // Record the withdrawal locally (source of truth). Never opts in.
    // ------------------------------------------------------------------
    const now = new Date().toISOString();
    const ip =
      event.headers["x-nf-client-connection-ip"] ||
      event.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
      null;

    const { error: upsertError } = await supabase.from("marketing_consent").upsert(
      {
        user_id: userId,
        email,
        email_marketing_consent: false,
        consent_source: "brevo_webhook",
        consent_updated_at: now,
        updated_at: now,
        brevo_sync_status: "synced",
        brevo_synced_at: now,
      },
      { onConflict: "user_id" }
    );
    if (upsertError) {
      console.error("[brevo-webhook] failed to record consent:", upsertError.message);
      return fail(event, 500, "Failed to record consent change");
    }

    const { error: eventInsertError } = await supabase.from("marketing_consent_events").insert({
      user_id: userId,
      consent: false,
      source: "brevo_webhook",
      ip_address: ip,
      user_agent: event.headers["user-agent"] || null,
    });
    if (eventInsertError) {
      console.error("[brevo-webhook] failed to record consent event:", eventInsertError.message);
      return fail(event, 500, "Failed to record consent event");
    }

    // ------------------------------------------------------------------
    // Mirror the unsubscribe at its scope in Brevo: remove the contact
    // from the RezLens marketing list ONLY (idempotent; missing contact =
    // ok). The global email blacklist is never set or cleared here — a
    // global block applied by Brevo for this unsubscribe is left as-is.
    // Failure -> 5xx so Brevo redelivers.
    // ------------------------------------------------------------------
    const apiKey = process.env.BREVO_API_KEY;
    if (apiKey && Number.isInteger(listId) && listId > 0) {
      try {
        await syncMarketingOptOut(apiKey, listId, email);
      } catch (err: any) {
        console.error("[brevo-webhook] Brevo suppression sync failed:", err?.message || "unknown");
        // Do not let the row claim 'synced'; mark it failed for reconciliation
        // and leave the ledger row "received" so a redelivery retries.
        await supabase
          .from("marketing_consent")
          .update({ brevo_sync_status: "failed", brevo_synced_at: null })
          .eq("user_id", userId);
        return fail(event, 502, "Partial sync; retrying");
      }
    }

    await supabase
      .from("brevo_webhook_events")
      .update({ status: "processed", processed_at: new Date().toISOString() })
      .eq("event_key", eventKey);

    return ok(event, { success: true, consent: false });
  } catch (err: any) {
    return fail(event, 500, err.message || "Internal error");
  }
};

export { handler };
