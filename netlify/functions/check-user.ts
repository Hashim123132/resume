import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { createClient } from "@supabase/supabase-js";
import { corsHeadersFor, handleOptions } from "./lib/cors";

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return handleOptions(event);
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Method not allowed" }) };
  }

  try {
    const { email } = JSON.parse(event.body || "{}");
    if (!email) {
      return { statusCode: 400, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Email required" }) };
    }

    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return { statusCode: 500, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Server config error" }) };
    }

    const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    const { data } = await supabase.auth.admin.listUsers();

    const matchingUser = data?.users?.find(u => u.email?.toLowerCase() === email.toLowerCase());

    if (!matchingUser) {
      return { statusCode: 200, headers: corsHeadersFor(event), body: JSON.stringify({ exists: false }) };
    }

    const identities = matchingUser.identities || [];
    const providers = identities.map(i => i.provider);
    const hasPassword = providers.includes("email");

    return {
      statusCode: 200,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ exists: true, hasPassword, providers }),
    };
  } catch (err: any) {
    return {
      statusCode: 500,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: err.message || "Internal error" }),
    };
  }
};

export { handler };
