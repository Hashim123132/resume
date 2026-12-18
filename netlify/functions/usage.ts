import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { supabase } from "./lib/supabaseClient";
import { corsHeadersFor, handleOptions } from "./lib/cors";
import { resolveTier } from "./lib/access";
import type { Tier } from "./lib/lemonsqueezy";



interface UserUsage {
  tier: Tier;
  hasApiKey: boolean;
  credits: {
    used: number;
    total: number;
    remaining: number;
    percentRemaining: number;
  };
  periodStart: string;
  raw: {
    day_count: number;
    day_reset: string;
  };
}

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") {
    return handleOptions(event);
  }

  if (event.httpMethod !== "GET") {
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

    const user_id = userData.user.id;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // Get or create rate limits record
    let { data: rateLimit, error } = await supabase
      .from("rate_limits")
      .select("*")
      .eq("user_id", user_id)
      .single();

    if (error && error.code !== "PGRST116") {
      throw error;
    }

    // Check if user has a custom API key
    const { data: customKey } = await supabase
      .from("api_keys")
      .select("provider")
      .eq("user_id", user_id)
      .eq("is_active", true)
      .maybeSingle();

    const hasApiKey = !!customKey;

    // Verified Lemon Squeezy status wins; otherwise keep the existing
    // server-maintained tier (Safepay orders / free).
    const legacyTier = (rateLimit?.tier as Tier) || "free";
    const tier = await resolveTier(supabase, user_id, legacyTier);
    const dailyLimit = tier === "premium" ? 100 : tier === "pro" ? 30 : 3;

    if (!rateLimit) {
      // Create new rate limit record
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const { data: newRateLimit, error: insertError } = await supabase
        .from("rate_limits")
        .insert({
          user_id: user_id,
          day_count: 0,
          day_reset: tomorrow.toISOString(),
          hour_count: 0,
          minute_count: 0,
        })
        .select()
        .single();

      if (insertError) throw insertError;
      rateLimit = newRateLimit;
    } else {
      // Check if day_reset has passed
      const dayReset = new Date(rateLimit.day_reset);
      if (now >= dayReset) {
        // Reset the day count
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const { data: updatedRateLimit, error: updateError } = await supabase
          .from("rate_limits")
          .update({
            day_count: 0,
            day_reset: tomorrow.toISOString(),
          })
          .eq("user_id", user_id)
          .select()
          .single();

        if (updateError) throw updateError;
        rateLimit = updatedRateLimit;
      }
    }

    const dayCount = rateLimit?.day_count || 0;
    const remaining = Math.max(0, dailyLimit - dayCount);
    const percentRemaining = dailyLimit > 0 ? Math.round((remaining / dailyLimit) * 100) : 0;

    const response: UserUsage = {
      tier,
      hasApiKey,
      credits: {
        used: hasApiKey ? 0 : dayCount,
        total: hasApiKey ? 999 : dailyLimit,
        remaining: hasApiKey ? 999 : remaining,
        percentRemaining: hasApiKey ? 100 : percentRemaining,
      },
      periodStart: rateLimit?.day_reset || today.toISOString(),
      raw: {
        day_count: hasApiKey ? 0 : dayCount,
        day_reset: rateLimit?.day_reset,
      },
    };

    return {
      statusCode: 200,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ usage: response }),
    };
  } catch (err: any) {
    return {
      statusCode: 500,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: err.message || "Failed to fetch usage" }),
    };
  }
};

export { handler };
