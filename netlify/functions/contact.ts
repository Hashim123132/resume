import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { Resend } from "resend";
import { corsHeadersFor, handleOptions } from "./lib/cors";

const RATE_LIMIT_MS = 60_000; // 1 minute cooldown per IP
const rateLimitMap = new Map<string, number>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const last = rateLimitMap.get(ip);
  if (last && now - last < RATE_LIMIT_MS) return true;
  rateLimitMap.set(ip, now);
  // Evict stale entries periodically
  if (rateLimitMap.size > 500) {
    for (const [key, ts] of rateLimitMap) {
      if (now - ts > RATE_LIMIT_MS * 2) rateLimitMap.delete(key);
    }
  }
  return false;
}

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return handleOptions(event);
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  }

  // Rate limit by IP
  const clientIp = event.headers["x-forwarded-for"] || event.headers["client-ip"] || "unknown";
  if (isRateLimited(clientIp)) {
    return {
      statusCode: 429,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: "Too many requests. Please try again in a minute." }),
    };
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const { name, email, message } = body;

    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return {
        statusCode: 400,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Message is required" }),
      };
    }

    const resend = new Resend(process.env.RESEND_API_KEY);

    const { error: sendError } = await resend.emails.send({
      from: "RezLens Contact <contact@rezlens.app>",
      to: ["contact@rezlens.app"],
      subject: `New Contact Form Message${name ? ` from ${name}` : ""}`,
      text: `Name: ${name || "Not provided"}\nEmail: ${email || "Not provided"}\n\nMessage:\n${message}`,
      replyTo: email || undefined,
    });

    if (sendError) throw sendError;

    return {
      statusCode: 200,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ success: true, message: "Message sent successfully!" }),
    };
  } catch (err: any) {
    return {
      statusCode: 500,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: err.message || "Failed to send message" }),
    };
  }
};

export { handler };
