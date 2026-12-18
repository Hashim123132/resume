import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { supabase } from "./lib/supabaseClient";
import { corsHeadersFor, handleOptions } from "./lib/cors";
import { detectProvider } from "./lib/detectProvider";
import { encryptApiKey } from "./lib/apiKeyCrypto";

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
    const authHeader = event.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return {
        statusCode: 401,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Unauthorized" }),
      };
    }

    const token = authHeader.split(" ")[1];
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData.user) {
      return {
        statusCode: 401,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Unauthorized" }),
      };
    }

    const body = JSON.parse(event.body || "{}");
    const { apiKey } = body;

    if (!apiKey || typeof apiKey !== "string" || !apiKey.trim()) {
      return {
        statusCode: 400,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "API key is required" }),
      };
    }

    let provider: string;
    try {
      provider = detectProvider(apiKey.trim());
    } catch (e: any) {
      return {
        statusCode: 400,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: e.message }),
      };
    }

    const encryptedKey = encryptApiKey(apiKey.trim());

    const { error: upsertError } = await supabase.from("api_keys").upsert(
      {
        user_id: userData.user.id,
        encrypted_key: encryptedKey,
        provider,
        is_active: true,
      },
      { onConflict: "user_id" }
    );

    if (upsertError) throw upsertError;

    return {
      statusCode: 200,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ success: true, provider }),
    };
  } catch (err: any) {
    return {
      statusCode: 500,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: err.message || "Failed to save API key" }),
    };
  }
};

export { handler };
