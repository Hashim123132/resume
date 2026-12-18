import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { supabase } from "./lib/supabaseClient";
import { corsHeadersFor, handleOptions } from "./lib/cors";
import {
  LS_API_BASE,
  isCheckoutEnabled,
  isInterval,
  isPlan,
  variantFor,
} from "./lib/lemonsqueezy";

// Kept under Netlify's default function duration so we can return a graceful
// error instead of being hard-killed mid-request.
const FETCH_TIMEOUT_MS = 8000;

/**
 * POST /api/lemonsqueezy-create-checkout
 *
 * Creates a Lemon Squeezy checkout for Pro / Premium.
 *
 * Security notes:
 * - Identity comes exclusively from the Supabase JWT (Authorization header) and
 *   is verified server-side; any client-supplied user id is ignored.
 * - The Lemon Squeezy API key never leaves this function.
 * - Returns 503 unless LEMONSQUEEZY_CHECKOUT_ENABLED=true, so the endpoint is
 *   inert by default and cannot be used to launch paid checkout.
 * - The pricing page does not call this endpoint (its buttons are disabled and
 *   labelled "Coming Soon").
 */
const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return handleOptions(event);
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  }

  try {
    // 1. Verified identity — never trust a client-supplied user id.
    const authHeader = event.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return { statusCode: 401, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Unauthorized" }) };
    }

    const token = authHeader.slice("Bearer ".length).trim();
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData.user) {
      return { statusCode: 401, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Unauthorized" }) };
    }

    const userId = userData.user.id;
    const email = userData.user.email;
    if (!userId || !email) {
      return { statusCode: 401, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Unauthorized" }) };
    }

    // 2. Kill switch — checkout stays off until explicitly enabled.
    if (!isCheckoutEnabled()) {
      return {
        statusCode: 503,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Paid plans are coming soon." }),
      };
    }

    // 3. Input validation.
    let body: any = {};
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return { statusCode: 400, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Invalid JSON body" }) };
    }

    const plan = body.plan;
    const interval = body.interval ?? "month";
    if (!isPlan(plan)) {
      return { statusCode: 400, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Invalid plan" }) };
    }
    if (!isInterval(interval)) {
      return {
        statusCode: 400,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Invalid billing interval" }),
      };
    }

    // 4. Configuration (server-side only).
    const apiKey = process.env.LEMONSQUEEZY_API_KEY;
    const storeId = process.env.LEMONSQUEEZY_STORE_ID;
    if (!apiKey || !storeId) {
      console.error("[ls:checkout] missing LEMONSQUEEZY_API_KEY or LEMONSQUEEZY_STORE_ID");
      return {
        statusCode: 500,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Lemon Squeezy is not configured" }),
      };
    }

    const variantId = variantFor(plan, interval);
    const frontendUrl = process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_APP_URL || "https://rezlens.app";

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    let res: Response;
    try {
      res = await fetch(`${LS_API_BASE}/checkouts`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/vnd.api+json",
          Accept: "application/vnd.api+json",
        },
        body: JSON.stringify({
          data: {
            type: "checkouts",
            attributes: {
              checkout_data: {
                email,
                // Server-derived identity, replayed into every webhook as
                // meta.custom so the subscription is tied to this user.
                custom: { user_id: userId, plan, interval },
              },
              product_options: {
                redirect_url: `${frontendUrl}/pricing?checkout=success`,
              },
            },
            relationships: {
              store: { data: { type: "stores", id: storeId } },
              variant: { data: { type: "variants", id: variantId } },
            },
          },
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    const payload: any = await res.json().catch(() => null);
    const checkoutUrl = payload?.data?.attributes?.url;

    if (!res.ok || !checkoutUrl) {
      const detail = payload?.errors?.[0]?.detail || `status ${res.status}`;
      // Log the upstream reason, return a generic message to the client.
      console.error("[ls:checkout] create failed:", detail);
      return {
        statusCode: 502,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Unable to start checkout" }),
      };
    }

    console.log("[ls:checkout] created checkout", JSON.stringify({ plan, interval, variantId }));

    return {
      statusCode: 200,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ checkoutUrl, plan, interval, variantId }),
    };
  } catch (err: any) {
    const message = err?.name === "AbortError" ? "Checkout request timed out" : "Failed to create checkout";
    console.error("[ls:checkout] error:", message);
    return { statusCode: 500, headers: corsHeadersFor(event), body: JSON.stringify({ error: message }) };
  }
};

export { handler };
