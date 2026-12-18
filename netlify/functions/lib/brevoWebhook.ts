/**
 * Pure helpers for the Brevo marketing webhook (node-only; uses node:crypto,
 * so it must NOT be imported from Deno edge functions — keep it out of
 * lib/brevo.ts which signup-guard imports).
 */

import { createHash } from "node:crypto";

/**
 * Unsubscribe scope as represented by a Brevo marketing webhook payload.
 *
 * Brevo's marketing "unsubscribe" payload includes `list_id`: the internal
 * list ids the recipient unsubscribed from. It does NOT report whether the
 * contact was also globally blacklisted (blocked) — that distinction is not
 * available in the payload. Per-event scope resolution:
 * - "marketing_list" — list_id names our marketing list: act (local opt-out
 *   + list removal). Global blacklist state, if any, is left untouched.
 * - "out_of_scope"   — list_id is present and names other lists only: the
 *   event does not concern RezLens marketing; change nothing.
 * - "unknown"        — list_id missing/unusable: scope cannot be determined,
 *   so the conservative approach applies — treat as an unsubscribe from our
 *   marketing list (suppress our marketing; never touch global state).
 */
export type MarketingUnsubscribeScope = "marketing_list" | "out_of_scope" | "unknown";

export function classifyMarketingUnsubscribe(
  payload: { list_id?: unknown },
  listId: number
): MarketingUnsubscribeScope {
  if (!Number.isInteger(listId) || listId <= 0) {
    // Misconfigured list id: cannot decide scope; stay conservative.
    return "unknown";
  }
  const raw = payload?.list_id;
  if (!Array.isArray(raw) || raw.length === 0) return "unknown";

  const ids = raw
    .map((value) => Number(value))
    .filter((value): value is number => Number.isInteger(value));
  if (ids.length === 0) return "unknown";

  return ids.includes(listId) ? "marketing_list" : "out_of_scope";
}

/**
 * Stable dedupe key for an unsubscribe event. Brevo payloads carry no unique
 * event id, so we hash the fields that identify one delivery: event type,
 * recipient, campaign, event timestamp, and the unsubscribed list ids.
 * Identical redeliveries produce the same key; a later unsubscribe in
 * another campaign (or at another time) produces a different key.
 */
export function buildMarketingUnsubscribeEventKey(
  payload: Record<string, any>,
  email: string
): string {
  const listIds = Array.isArray(payload.list_id)
    ? payload.list_id.map((v: unknown) => String(v)).join(",")
    : "";
  const raw = [
    String(payload.event ?? ""),
    email,
    payload.camp_id != null ? String(payload.camp_id) : "",
    payload.ts_event != null ? String(payload.ts_event) : payload.ts != null ? String(payload.ts) : "",
    listIds,
  ].join("|");
  return createHash("sha256").update(raw).digest("hex");
}
