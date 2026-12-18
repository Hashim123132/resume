import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";

import { corsHeadersFor, handleOptions } from "./lib/cors";

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") {
    return handleOptions(event);
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  }

  try {
    const { html, css } = JSON.parse(event.body || "{}");

    if (!html) {
      return {
        statusCode: 400,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Missing HTML content" }),
      };
    }

    return {
      statusCode: 200,
      headers: {
        ...corsHeadersFor(event),
        "Content-Type": "application/pdf",
        "Content-Disposition": "attachment; filename=resume.pdf",
      },
      body: html,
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
