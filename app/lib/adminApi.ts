"use client";

import { supabase } from "~/lib/supabaseClient";

export class AdminApiError extends Error {
  status: number;
  detail?: string;
  constructor(status: number, message: string, detail?: string) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

async function request<T>(fn: string, init: RequestInit = {}): Promise<T> {
  const { data, error } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new AdminApiError(401, "You are signed out. Please sign in again.");

  const res = await fetch(`/.netlify/functions/${fn}`, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
  });

  let payload: any = null;
  try {
    payload = await res.json();
  } catch {
    /* a non-JSON body means the request never reached the function */
  }

  if (!res.ok) {
    const message =
      res.status === 403
        ? "This account is not on the administrator allowlist."
        : payload?.error || `Request failed (${res.status})`;
    throw new AdminApiError(res.status, message, payload?.detail);
  }
  return payload as T;
}

export type Period = "daily" | "monthly";
export type QuotaField = "consumed" | "limit";

export interface WindowQuota {
  effective: number;
  source: "plan" | "override";
  consumed: number;
  remaining: number;
}

export interface AdminUserRow {
  id: string;
  email: string | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  tier: string;
  hasApiKey: boolean;
  dayCount: number;
  limits: { daily: WindowQuota; monthly: WindowQuota };
}

export interface AuditEntry {
  id: string;
  admin_email: string;
  admin_id: string | null;
  target_user_id: string | null;
  action: string;
  field: string | null;
  old_value: number | null;
  new_value: number | null;
  reason: string | null;
  created_at: string;
}

export interface Overview {
  users: { total: number; complete: boolean };
  requests: { today: number; month: number; monthTruncated: boolean };
  global: { dailyLimit: number | null; monthlyLimit: number | null; dailyUsed: number; monthlyUsed: number };
  providerBreakdown: Record<string, number>;
  funding: { platformFunded: number; userKeyFunded: number };
  recentAdminActivity: AuditEntry[];
}

export interface AdminLimits {
  daily_request_limit: number;
  monthly_request_limit: number;
  groq_fallback_enabled: boolean;
  updated_at: string;
}

export const adminApi = {
  overview: () => request<Overview>("adminOverview"),

  users: (params: { q?: string; page?: number; perPage?: number }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set("q", params.q);
    if (params.page) qs.set("page", String(params.page));
    if (params.perPage) qs.set("perPage", String(params.perPage));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<{
      totalUsers: number;
      totalUsersComplete: boolean;
      matched: number;
      page: number;
      perPage: number;
      users: AdminUserRow[];
    }>(`adminUsers${suffix}`);
  },

  applyQuota: (body: {
    target_user_id: string;
    field: QuotaField;
    period: Period;
    delta?: number;
    new_limit?: number;
    reason?: string;
  }) =>
    request<{ result: { field: string; period: string; oldValue: number | null; newValue: number | null }; user: AdminUserRow }>(
      "adminUserUsage",
      { method: "POST", body: JSON.stringify(body) }
    ),

  limits: () => request<{ limits: AdminLimits | null }>("adminLimits"),

  setLimit: (body: { period: Period; limit: number; reason?: string }) =>
    request<{ period: Period; oldValue: number | null; newValue: number }>("adminLimits", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  setGroqFallback: (body: { enabled: boolean; reason: string }) =>
    request<{ setting: "groq_fallback_enabled"; oldValue: boolean | null; newValue: boolean; changed: boolean }>(
      "adminLimits",
      {
        method: "PATCH",
        body: JSON.stringify({ setting: "groq_fallback_enabled", ...body }),
      }
    ),

  audit: (params: { page?: number; perPage?: number; target?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.perPage) qs.set("perPage", String(params.perPage));
    if (params.target) qs.set("target", params.target);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<{ total: number; page: number; perPage: number; entries: AuditEntry[] }>(`adminAudit${suffix}`);
  },
};
