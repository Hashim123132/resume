import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { createClient } from "@supabase/supabase-js";
import { corsHeadersFor, handleOptions } from "./lib/cors";

const SAFEPAY_API = "https://api.getsafepay.com";
const SAFEPAY_CHECKOUT = "https://getsafepay.com/checkout/pay";

const PLANS: Record<string, { amount: number; label: string }> = {
  pro: { amount: 99900, label: "Pro Monthly" },
  premium: { amount: 149900, label: "Premium Monthly" },
};

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return handleOptions(event);
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Method not allowed" }) };
  }

  try {
    const apiKey = process.env.SAFEPAY_API_KEY;
    if (!apiKey) {
      return {
        statusCode: 500,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Safepay API key not configured" }),
      };
    }

    const body = JSON.parse(event.body || "{}");
    const { plan, userId, email } = body;

    if (!plan || !PLANS[plan]) {
      return { statusCode: 400, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Invalid plan" }) };
    }

    if (!userId || !email) {
      return { statusCode: 400, headers: corsHeadersFor(event), body: JSON.stringify({ error: "userId and email are required" }) };
    }

    const initRes = await fetch(`${SAFEPAY_API}/order/v1/init`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client: apiKey,
        amount: PLANS[plan].amount,
        currency: "PKR",
      }),
    });

    const initData = await initRes.json();

    if (!initRes.ok || !initData?.data?.token) {
      throw new Error(initData?.status?.errors?.[0] || initData?.message || "Failed to initiate order");
    }

    const trackerToken = initData.data.token;
    const orderRef = initData.data.reference || "";

    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && serviceKey) {
      const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
      await supabase.from("orders").insert({
        reference: orderRef,
        user_id: userId,
        plan,
        status: "pending",
      });
    }

    const frontendUrl = process.env.FRONTEND_URL || "https://rezlens.app";
    const redirectUrl = `${frontendUrl}/payment-status?ref=${orderRef}`;
    const cancelUrl = `${frontendUrl}/pricing`;

    const checkoutUrl = `${SAFEPAY_CHECKOUT}?env=production&beacon=${trackerToken}&source=rezlens&order_id=${orderRef}&redirect_url=${encodeURIComponent(redirectUrl)}&cancel_url=${encodeURIComponent(cancelUrl)}`;

    return {
      statusCode: 200,
      headers: corsHeadersFor(event),
      body: JSON.stringify({
        checkoutUrl,
        orderToken: trackerToken,
        reference: orderRef,
      }),
    };
  } catch (err: any) {
    return {
      statusCode: 500,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: err.message || "Failed to create checkout" }),
    };
  }
};

export { handler };
