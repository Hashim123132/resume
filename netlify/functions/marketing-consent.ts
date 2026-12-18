import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { createHmac, timingSafeEqual } from "node:crypto";
import { supabase } from "./lib/supabaseClient";
import { corsHeadersFor, handleOptions } from "./lib/cors";
import { syncMarketingOptIn, syncMarketingOptOut } from "./lib/brevo";

/**
 * Marketing email consent.
 *
 * GET  (Bearer session token)        -> current consent state (missing row = false)
 * POST (Bearer session token, { consent: boolean })
 *                                    -> update own preference, record audit event
 * POST ({ uid, sig })                -> one-click unsubscribe via HMAC-signed link
 *
 * All writes use the service-role client and also append to
 * marketing_consent_events. Every change is also synchronized to Brevo
 * (RezLens marketing list membership only) via netlify/functions/lib/brevo.ts:
 * - Opt-in adds the contact to the RezLens marketing list only when doing so
 *   overrides nothing: a global blacklist or a list-level unsubscribe already
 *   held by Brevo is respected and reported as a conflict, never cleared.
 * - Opt-out removes the contact from the RezLens marketing list only; the
 *   global blacklist and other Brevo lists are never touched. Missing Brevo
 *   contacts are fine.
 * If Brevo ultimately cannot be reached, the Supabase change still stands
 * (source of truth), the row is marked brevo_sync_status='failed' for
 * reconciliation, and the response is an explicit 502 — never a silent
 * success. Marketing consent never affects authentication, password resets,
 * or other transactional email.
 */

const CONSENT_SOURCES = ["signup", "settings", "unsubscribe_link", "admin"] as const;
type ConsentSource = (typeof CONSENT_SOURCES)[number];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function ok(event: HandlerEvent, body: Record<string, unknown>): HandlerResponse {
  return { statusCode: 200, headers: corsHeadersFor(event), body: JSON.stringify(body) };
}
function fail(event: HandlerEvent, statusCode: number, error: string): HandlerResponse {
  return { statusCode, headers: corsHeadersFor(event), body: JSON.stringify({ error }) };
}

