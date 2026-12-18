import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { createClient } from "@supabase/supabase-js";
import { corsHeadersFor, handleOptions } from "./lib/cors";

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return handleOptions(event);

  try {
    const authHeader = event.headers.authorization || "";
    const token = authHeader.replace("Bearer ", "");
    if (!token) {
      return { statusCode: 401, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Not authenticated" }) };
    }

    const supabaseUrl = process.env.SUPABASE_URL!;
    const supabaseKey = process.env.SUPABASE_ANON_KEY!;
    const authClient = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
    });

    const { data: { user }, error: authError } = await authClient.auth.getUser(token);
    if (authError || !user) {
      return { statusCode: 401, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Invalid session" }) };
    }

    const reference = event.queryStringParameters?.reference;
    if (!reference) {
      return { statusCode: 400, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Missing reference" }) };
    }

    const serviceClient = createClient(supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    });

    const { data: order, error: orderError } = await serviceClient
      .from("orders")
      .select("status, plan, reference")
      .eq("reference", reference)
      .eq("user_id", user.id)
      .single();

    if (orderError || !order) {
      return {
        statusCode: 200,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ status: null }),
      };
    }

    return {
      statusCode: 200,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ status: order.status, plan: order.plan, reference: order.reference }),
    };
  } catch (err: any) {
    return {
      statusCode: 500,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: err.message }),
    };
  }
};

export { handler };
