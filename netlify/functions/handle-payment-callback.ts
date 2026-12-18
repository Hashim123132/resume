import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { createHmac } from "crypto";

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";

  try {
    const params = new URLSearchParams(event.body || "");
    const tracker = params.get("tracker") || "";
    const sig = params.get("sig") || "";
    const ref = params.get("ref") || "";
    const orderId = params.get("orderId") || "";

    const webhookSecret = process.env.SAFEPAY_SANDBOX_WEBHOOK_SECRET;

    let verified = false;
    if (webhookSecret && tracker && sig) {
      const expectedSig = createHmac("sha256", webhookSecret).update(tracker).digest("hex");
      verified = expectedSig === sig;
    }

    const statusParam = verified ? "successful" : tracker ? "unverified" : "cancelled";

    return {
      statusCode: 302,
      headers: {
        Location: `${frontendUrl}/payment-status?status=${statusParam}&tracker=${tracker}&ref=${ref}&order_id=${orderId}`,
      },
    };
  } catch {
    return {
      statusCode: 302,
      headers: {
        Location: `${frontendUrl}/payment-status?status=error`,
      },
    };
  }
};

export { handler };