function signUnsubscribeUid(uid: string, secret: string): string {
  return createHmac("sha256", secret).update(`unsubscribe:${uid}`).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

async function recordConsentChange(
  userId: string,
  email: string,
  consent: boolean,
  source: ConsentSource,
  ip: string | null,
  userAgent: string | null
): Promise<void> {
  const now = new Date().toISOString();
  const { error: upsertError } = await supabase.from("marketing_consent").upsert(
    {
      user_id: userId,
      email: email.trim().toLowerCase(),
      email_marketing_consent: consent,
      consent_source: source,
      consent_updated_at: now,
      updated_at: now,
    },
    { onConflict: "user_id" }
  );
  if (upsertError) throw new Error(upsertError.message);

  const { error: eventError } = await supabase.from("marketing_consent_events").insert({
    user_id: userId,
    consent,
    source,
    ip_address: ip,
    user_agent: userAgent,
  });
  if (eventError) throw new Error(eventError.message);
}

/** Persist the outcome of a Brevo sync so failures/conflicts are never silent. */
async function recordBrevoSyncStatus(
  userId: string,
  status: "synced" | "failed" | "conflict"
): Promise<void> {
  const { error } = await supabase
    .from("marketing_consent")
    .update({
      brevo_sync_status: status,
      brevo_synced_at: status === "synced" ? new Date().toISOString() : null,
    })
    .eq("user_id", userId);
  if (error) {
    console.error("[marketing-consent] failed to record brevo sync status:", error.message);
  }
}

interface BrevoSyncOutcome {
  ok: boolean;
  /** 'synced' | 'respected_existing_unsubscribe' when ok; error summary otherwise. */
  status: string;
  message?: string;
}

/**
 * Synchronize the stored consent decision to Brevo and record the outcome.
 * Never throws — callers translate the outcome into the HTTP response.
 */
async function syncConsentToBrevo(
  userId: string,
  email: string,
  consent: boolean,
  opts: { firstName?: string; lastName?: string }
): Promise<BrevoSyncOutcome> {
  const apiKey = process.env.BREVO_API_KEY;
  const listId = Number(process.env.BREVO_MARKETING_LIST_ID);

  if (!apiKey || !Number.isInteger(listId) || listId <= 0) {
    await recordBrevoSyncStatus(userId, "failed");
    return { ok: false, status: "failed", message: "Brevo is not configured on the server" };
  }

  try {
    if (consent) {
      const { status } = await syncMarketingOptIn(apiKey, listId, email, {
        firstName: opts.firstName,
        lastName: opts.lastName,
      });
      if (status === "respected_existing_unsubscribe") {
        // Local consent=true but Brevo holds a global blacklist or a
        // list-level unsubscribe. We never override it; flag for review.
        await recordBrevoSyncStatus(userId, "conflict");
        return {
          ok: true,
          status,
          message:
            "An earlier unsubscribe in our email provider was respected; marketing emails remain off there.",
        };
      }
      await recordBrevoSyncStatus(userId, "synced");
      return { ok: true, status };
    }

    const { status } = await syncMarketingOptOut(apiKey, listId, email);
    await recordBrevoSyncStatus(userId, "synced");
    return { ok: true, status };
  } catch (err: any) {
    await recordBrevoSyncStatus(userId, "failed");
    // err.message contains only method/path/HTTP status — never the API key.
    return { ok: false, status: "failed", message: err?.message || "Brevo sync failed" };
  }
}

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return handleOptions(event);

  const ip =
    event.headers["x-nf-client-connection-ip"] ||
    event.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    null;
  const userAgent = event.headers["user-agent"] || null;

  try {
    const body = JSON.parse(event.body || "{}");

    // ------------------------------------------------------------------
    // One-click unsubscribe from an HMAC-signed link (no login required).
    // Only ever sets consent to FALSE — never opts anyone in.
    // ------------------------------------------------------------------
    if (typeof body.uid === "string" || typeof body.sig === "string") {
      if (event.httpMethod !== "POST") return fail(event, 405, "Method not allowed");

      const { uid, sig } = body;
      if (typeof uid !== "string" || !UUID_RE.test(uid) || typeof sig !== "string" || sig.length !== 64) {
        return fail(event, 400, "Invalid unsubscribe link");
      }

      const secret = process.env.MARKETING_UNSUBSCRIBE_SECRET;
      if (!secret) return fail(event, 503, "Unsubscribe is not configured");

      if (!safeEqualHex(signUnsubscribeUid(uid.toLowerCase(), secret), sig.toLowerCase())) {
        return fail(event, 403, "Invalid unsubscribe link");
      }

      const { data: userRow, error: userError } = await supabase.auth.admin.getUserById(uid);
      if (userError || !userRow?.user) return fail(event, 404, "Account not found");

      await recordConsentChange(
        userRow.user.id,
        userRow.user.email || "",
        false,
        "unsubscribe_link",
        ip,
        userAgent
      );

      // Remove the contact from the RezLens marketing list in Brevo too.
      // A missing Brevo contact counts as success. A real API failure is
      // reported as 502 — the local withdrawal stands and the row is marked
      // brevo_sync_status='failed' for reconciliation.
      const sync = await syncConsentToBrevo(userRow.user.id, userRow.user.email || "", false, {});
      if (!sync.ok) {
        return {
          statusCode: 502,
          headers: corsHeadersFor(event),
          body: JSON.stringify({
            error:
              "You are unsubscribed on RezLens, but updating our email provider failed. Please retry or contact contact@rezlens.app.",
            consentSaved: true,
            consent: false,
            brevo: { ok: false, message: sync.message },
          }),
        };
      }

      return ok(event, { success: true, consent: false, brevo: { ok: true, status: sync.status } });
    }

    // ------------------------------------------------------------------
    // Everything below requires a signed-in user.
    // ------------------------------------------------------------------
    const authHeader = event.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) return fail(event, 401, "Missing authorization");

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return fail(event, 401, "Unauthorized");

    if (event.httpMethod === "GET") {
      const { data, error } = await supabase
        .from("marketing_consent")
        .select("email_marketing_consent, consent_updated_at, consent_source, brevo_sync_status")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) return fail(event, 500, "Failed to load consent");

      return ok(event, {
        consent: data?.email_marketing_consent === true,
        consentUpdatedAt: data?.consent_updated_at ?? null,
        consentSource: data?.consent_source ?? null,
        brevoSyncStatus: data?.brevo_sync_status ?? null,
      });
    }

    if (event.httpMethod === "POST") {
      // Explicit boolean only. Anything else is rejected so a consent value
      // can never be set by accident or by type coercion.
      if (typeof body.consent !== "boolean") {
        return fail(event, 400, "consent must be a boolean");
      }

      // An explicit re-opt-in only adds the contact back to the RezLens
      // list when it overrides no existing Brevo suppression (global
      // blacklist or list-level unsubscribe) — that check lives in
      // syncMarketingOptIn, which reports the conflict instead of clearing it.
      const names = (user.user_metadata ?? {}) as Record<string, unknown>;
      const firstName = typeof names.first_name === "string" ? names.first_name : undefined;
      const lastName = typeof names.last_name === "string" ? names.last_name : undefined;

      await recordConsentChange(user.id, user.email || "", body.consent, "settings", ip, userAgent);

      const sync = await syncConsentToBrevo(user.id, user.email || "", body.consent, {
        firstName,
        lastName,
      });

      if (!sync.ok) {
        // Consent IS saved (Supabase is the source of truth) but Brevo is now
        // out of sync — say so explicitly instead of pretending it worked.
        return {
          statusCode: 502,
          headers: corsHeadersFor(event),
          body: JSON.stringify({
            error:
              "Your preference was saved, but syncing with our email provider failed. It will show as pending until retried.",
            consentSaved: true,
            consent: body.consent,
            brevo: { ok: false, message: sync.message },
          }),
        };
      }

      return ok(event, {
        success: true,
        consent: body.consent,
        brevo: { ok: true, status: sync.status, message: sync.message },
      });
    }

    return fail(event, 405, "Method not allowed");
  } catch (err: any) {
    return fail(event, 500, err.message || "Internal error");
  }
};

export { handler };
