// Netlify Edge Functions run on Deno, whose npm module loader cannot resolve
// the @supabase/supabase-js 2.110.x graph (the transitive @supabase/phoenix
// package breaks it — "There was an error when loading the npm module").
// esm.sh serves a precompiled Deno graph with every URL version-pinned, which
// is the workaround documented on the Netlify support forum. Netlify's bundler
// inlines this graph at deploy time; runtime never contacts esm.sh.
// Keep this version in sync with the root package-lock (@supabase/supabase-js).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.110.8?target=deno";
import { syncMarketingOptIn } from "../functions/lib/brevo.ts";

const MAX_SIGNUPS_PER_IP = 3;
const SIGNUP_WINDOW_HOURS = 24;

const PUBLIC_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImptbGljb2xpY2VqdG9yZ3dranVoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU1MzQ1NzAsImV4cCI6MjA3MTExMDU3MH0.E9F1MXwkSZ-ZTMfvYqGy7BA-1FoxVCK3eTX0hqMWRC0";

interface SignupRequest {
  email: string;
  password: string;
  /** Optional marketing opt-in. Only an explicit boolean `true` records consent. */
  marketingConsent?: unknown;
  options?: {
    data?: Record<string, unknown>;
    emailRedirectTo?: string;
    captchaToken?: string;
  };
}

export default async (request: Request) => {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "content-type": "application/json" },
    });
  }

  const ip =
    request.headers.get("x-nf-client-connection-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";

  const userAgent = request.headers.get("user-agent") || "";

  let body: SignupRequest;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid request body" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  if (!body.email || !body.password) {
    return new Response(JSON.stringify({ error: "Email and password are required" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  const captchaToken = body.options?.captchaToken;
  if (typeof captchaToken !== "string" || captchaToken.trim().length === 0 || captchaToken.length > 8192) {
    return new Response(
      JSON.stringify({ error: "CAPTCHA verification required. Please complete the CAPTCHA challenge." }),
      {
        status: 400,
        headers: { "content-type": "application/json" },
      }
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !supabaseServiceKey) {
    return new Response(JSON.stringify({ error: "Server configuration error" }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const authClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY") || PUBLIC_ANON_KEY);

  const since = new Date(
    Date.now() - SIGNUP_WINDOW_HOURS * 60 * 60 * 1000
  ).toISOString();

  const { count, error: countError } = await supabase
    .from("signup_attempts")
    .select("id", { count: "exact", head: true })
    .eq("ip_address", ip)
    .eq("successful", true)
    .gte("created_at", since);

  if (countError) {
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }

  if (count && count >= MAX_SIGNUPS_PER_IP) {
    return new Response(
      JSON.stringify({
        error:
          "Too many accounts have been created from this network. Please try again in 24 hours.",
      }),
      {
        status: 429,
        headers: { "content-type": "application/json" },
      }
    );
  }

  const { data, error: signUpError } = await authClient.auth.signUp({
    email: body.email,
    password: body.password,
    options: body.options,
  });

  if (signUpError) {
    await supabase.from("signup_attempts").insert({
      ip_address: ip,
      user_agent: userAgent,
      email: body.email,
      successful: false,
    });

    return new Response(JSON.stringify({ error: signUpError.message }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  await supabase.from("signup_attempts").insert({
    ip_address: ip,
    user_agent: userAgent,
    email: body.email,
    successful: true,
  });

  // Marketing consent: opt-in only. Anything other than an explicit `true`
  // (including a missing value) stores consent=false. Agreement to the Terms
  // of Service / Privacy Policy is a separate checkbox and never counts.
  const marketingConsent = body.marketingConsent === true;
  const newUserId = data?.user?.id;

  if (newUserId) {
    // Duplicate signup events must never overwrite a previously stored
    // consent decision (in particular an opt-out). Consent is only written
    // when no row exists yet.
    const { data: existingConsent } = await supabase
      .from("marketing_consent")
      .select("user_id")
      .eq("user_id", newUserId)
      .maybeSingle();

    if (existingConsent) {
      console.log("[signup-guard] consent row already exists; leaving stored decision unchanged");
    } else {
      const now = new Date().toISOString();
      const normalizedEmail = body.email.trim().toLowerCase();
      const { error: consentError } = await supabase.from("marketing_consent").insert({
        user_id: newUserId,
        email: normalizedEmail,
        email_marketing_consent: marketingConsent,
        consent_source: "signup",
        consent_updated_at: now,
        updated_at: now,
      });

      if (consentError) {
        // Never fail the signup over consent bookkeeping. A failed write
        // leaves the user unsubscribed (consent defaults to false), which is
        // the safe direction. Surface the error in logs for investigation.
        console.error("[signup-guard] failed to record marketing consent:", consentError.message);
      } else {
        const { error: eventError } = await supabase.from("marketing_consent_events").insert({
          user_id: newUserId,
          consent: marketingConsent,
          source: "signup",
          ip_address: ip,
          user_agent: userAgent,
        });
        if (eventError) {
          console.error("[signup-guard] failed to record consent event:", eventError.message);
        }

        // Brevo sync — ONLY for an explicit opt-in, and only when it
        // overrides nothing: a pre-existing global blacklist or list-level
        // unsubscribe is respected (never auto-resubscribed on signup) and
        // the row is flagged 'conflict' for review. Signup never fails over
        // Brevo errors; the failed sync is recorded for reconciliation.
        if (marketingConsent) {
          const brevoApiKey = Deno.env.get("BREVO_API_KEY");
          const brevoListId = Number(Deno.env.get("BREVO_MARKETING_LIST_ID"));
          let syncStatus: "synced" | "failed" | "conflict" = "failed";

          if (brevoApiKey && Number.isInteger(brevoListId) && brevoListId > 0) {
            const meta = (body.options?.data ?? {}) as Record<string, unknown>;
            try {
              const result = await syncMarketingOptIn(brevoApiKey, brevoListId, normalizedEmail, {
                firstName: typeof meta.first_name === "string" ? meta.first_name : undefined,
                lastName: typeof meta.last_name === "string" ? meta.last_name : undefined,
              });
              syncStatus =
                result.status === "respected_existing_unsubscribe" ? "conflict" : "synced";
              if (syncStatus === "conflict") {
                console.log(
                  "[signup-guard] respected an existing Brevo unsubscribe for this email; not resubscribing"
                );
              }
            } catch (brevoErr: any) {
              // Log status/message only — never headers or the API key.
              console.error("[signup-guard] Brevo sync failed:", brevoErr?.message || "unknown");
            }
          } else {
            console.error("[signup-guard] Brevo is not configured; consent recorded, sync pending");
          }

          const { error: syncStatusError } = await supabase
            .from("marketing_consent")
            .update({
              brevo_sync_status: syncStatus,
              brevo_synced_at: syncStatus === "synced" ? new Date().toISOString() : null,
            })
            .eq("user_id", newUserId);
          if (syncStatusError) {
            console.error(
              "[signup-guard] failed to record brevo sync status:",
              syncStatusError.message
            );
          }
        }
      }
    }
  }

  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
};
