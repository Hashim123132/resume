"use client";

import { useCallback, useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { adminApi, type Overview, type Period } from "~/lib/adminApi";
import { showError, showSuccess } from "~/lib/toast";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { AlertTriangle } from "lucide-react";

const fmt = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString());

export default function AdminLimitsPage() {
  const { theme, systemTheme } = useTheme();
  const t = (theme === "system" ? systemTheme : theme) === "dark" ? "dark" : "light";
  const card = t === "dark" ? "bg-white/5 border-white/10" : "bg-white border-gray-200";
  const muted = t === "dark" ? "text-white/60" : "text-gray-500";

  const [data, setData] = useState<Overview | null>(null);
  const [drafts, setDrafts] = useState<Record<Period, string>>({ daily: "", monthly: "" });
  const [pending, setPending] = useState<{ period: Period; limit: number } | null>(null);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fallbackEnabled, setFallbackEnabled] = useState<boolean | null>(null);
  const [fallbackPending, setFallbackPending] = useState<boolean | null>(null);
  const [fallbackReason, setFallbackReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [overview, limits] = await Promise.allSettled([adminApi.overview(), adminApi.limits()]);
      if (overview.status === "fulfilled") {
        setData(overview.value);
        setDrafts({
          daily: String(overview.value.global.dailyLimit ?? ""),
          monthly: String(overview.value.global.monthlyLimit ?? ""),
        });
      } else {
        showError(overview.reason?.message || "Failed to load global limits");
      }
      if (limits.status === "fulfilled") {
        setFallbackEnabled(limits.value.limits?.groq_fallback_enabled ?? null);
      } else {
        showError(limits.reason?.message || "Failed to load Groq fallback status");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openConfirm = (period: Period) => {
    const limit = Number(drafts[period]);
    if (!Number.isInteger(limit) || limit < 1) {
      showError("A global limit must be a whole number of at least 1.");
      return;
    }
    setReason("");
    setPending({ period, limit });
  };

  const apply = async () => {
    if (!pending) return;
    setSaving(true);
    try {
      const res = await adminApi.setLimit({ period: pending.period, limit: pending.limit, reason: reason || undefined });
      showSuccess(`Global ${pending.period} limit is now ${fmt(res.newValue)}.`);
      setPending(null);
      await load();
    } catch (err: any) {
      showError(err.detail ? `${err.message} (${err.detail})` : err.message || "Change rejected");
    } finally {
      setSaving(false);
    }
  };

  const openFallbackConfirm = () => {
    if (fallbackEnabled === null || loading || saving) return;
    setFallbackReason("");
    setFallbackPending(!fallbackEnabled);
  };

  const applyFallback = async () => {
    if (fallbackPending === null) return;
    const trimmed = fallbackReason.trim();
    if (!trimmed) {
      showError("Enter a reason for this change.");
      return;
    }
    setSaving(true);
    try {
      const res = await adminApi.setGroqFallback({ enabled: fallbackPending, reason: trimmed });
      setFallbackEnabled(res.newValue);
      showSuccess(`Groq fallback is now ${res.newValue ? "ON" : "OFF"}.`);
      setFallbackPending(null);
      await load();
    } catch (err: any) {
      showError(err.detail ? `${err.message} (${err.detail})` : err.message || "Change rejected");
    } finally {
      setSaving(false);
    }
  };

  const rows: { period: Period; label: string; used: number; limit: number | null; hint: string }[] = [
    {
      period: "daily",
      label: "Global daily limit",
      used: data?.global.dailyUsed ?? 0,
      limit: data?.global.dailyLimit ?? null,
      hint: "Reservations cross into a fresh window at 00:00 UTC. Applies to RezLens-funded calls only.",
    },
    {
      period: "monthly",
      label: "Global monthly limit",
      used: data?.global.monthlyUsed ?? 0,
      limit: data?.global.monthlyLimit ?? null,
      hint: "Resets at the start of the calendar month in the database timezone.",
    },
  ];

  return (
    <div className="space-y-6">
      <div className={`rounded-2xl border p-6 ${card}`}>
        <h1 className="text-lg font-bold">Global AI safety limits</h1>
        <p className={`mt-1 text-sm ${muted}`}>
          Every provider call RezLens pays for reserves a slot here, atomically, before the request is dispatched. When a
          window is full, users receive a generic error — the thresholds and remaining allowance are never revealed.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {rows.map((row) => {
          const ratio = row.limit ? Math.min(100, Math.round((row.used / row.limit) * 100)) : 0;
          const drafted = Number(drafts[row.period]);
          const lockout = Number.isFinite(drafted) && drafted >= 1 && drafted <= row.used;
          return (
            <div key={row.period} className={`rounded-2xl border p-6 ${card}`}>
              <h2 className="text-base font-bold">{row.label}</h2>
              <div className="mt-3 flex items-baseline gap-2">
                {loading ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <>
                    <span className="text-3xl font-bold tabular-nums">{fmt(row.used)}</span>
                    <span className={`text-sm ${muted}`}>of {fmt(row.limit)} used ({ratio}%)</span>
                  </>
                )}
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                <div
                  className={`h-full rounded-full ${ratio >= 90 ? "bg-red-500" : ratio >= 70 ? "bg-amber-500" : "bg-indigo-500"}`}
                  style={{ width: `${ratio}%` }}
                />
              </div>
              <p className={`mt-3 text-xs ${muted}`}>{row.hint}</p>

              <div className="mt-4 flex items-center gap-2">
                <Input
                  type="number"
                  min={1}
                  value={drafts[row.period]}
                  onChange={(e) => setDrafts((d) => ({ ...d, [row.period]: e.target.value }))}
                  className="w-32"
                />
                <Button size="sm" onClick={() => openConfirm(row.period)} disabled={loading}>
                  Save
                </Button>
              </div>
              {lockout && (
                <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-500/10 p-3 text-xs text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    This is at or below today&apos;s already-recorded usage, so RezLens-funded requests would stop
                    immediately.
                  </span>
                </div>
              )}
            </div>
          );
        })}

        <div className={`rounded-2xl border p-6 lg:col-span-2 ${card}`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-bold">Groq fallback</h2>
              <p className={`mt-1 text-sm ${muted}`}>
                When ON, RezLens-funded Groq requests may retry with the fallback API key after a transient primary-key
                failure. Requests made with a user-supplied key never use RezLens fallback credentials.
              </p>
            </div>
            <div className="flex items-center gap-3">
              {loading ? (
                <Skeleton className="h-6 w-14" />
              ) : (
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    fallbackEnabled
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : fallbackEnabled === false
                        ? "bg-gray-500/10 text-gray-600 dark:text-gray-300"
                        : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {fallbackEnabled === null ? "Unavailable" : fallbackEnabled ? "ON" : "OFF"}
                </span>
              )}
              <button
                type="button"
                role="switch"
                aria-checked={fallbackEnabled === true}
                aria-label="Groq fallback"
                onClick={openFallbackConfirm}
                disabled={loading || saving || fallbackEnabled === null}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 ${
                  fallbackEnabled
                    ? "border-indigo-500 bg-indigo-500"
                    : "border-gray-300 bg-gray-200 dark:border-white/20 dark:bg-white/10"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    fallbackEnabled ? "translate-x-5" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>
          <p className={`mt-3 text-xs ${muted}`}>
            Changes require confirmation and a reason, and are recorded in the admin audit log.
          </p>
        </div>
      </div>

      <Dialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent className={t === "dark" ? "dark" : ""}>
          <DialogHeader>
            <DialogTitle>Set the global {pending?.period} limit to {fmt(pending?.limit)}</DialogTitle>
            <DialogDescription>
              Takes effect on the next reservation. Currently {fmt(pending ? (pending.period === "daily" ? data?.global.dailyUsed : data?.global.monthlyUsed) : 0)}{" "}
              {pending?.period} requests have been recorded in this window.
            </DialogDescription>
          </DialogHeader>
          <Input placeholder="Reason (stored in the audit log)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={apply} disabled={saving}>
              {saving ? "Saving…" : "Confirm change"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={fallbackPending !== null} onOpenChange={(open) => !open && setFallbackPending(null)}>
        <DialogContent className={t === "dark" ? "dark" : ""}>
          <DialogHeader>
            <DialogTitle>{fallbackPending ? "Enable" : "Disable"} Groq fallback?</DialogTitle>
            <DialogDescription>
              {fallbackPending
                ? "RezLens-funded Groq requests may retry with the fallback API key when the primary key is rate-limited or temporarily unavailable."
                : "RezLens-funded Groq requests will stop retrying with the fallback API key. User-supplied keys are never affected."}
            </DialogDescription>
          </DialogHeader>
          <Input
            placeholder="Reason (required, stored in the audit log)"
            value={fallbackReason}
            onChange={(e) => setFallbackReason(e.target.value)}
          />
          <p className={`text-xs ${muted}`}>
            {fallbackReason.trim()
              ? "This reason will be recorded with your admin identity."
              : "A reason is required to change this setting."}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFallbackPending(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={applyFallback} disabled={saving || !fallbackReason.trim()}>
              {saving ? "Saving…" : fallbackPending ? "Enable fallback" : "Disable fallback"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
