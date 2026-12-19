import Groq from "groq-sdk";
import { supabase } from "./supabaseClient";

// Only transient provider failures are eligible for the fallback organization.
// Client errors (400/401/403/etc.) must never be retried with another key.
const FALLBACK_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

const NETWORK_ERROR_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ECONNABORTED",
  "ETIMEDOUT",
  "ENETUNREACH",
  "ENETDOWN",
  "EHOSTUNREACH",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EPIPE",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_SOCKET",
  "UND_ERR_CLOSED",
]);

// Funding is decided by the caller from its existing authentication/quota
// context. It is deliberately not inferred from whether a key is present.
export type GroqFundingContext =
  | { fundingSource: "platform" }
  | { fundingSource: "user"; userApiKey: string };

// Direct fetch call sites throw this so the wrapper can inspect the HTTP
// status without depending on the provider's error body shape.
export class GroqHttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "GroqHttpError";
    this.status = status;
  }
}

function getHttpStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as { status?: unknown; statusCode?: unknown };
  if (typeof candidate.status === "number") return candidate.status;
  if (typeof candidate.statusCode === "number") return candidate.statusCode;
  return undefined;
}

function isGroqSdkConnectionError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error instanceof Groq.APIConnectionError) return true;
  // Fallback for a second bundled copy of the SDK, where instanceof fails.
  return (
    error.constructor?.name === "APIConnectionError" ||
    error.constructor?.name === "APIConnectionTimeoutError"
  );
}

function isNetworkOrTimeoutError(error: unknown, depth = 0): boolean {
  if (!error || typeof error !== "object" || depth > 4) return false;
  const candidate = error as {
    name?: unknown;
    message?: unknown;
    code?: unknown;
    cause?: unknown;
  };

  if (typeof candidate.code === "string" && NETWORK_ERROR_CODES.has(candidate.code)) {
    return true;
  }
  if (candidate.name === "TimeoutError" || candidate.name === "APIConnectionTimeoutError") {
    return true;
  }
  if (
    candidate.name === "TypeError" &&
    typeof candidate.message === "string" &&
    /fetch failed/i.test(candidate.message)
  ) {
    return true;
  }

  return isNetworkOrTimeoutError(candidate.cause, depth + 1);
}

export function isGroqFallbackEligibleError(error: unknown): boolean {
  const status = getHttpStatus(error);
  if (status !== undefined) return FALLBACK_STATUS_CODES.has(status);
  if (isGroqSdkConnectionError(error)) return true;
  return isNetworkOrTimeoutError(error);
}

// Phase 2 will introduce this setting. Until then, or whenever it cannot be
// read, the feature stays off. The query only runs after an eligible failure.
async function isGroqFallbackEnabled(): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from("ai_system_settings")
      .select("groq_fallback_enabled")
      .limit(1)
      .maybeSingle();

    if (error || !data) return false;
    return (data as { groq_fallback_enabled?: unknown }).groq_fallback_enabled === true;
  } catch {
    return false;
  }
}

export async function withGroqFallback<T>(
  funding: GroqFundingContext,
  request: (apiKey: string) => Promise<T>
): Promise<T> {
  if (funding.fundingSource === "user") {
    const userApiKey = funding.userApiKey.trim();
    // A user-funded request never touches platform keys, in either direction.
    if (!userApiKey) {
      throw new Error("User Groq API key is required for user-funded requests");
    }
    return request(userApiKey);
  }

  const primaryKey = (process.env.GROQ_API_KEY || "").trim();
  if (!primaryKey) {
    throw new Error("Groq provider is not configured");
  }

  try {
    return await request(primaryKey);
  } catch (primaryError) {
    if (!isGroqFallbackEligibleError(primaryError)) throw primaryError;

    const fallbackKey = (process.env.GROQ_FALLBACK_API_KEY || "").trim();
    if (!fallbackKey) throw primaryError;

    if (!(await isGroqFallbackEnabled())) throw primaryError;

    try {
      return await request(fallbackKey);
    } catch {
      // The fallback is best-effort. Keep the original primary failure so the
      // endpoint's existing error handling and usage accounting stay intact.
      throw primaryError;
    }
  }
}
