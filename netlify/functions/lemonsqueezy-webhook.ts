import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { supabase } from "./lib/supabaseClient";
import {
  isUuid,
  pickHigherTier,
  planForVariant,
  subscriptionGrantsAccess,
  verifySignature,
  type Tier,
} from "./lib/lemonsqueezy";

/**
 * POST /api/lemonsqueezy-webhook
 *
 * Lemon Squeezy webhook receiver.
 *
 * - Every delivery is HMAC-SHA256 verified against LEMONSQUEEZY_WEBHOOK_SECRET
 *   (constant-time comparison). Unsigned/invalid bodies get 401.
 * - Deliveries are made idempotent through the lemonsqueezy_webhook_events
 *   ledger (primary key on event_id) plus upsert-on-subscription-id writes, so
 *   repeated deliveries never duplicate or corrupt records.
 * - The user is resolved from meta.custom.user_id, which the create-checkout
 *   function wrote from the verified Supabase session. A verified email match
 *   is used only as a fallback. No client-supplied id is ever trusted here.
 * - Only rate_limits.tier is updated on the user's existing row; no other user
 *   data is written or removed.
 */

const HANDLED_EVENTS = new Set([
  "subscription_created",
  "subscription_updated",
  "subscription_resumed",
  "subscription_cancelled",
  "subscription_expired",
  "subscription_paused",
  "subscription_unpaused",
  "subscription_payment_success",
  "subscription_payment_failed",
  "subscription_payment_recovered",
  "subscription_trial_will_end",
]);

