import type { HandlerEvent } from "@netlify/functions";
import { supabase } from "./supabaseClient";
import { corsHeadersFor } from "./cors";

export interface AdminActor {
  id: string;
  email: string;
}

// The ADMIN_EMAILS allowlist, read fresh on every call so a changed value
// takes effect without a redeploy. Never import this from frontend code: it
// returns the raw configured entries, which must not reach a response body.
function allowlistedEmails(): string[] {
  return (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.length > 0 && e.includes("@"));
}

// Safe to answer a client with: a single boolean, no allowlist contents.
export function isAdminEmail(email: string | null | undefined): boolean {
  const normalized = (email || "").toLowerCase();
  return normalized.length > 0 && allowlistedEmails().includes(normalized);
}

// Verifies the bearer token against Supabase on EVERY admin request and then
// checks the resolved email against the server-side ADMIN_EMAILS allowlist.
// The allowlist never reaches the browser, and authorization is enforced here
// rather than by hiding routes, so a normal signed-in user calling an admin
// API directly gets 403.
export async function requireAdmin(event: HandlerEvent): Promise<
  | { ok: true; actor: AdminActor }
  | { ok: false; statusCode: number; error: string }
> {
  const authHeader = event.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return { ok: false, statusCode: 401, error: "Unauthorized" };
  }

  const { data, error } = await supabase.auth.getUser(authHeader.slice(7));
  if (error || !data.user) {
    return { ok: false, statusCode: 401, error: "Unauthorized" };
  }

  const email = (data.user.email || "").toLowerCase();
  if (!isAdminEmail(email)) {
    return { ok: false, statusCode: 403, error: "Forbidden" };
  }

  return { ok: true, actor: { id: data.user.id, email } };
}

export function adminJson(
  statusCode: number,
  event: HandlerEvent,
  payload: unknown
): { statusCode: number; headers: Record<string, string>; body: string } {
  return {
    statusCode,
    headers: { ...corsHeadersFor(event), "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  };
}

export interface AuthUser {
  id: string;
  email?: string;
  created_at?: string;
  last_sign_in_at?: string;
}

// This GoTrue build returns neither a `total` field on listUsers nor a working
// /users/count endpoint, so any user total has to be produced by paging.
// maxPages bounds the work: the caller reports whether the count is exact.
export async function pageUsers(
  collect: (users: AuthUser[]) => boolean,
  maxPages = 20,
  pageSize = 500
): Promise<{ collected: number; complete: boolean }> {
  let collected = 0;
  for (let page = 1; page <= maxPages; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, pageSize });
    if (error) throw new Error(error.message);
    const batch = (data.users || []) as AuthUser[];
    collected += batch.length;
    if (!collect(batch)) return { collected, complete: batch.length < pageSize };
    if (batch.length < pageSize) return { collected, complete: true };
  }
  return { collected, complete: false };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}
