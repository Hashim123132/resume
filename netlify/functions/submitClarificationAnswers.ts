import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { supabase } from "./lib/supabaseClient";
import { corsHeadersFor, handleOptions } from "./lib/cors";
import {
  ClarificationInputError,
  parseClarificationSubmissionBody,
} from "./lib/clarification-validate";

// Stateless validation/normalization endpoint for clarification answers and
// free-form additional information. It does not call an AI provider or consume
// quota, and it imposes no database schema changes.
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

    const clarification = parseClarificationSubmissionBody(event.body);

    return {
      statusCode: 200,
      headers: corsHeadersFor(event),
      body: JSON.stringify({
        success: true,
        clarification,
      }),
    };
  } catch (err: any) {
    if (err instanceof ClarificationInputError) {
      return {
        statusCode: err.statusCode || 400,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: err.message, code: err.code }),
      };
    }

    console.error("submitClarificationAnswers error:", err);
    return {
      statusCode: 500,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: "Failed to process clarification answers" }),
    };
  }
};

export { handler };
