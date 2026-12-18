import { supabase } from "./supabaseClient";

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

export function estimateTokens(text: string | null): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

export function estimateRequestTokens(prompt: string, imageBuffer: Buffer | null): TokenUsage {
  const inputTokens = estimateTokens(prompt);
  const imageTokens = imageBuffer ? Math.ceil(imageBuffer.length / 1000) * 1000 : 0;
  return {
    inputTokens: inputTokens + imageTokens,
    outputTokens: 2000,
  };
}

// Per-million-token USD pricing, keyed by provider. Costs are only computed
// from entries explicitly configured here; anything missing records a cost of
// 0 rather than a guessed price. Add verified pricing as needed, e.g.
//   groq: { input: 0.5, output: 2.75 },
const PRICING_USD_PER_M: Record<string, { input: number; output: number }> = {};

export function computeCost(provider: string, usage: TokenUsage): number {
  const pricing = PRICING_USD_PER_M[provider];
  if (!pricing) return 0;
  return (
    (usage.inputTokens / 1_000_000) * pricing.input +
    (usage.outputTokens / 1_000_000) * pricing.output
  );
}

// Generic user-facing copy. It never mentions a threshold or a remaining
// global allowance, because those numbers are internal.
export const GLOBAL_MONTHLY_LIMIT_MESSAGE =
  "RezLens is temporarily unable to process this request. Please try again later, or add your own API key in Settings to keep going.";

export const USER_LIMIT_MESSAGE =
  "You have used all of your available requests. Please try again later.";

// Thrown by a dispatch callback to mean "the provider request was never sent".
// Only that case entitles the caller to give its quota reservation back.
export class DispatchNotStartedError extends Error {
  constructor(message = "Provider request was not dispatched") {
    super(message);
    this.name = "DispatchNotStartedError";
  }
}

export interface ReservationResult {
  allowed: boolean;
  scope: "global" | "user" | "none";
  period: string;
  currentCount: number;
  requestLimit: number;
  token: Record<string, unknown> | null;
}

export interface QuotaGuardOptions {
  userId: string;
  tier: string;
  hasCustomKey: boolean;
  headers: Record<string, string>;
  // Runs the provider request. Must throw DispatchNotStartedError when it
  // fails before the request left RezLens; any other error is treated as
  // "already dispatched", because the provider may still have processed or
  // billed it and a refund would be wrong.
  dispatch: () => Promise<any>;
}

type HandlerResponse = { statusCode: number; headers: Record<string, string>; body: string };

function jsonResponse(statusCode: number, headers: Record<string, string>, payload: unknown): HandlerResponse {
  return { statusCode, headers, body: JSON.stringify(payload) };
}

// Atomically reserves one global daily and monthly request.
// Individual user quotas are handled separately by existing endpoint logic.
// Service-role RPC only; the client never supplies a count.
async function reservePlatformRequest(
  period: "daily" | "monthly",
  userId?: string,
  tier = "free",
  enforceUserLimit = true
): Promise<ReservationResult> {
  const args: Record<string, unknown> = { p_period: period };
  if (userId) {
    args.p_user_id = userId;
    args.p_tier = tier;
    args.p_enforce_user_limit = enforceUserLimit;
  }

  const { data, error } = await supabase.rpc("reserve_ai_request", args);
  if (error) {
    throw new Error(`reserve_ai_request failed: ${error.message}`);
  }
  const row: any = Array.isArray(data) ? data[0] : data;
  return {
    allowed: !!row?.allowed,
    scope: row?.scope ?? "none",
    period: row?.period ?? period,
    currentCount: row?.current_count ?? 0,
    requestLimit: row?.request_limit ?? 0,
    token: row?.token ?? null,
  };
}

// Gives a reservation back. Requires the token the reservation returned, so a
// reservation whose provider call was already dispatched cannot be refunded by
// mistake. Failures are logged, never thrown, so the original provider error
// reaches the caller intact.
async function releasePlatformRequest(token: Record<string, unknown> | null): Promise<void> {
  if (!token) {
    console.warn("[aiCostController] release skipped: no reservation token");
    return;
  }
  const { error } = await supabase.rpc("release_ai_request", { p_token: token });
  if (error) {
    console.error("[aiCostController] release_ai_request failed:", error.message);
  }
}

// The one shape every AI endpoint uses: reserve, dispatch, and release only
// when the request demonstrably never left RezLens. Returns the provider
// result, or a ready-to-return 429 response when a limit is already reached.
async function guardQuota(opts: QuotaGuardOptions): Promise<{ response: HandlerResponse } | { result: any }> {
  // Custom user-owned keys are paid for by the user's own provider account:
  // they bypass the RezLens-funded allowance and the RezLens-enforced limits.
  if (opts.hasCustomKey) {
    return { result: await opts.dispatch() };
  }

  const reservation = await reservePlatformRequest("monthly", opts.userId, opts.tier, false);
  if (!reservation.allowed) {
    if (reservation.scope === "user") {
      return {
        response: jsonResponse(429, opts.headers, {
          error: "Usage limit reached",
          message: USER_LIMIT_MESSAGE,
        }),
      };
    }
    return {
      response: jsonResponse(429, opts.headers, {
        error: "Usage limit reached",
        message: GLOBAL_MONTHLY_LIMIT_MESSAGE,
      }),
    };
  }

  try {
    return { result: await opts.dispatch() };
  } catch (err) {
    if (err instanceof DispatchNotStartedError) {
      await releasePlatformRequest(reservation.token);
    } else {
      console.warn(
        "[aiCostController] provider call failed after dispatch — reservation kept,",
        "since the provider may have processed or billed it"
      );
    }
    throw err;
  }
}

async function recordUsage(
  userId: string,
  provider: string,
  tokens: TokenUsage,
  endpoint: string,
  options: { isPlatformFunded?: boolean } = {}
): Promise<void> {
  const inputTokens = Math.max(0, Math.round(tokens.inputTokens || 0));
  const outputTokens = Math.max(0, Math.round(tokens.outputTokens || 0));
  const usage = { inputTokens, outputTokens };

  const { error } = await supabase.from("ai_usage").insert({
    user_id: userId,
    provider,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    tokens_used: inputTokens + outputTokens,
    endpoint,
    is_platform_funded: options.isPlatformFunded ?? true,
    cost: computeCost(provider, usage),
  });

  if (error) {
    console.error("[aiCostController] failed to record usage:", error.message);
    throw new Error(`Failed to record AI usage: ${error.message}`);
  }
}

export const aiCostController = {
  estimateTokens,
  estimateRequestTokens,
  computeCost,
  recordUsage,
  reservePlatformRequest,
  releasePlatformRequest,
  guardQuota,
};
