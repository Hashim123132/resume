import { createHmac, timingSafeEqual } from "crypto";

export type Plan = "pro" | "premium";
export type Interval = "month" | "year";
export type Tier = "free" | Plan;

export const LS_API_BASE = "https://api.lemonsqueezy.com/v1";

// Variant IDs are safe to expose (they are product identifiers, not secrets),
// but they are overridable per environment so the store can be re-pointed
// without a code change.
const VARIANTS: Record<Plan, Record<Interval, string>> = {
  pro: {
    month: process.env.LEMONSQUEEZY_VARIANT_PRO_MONTHLY || "2241973",
    year: process.env.LEMONSQUEEZY_VARIANT_PRO_ANNUAL || "2231353",
  },
  premium: {
    month: process.env.LEMONSQUEEZY_VARIANT_PREMIUM_MONTHLY || "2242047",
    year: process.env.LEMONSQUEEZY_VARIANT_PREMIUM_ANNUAL || "2231415",
  },
};

export const PLANS: Plan[] = ["pro", "premium"];
export const INTERVALS: Interval[] = ["month", "year"];

export function isPlan(value: unknown): value is Plan {
  return value === "pro" || value === "premium";
}

export function isInterval(value: unknown): value is Interval {
  return value === "month" || value === "year";
}

export function variantFor(plan: Plan, interval: Interval): string {
  return VARIANTS[plan][interval];
}

export function planForVariant(variantId: string): {
  plan: Plan | null;
  interval: Interval | null;
} {
  const id = String(variantId || "").trim();
  for (const plan of PLANS) {
    for (const interval of INTERVALS) {
      if (VARIANTS[plan][interval] === id) return { plan, interval };
    }
  }
  return { plan: null, interval: null };
}

// Master switch: checkout creation stays inert until this is explicitly set to
// "true" in the deployment environment.
export function isCheckoutEnabled(): boolean {
  return process.env.LEMONSQUEEZY_CHECKOUT_ENABLED === "true";
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/**
 * Lemon Squeezy signs every webhook with an HMAC-SHA256 of the raw request
 * body, sent in the `X-Signature` header. Comparison is constant-time.
 */
export function verifySignature(
  rawBody: string,
  signature: string | undefined | null,
  secret: string | undefined | null
): boolean {
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature.trim(), "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Statuses that still grant paid access.
 *
 * - `on_trial` / `active`: paid and current.
 * - `cancelled`: Lemon Squeezy stops renewals but the customer keeps access
 *   until `ends_at`; once `ends_at` passes the subscription becomes `expired`.
 * - `past_due` / `unpaid` / `paused` / `expired`: access is withheld while the
 *   payment state is unresolved (dunning).
 *
 * Adjust here if the desired dunning policy changes.
 */
export function subscriptionGrantsAccess(
  status: string | null | undefined,
  endsAt: string | null | undefined
): boolean {
  if (!status) return false;
  if (status === "on_trial" || status === "active" || status === "cancelled") {
    if (!endsAt) return true;
    const ends = Date.parse(endsAt);
    return Number.isNaN(ends) ? true : ends > Date.now();
  }
  return false;
}

export function tierRank(tier: Tier): number {
  return tier === "premium" ? 2 : tier === "pro" ? 1 : 0;
}

export function pickHigherTier(a: Tier, b: Tier): Tier {
  return tierRank(a) >= tierRank(b) ? a : b;
}