function json(statusCode: number, body: Record<string, unknown>): HandlerResponse {
  return { statusCode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

function buildEventId(payload: any, eventName: string): string {
  const webhookId = payload?.meta?.webhook_id;
  if (typeof webhookId === "string" && webhookId.trim()) return webhookId.trim();

  const data = payload?.data || {};
  const updatedAt = data?.attributes?.updated_at || "";
  return `${eventName}:${data.type || ""}:${data.id || ""}:${updatedAt}`;
}

async function markEvent(eventId: string, status: "processed" | "skipped") {
  const { error } = await supabase
    .from("lemonsqueezy_webhook_events")
    .update({ status, processed_at: new Date().toISOString() })
    .eq("event_id", eventId);
  if (error) console.error("[ls:webhook] failed to mark event:", error.message);
}

/**
 * Resolve the RezLens user for this subscription using server-side data only:
 * the verified custom.user_id written at checkout time, with a service-role
 * email lookup (migration `lemonsqueezy_user_id_by_email`) as fallback.
 */
async function resolveUserId(rawUserId: unknown, email: unknown): Promise<string | null> {
  if (isUuid(rawUserId)) return rawUserId;

  if (typeof email === "string" && email.includes("@")) {
    try {
      const { data, error } = await supabase.rpc("lemonsqueezy_user_id_by_email", {
        p_email: email,
      });
      if (!error && isUuid(data)) return data as string;
    } catch {
      console.warn("[ls:webhook] email lookup unavailable");
    }
  }

  return null;
}

/**
 * Recompute and persist the user's tier from verified subscription rows.
 * Only the `tier` column of the existing rate_limits row is touched.
 */
async function syncTier(userId: string): Promise<void> {
  const { data, error } = await supabase
    .from("lemonsqueezy_subscriptions")
    .select("plan, status, ends_at")
    .eq("user_id", userId);

  if (error) throw new Error(`tier lookup failed: ${error.message}`);

  let tier: Tier = "free";
  for (const row of (data || []) as Array<{
    plan: string | null;
    status: string | null;
    ends_at: string | null;
  }>) {
    const grants =
      (row.plan === "pro" || row.plan === "premium") &&
      subscriptionGrantsAccess(row.status, row.ends_at);
    if (grants) tier = pickHigherTier(tier, row.plan as Tier);
  }

  const { data: updated, error: updateError } = await supabase
    .from("rate_limits")
    .update({ tier })
    .eq("user_id", userId)
    .select("user_id");

  if (updateError) throw new Error(`tier update failed: ${updateError.message}`);

  if (!updated || updated.length === 0) {
    const now = new Date();
    const dayReset = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
    const { error: insertError } = await supabase.from("rate_limits").insert({
      user_id: userId,
      day_count: 0,
      day_reset: dayReset.toISOString(),
      hour_count: 0,
      minute_count: 0,
      tier,
    });
    if (insertError && insertError.code !== "23505") {
      throw new Error(`tier insert failed: ${insertError.message}`);
    }
  }

  console.log("[ls:webhook] tier synced", JSON.stringify({ tier }));
}

async function processEvent(payload: any, eventName: string): Promise<{ outcome: string }> {
  const data = payload?.data || {};
  const attrs = data?.attributes || {};
  const custom = payload?.meta?.custom || {};
  const type = String(data.type || "");

  const isSubscriptionPayload =
    type === "subscriptions" || (!type && !!attrs.variant_id && !!attrs.status);

  if (isSubscriptionPayload) {
    const subscriptionId = String(data.id || "");
    if (!subscriptionId) throw new Error("missing subscription id");

    const variantId = attrs.variant_id ? String(attrs.variant_id) : "";
    const { plan, interval } = planForVariant(variantId);
    if (!plan) console.warn("[ls:webhook] unknown variant, no access granted:", variantId);

    const userId = await resolveUserId(custom.user_id, attrs.user_email);
    if (!userId) console.warn("[ls:webhook] could not match subscription to a user:", subscriptionId);

    const status = String(attrs.status || "");
    const now = new Date().toISOString();

    const { error } = await supabase.from("lemonsqueezy_subscriptions").upsert(
      {
        user_id: userId,
        ls_customer_id: attrs.customer_id ? String(attrs.customer_id) : null,
        ls_subscription_id: subscriptionId,
        ls_order_id: attrs.order_id ? String(attrs.order_id) : null,
        store_id: attrs.store_id ? String(attrs.store_id) : null,
        variant_id: variantId || null,
        plan,
        billing_interval: interval,
        status,
        product_name: attrs.product_name || null,
        variant_name: attrs.variant_name || null,
        renews_at: attrs.renews_at || null,
        ends_at: attrs.ends_at || null,
        trial_ends_at: attrs.trial_ends_at || null,
        cancelled_at: attrs.cancelled ? attrs.updated_at || now : null,
        updated_at: now,
      },
      { onConflict: "ls_subscription_id" }
    );

    if (error) throw new Error(`subscription upsert failed: ${error.message}`);

    if (userId) await syncTier(userId);

    return { outcome: `subscription:${status || "unknown"}` };
  }

  // Payment-level events can reference a subscription instead of carrying it.
  const referencedId = String(attrs.subscription_id || custom.subscription_id || "");
  if (referencedId) {
    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (attrs.status) update.status = String(attrs.status);
    if (attrs.ends_at !== undefined) update.ends_at = attrs.ends_at;
    if (attrs.renews_at !== undefined) update.renews_at = attrs.renews_at;

    const { data: rows, error } = await supabase
      .from("lemonsqueezy_subscriptions")
      .update(update)
      .eq("ls_subscription_id", referencedId)
      .select("user_id");

    if (error) throw new Error(`subscription update failed: ${error.message}`);

    if (rows && rows.length > 0) {
      const userId = rows[0].user_id;
      if (userId) await syncTier(userId);
      return { outcome: `referenced:${eventName}` };
    }

    console.warn("[ls:webhook] referenced subscription not found:", referencedId);
    return { outcome: "skipped:unknown-subscription" };
  }

  console.warn("[ls:webhook] payload carried no subscription data:", eventName);
  return { outcome: "skipped:unrecognized-payload" };
}

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return json(204, {});
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });

  const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[ls:webhook] LEMONSQUEEZY_WEBHOOK_SECRET is not configured");
    return json(500, { error: "Webhook not configured" });
  }

  const rawBody =
    event.isBase64Encoded && event.body
      ? Buffer.from(event.body, "base64").toString("utf8")
      : event.body || "";

  const signature = event.headers["x-signature"] || event.headers["X-Signature"] || undefined;
  if (!verifySignature(rawBody, signature, secret)) {
    console.warn("[ls:webhook] rejected delivery: invalid signature");
    return json(401, { error: "Invalid signature" });
  }

  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json(400, { error: "Invalid payload" });
  }

  const eventName = String(
    payload?.meta?.event_name || event.headers["x-event-name"] || "unknown_event"
  );
  const subscriptionId =
    payload?.data?.type === "subscriptions" ? String(payload.data.id || "") : "";
  const eventId = buildEventId(payload, eventName);

  // Idempotency claim: the primary key on event_id makes replays a no-op.
  const { error: claimError } = await supabase.from("lemonsqueezy_webhook_events").insert({
    event_id: eventId,
    event_name: eventName,
    subscription_id: subscriptionId || null,
  });

  if (claimError) {
    if (claimError.code === "23505") {
      console.log("[ls:webhook] duplicate delivery ignored:", eventName);
      return json(200, { received: true, duplicate: true });
    }
    console.error("[ls:webhook] failed to record event:", claimError.message);
    return json(500, { error: "Failed to record event" });
  }

  if (!HANDLED_EVENTS.has(eventName)) {
    await markEvent(eventId, "skipped");
    console.log("[ls:webhook] ignored event:", eventName);
    return json(200, { received: true, ignored: true });
  }

  try {
    const { outcome } = await processEvent(payload, eventName);
    await markEvent(eventId, "processed");
    console.log("[ls:webhook] processed:", JSON.stringify({ eventName, outcome }));
    return json(200, { received: true });
  } catch (err: any) {
    // Release the claim so Lemon Squeezy's retry can be processed.
    await supabase.from("lemonsqueezy_webhook_events").delete().eq("event_id", eventId);
    console.error("[ls:webhook] processing failed:", eventName, err?.message || "unknown error");
    return json(500, { error: "Processing failed" });
  }
};

export { handler };
