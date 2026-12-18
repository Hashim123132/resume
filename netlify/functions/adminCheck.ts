import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { handleOptions } from "./lib/cors";
import { adminJson, isAdminEmail } from "./lib/adminAuth";
import { supabase } from "./lib/supabaseClient";

// Answers one question about the caller: is this email on the ADMIN_EMAILS
// allowlist? It exists so the profile menu can decide whether to show the
// Admin Dashboard entry without ever shipping the allowlist to the browser.
//
// This is presentation only. Every admin page and API re-verifies the token
// and the allowlist independently, so a forged or cached "admin: true" buys
// nothing — the subsequent admin request simply gets 403.
const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return handleOptions(event);
  if (event.httpMethod !== "GET") {
    return adminJson(405, event, { error: "Method not allowed" });
  }

  const authHeader = event.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return adminJson(401, event, { error: "Unauthorized" });
  }

  try {
    const { data, error } = await supabase.auth.getUser(authHeader.slice(7));
    if (error || !data.user) {
      return adminJson(401, event, { error: "Unauthorized" });
    }
    return adminJson(200, event, { admin: isAdminEmail(data.user.email) });
  } catch (err: any) {
    // Fail closed: an unexpected error must not reveal the link to anyone.
    return adminJson(500, event, { error: err.message || "Failed to check administrator status" });
  }
};

export { handler };
