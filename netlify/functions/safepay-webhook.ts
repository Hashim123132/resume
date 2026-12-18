import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { createHmac } from "crypto";
import { createClient } from "@supabase/supabase-js";

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  try {
    const sig = event.headers["x-safepay-signature"] || event.headers["sig"] || "";
    const rawBody = event.body || "{}";

    const webhookSecret = process.env.SAFEPAY_WEBHOOK_SECRET;
    if (webhookSecret && sig) {
      const expectedSig = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
      if (expectedSig !== sig) {
        console.error("Webhook signature mismatch");
        return { statusCode: 200, body: JSON.stringify({ received: true }) };
      }
    }

    const payload = JSON.parse(rawBody);
    const eventType = payload.event;
    const data = payload.data || {};

    console.log("Safepay webhook received:", eventType);

    if (eventType === "checkout.success" && data.reference) {
      const reference = data.reference;

      const supabaseUrl = process.env.SUPABASE_URL;
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!supabaseUrl || !serviceKey) {
        console.error("Missing Supabase credentials");
        return { statusCode: 200, body: JSON.stringify({ received: true }) };
      }

      const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

      const { data: order, error: orderError } = await supabase
        .from("orders")
        .select("id, user_id, plan, status")
        .eq("reference", reference)
        .single();

      if (orderError || !order) {
        console.error("Order not found for reference:", reference, orderError);
        return { statusCode: 200, body: JSON.stringify({ received: true }) };
      }

      if (order.status === "completed") {
        console.log("Order already completed:", reference);
        return { statusCode: 200, body: JSON.stringify({ received: true }) };
      }

      const { error: updateError } = await supabase
        .from("orders")
        .update({ status: "completed", updated_at: new Date().toISOString() })
        .eq("id", order.id);

      if (updateError) {
        console.error("Failed to update order:", updateError);
        return { statusCode: 200, body: JSON.stringify({ received: true }) };
      }

      const tier = order.plan === "premium" ? "premium" : "pro";
      const { error: rateError } = await supabase
        .from("rate_limits")
        .upsert({
          user_id: order.user_id,
          day_count: 0,
          tier,
        }, { onConflict: "user_id" });

      if (rateError) {
        console.error("Failed to update rate_limits:", rateError);
      }

      console.log(`Payment completed for user ${order.user_id}, plan: ${tier}`);
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ received: true }),
    };
  } catch (err: any) {
    console.error("Webhook error:", err);
    return {
      statusCode: 200,
      body: JSON.stringify({ received: true }),
    };
  }
};

export { handler };
