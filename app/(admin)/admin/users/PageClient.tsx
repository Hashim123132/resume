"use client";

import { useCallback, useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { adminApi, type AdminUserRow, type Period } from "~/lib/adminApi";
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
import { Search, RotateCcw, SlidersHorizontal } from "lucide-react";

const fmt = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString());

type Pending =
  | null
  | {
      kind: "limit" | "usage";
      user: AdminUserRow;
      period: Period;
      newValue: number;
      delta: number;
    };

export default function AdminUsersPage() {
  const { theme, systemTheme } = useTheme();
  const t = (theme === "system" ? systemTheme : theme) === "dark" ? "dark" : "light";
  const card = t === "dark" ? "bg-white/5 border-white/10" : "bg-white border-gray-200";
  const muted = t === "dark" ? "text-white/60" : "text-gray-500";

  const [searched, setSearched] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AdminUserRow[]>([]);
  const [meta, setMeta] = useState<{ totalUsers: number; matched: number; perPage: number; complete: boolean } | null>(null);
  const [loading, setLoading] = useState(false);

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<Pending>(null);
  const [reason, setReason] = useState("");
  const [applying, setApplying] = useState(false);

  const perPage = 15;

  const load = useCallback(
    async (q: string, p: number) => {
      setLoading(true);
      try {
        const res = await adminApi.users({ q, page: p, perPage });
        setRows(res.users);
        setMeta({ totalUsers: res.totalUsers, matched: res.matched, perPage: res.perPage, complete: res.totalUsersComplete });
        setPage(res.page);
      } catch (err: any) {
        showError(err.message || "Failed to load users");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    load("", 1);
  }, [load]);

  const draftKey = (id: string, field: string, period: Period) => `${id}:${field}:${period}`;
  const draftOf = (user: AdminUserRow, field: string, period: Period, fallback: number) =>
    drafts[draftKey(user.id, field, period)] ?? String(fallback);

  const openLimit = (user: AdminUserRow, period: Period) => {
    const raw = Number(draftOf(user, "limit", period, user.limits[period].effective));
    if (!Number.isInteger(raw) || raw < 0) {
      showError("Enter a whole allowance of 0 or more.");
      return;
    }
    if (raw < user.limits[period].consumed) {
      showError(
        `This user has already consumed ${user.limits[period].consumed} ${period} requests. Refund usage before lowering the allowance below it.`
      );
      return;
    }
    setReason("");
    setPending({ kind: "limit", user, period, newValue: raw, delta: 0 });
  };

  const openUsage = (user: AdminUserRow, period: Period, direction: 1 | -1) => {
    const raw = Number(draftOf(user, "consumed", period, 1));
    if (!Number.isInteger(raw) || raw <= 0) {
      showError("Enter a whole number of requests above zero.");
      return;
    }
    if (direction === -1 && raw > user.limits[period].consumed) {
      showError(`Only ${user.limits[period].consumed} ${period} requests have been consumed — a larger refund would push usage below zero.`);
      return;
    }
    setReason("");
    setPending({ kind: "usage", user, period, newValue: user.limits[period].consumed + direction * raw, delta: direction * raw });
  };

  const apply = async () => {
    if (!pending) return;
    setApplying(true);
    try {
      const res = await adminApi.applyQuota({
        target_user_id: pending.user.id,
        field: pending.kind === "limit" ? "limit" : "consumed",
        period: pending.period,
        ...(pending.kind === "limit" ? { new_limit: pending.newValue } : { delta: pending.delta }),
        reason: reason || undefined,
      });
      setRows((prev) => prev.map((r) => (r.id === res.user.id ? res.user : r)));
      showSuccess(
        pending.kind === "limit"
          ? `${pending.period} allowance set to ${fmt(res.result.newValue)}.`
          : `${pending.period} usage is now ${fmt(res.result.newValue)}.`
      );
      setPending(null);
    } catch (err: any) {
      // Keep the dialog open so the admin can read why it failed.
      showError(err.detail ? `${err.message} (${err.detail})` : err.message || "Adjustment failed");
    } finally {
      setApplying(false);
    }
  };

  const pages = meta ? Math.max(1, Math.ceil(meta.matched / meta.perPage)) : 1;

  return (
    <div className="space-y-6">
      <div className={`rounded-2xl border p-6 ${card}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(searched, 1);
          }}
          className="flex flex-wrap items-end gap-4"
        >
          <div className="min-w-[260px] flex-1">
            <label className={`text-xs font-medium uppercase tracking-wider ${muted}`}>Search</label>
            <div className="mt-2 flex items-center gap-2">
              <Search className={`h-4 w-4 shrink-0 ${muted}`} />
              <Input
                value={searched}
                onChange={(e) => setSearched(e.target.value)}
                placeholder="Email address or user ID"
                className="max-w-md"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={loading}>
              {loading ? "Searching…" : "Search"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSearched("");
                load("", 1);
              }}
            >
              All users
            </Button>
          </div>
          {meta && (
            <div className={`w-full text-xs ${muted}`}>
              {meta.matched.toLocaleString()} matching · {fmt(meta.totalUsers)} registered accounts
              {meta.complete ? "" : " (count is a floor of a capped scan)"}
            </div>
          )}
        </form>
      </div>

      {loading && rows.length === 0 ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : rows.length === 0 ? (
        <div className={`rounded-2xl border p-10 text-center text-sm ${card} ${muted}`}>No users matched.</div>
      ) : (
        rows.map((user) => (
          <div key={user.id} className={`rounded-2xl border p-6 ${card}`}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="truncate text-base font-bold">{user.email || "(no email)"}</div>
                <div className={`mt-1 flex flex-wrap items-center gap-2 text-xs ${muted}`}>
                  <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 font-semibold capitalize text-indigo-500">{user.tier}</span>
                  <span className="font-mono">{user.id}</span>
                  {user.hasApiKey && (
                    <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                      Own API key — bypasses RezLens allowance
                    </span>
                  )}
                </div>
              </div>
              <div className="text-right text-xs">
                <div className={muted}>Credits UI counter (rate_limits)</div>
                <div className="mt-1 font-semibold tabular-nums">{fmt(user.dayCount)} used today</div>
              </div>
            </div>

            {(["daily", "monthly"] as Period[]).map((period) => {
              const w = user.limits[period];
              const remaining = w.remaining;
              const over = w.consumed > w.effective;
              return (
                <div key={period} className="mt-5 grid gap-4 lg:grid-cols-2">
                  <div className={`rounded-xl border p-4 ${t === "dark" ? "border-white/10" : "border-gray-200"}`}>
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal className={`h-4 w-4 ${muted}`} />
                      <h3 className="text-sm font-bold capitalize">{period} allowance</h3>
                      <span className={`text-xs ${muted}`}>
                        ({w.source === "override" ? "admin override" : "plan default"})
                      </span>
                    </div>
                    <div className={`mt-1 text-xs ${muted}`}>
                      Consumed <span className="font-semibold tabular-nums">{fmt(w.consumed)}</span> · Remaining{" "}
                      <span className={`font-semibold tabular-nums ${over ? "text-red-500" : ""}`}>{fmt(remaining)}</span>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <Input
                        type="number"
                        min={0}
                        value={draftOf(user, "limit", period, w.effective)}
                        onChange={(e) => setDrafts((d) => ({ ...d, [draftKey(user.id, "limit", period)]: e.target.value }))}
                        className="w-28"
                      />
                      <Button size="sm" variant="secondary" onClick={() => openLimit(user, period)}>
                        Change maximum
                      </Button>
                    </div>
                  </div>

                  <div className={`rounded-xl border p-4 ${t === "dark" ? "border-white/10" : "border-gray-200"}`}>
                    <div className="flex items-center gap-2">
                      <RotateCcw className={`h-4 w-4 ${muted}`} />
                      <h3 className="text-sm font-bold capitalize">{period} consumed usage</h3>
                    </div>
                    <div className={`mt-1 text-xs ${muted}`}>
                      Adjusts what the user has spent. Never touches the allowance above.
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Input
                        type="number"
                        min={1}
                        value={draftOf(user, "consumed", period, 1)}
                        onChange={(e) => setDrafts((d) => ({ ...d, [draftKey(user.id, "consumed", period)]: e.target.value }))}
                        className="w-28"
                      />
                      <Button size="sm" variant="outline" onClick={() => openUsage(user, period, -1)}>
                        Refund
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => openUsage(user, period, 1)}>
                        Charge
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))
      )}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => load(searched, page - 1)}>
            Previous
          </Button>
          <span className={`text-sm ${muted}`}>
            Page {page} of {pages}
          </span>
          <Button size="sm" variant="outline" disabled={page >= pages || loading} onClick={() => load(searched, page + 1)}>
            Next
          </Button>
        </div>
      )}

      <Dialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent className={t === "dark" ? "dark" : ""}>
          <DialogHeader>
            <DialogTitle>
              {pending?.kind === "limit"
                ? `Set ${pending.period} allowance to ${fmt(pending.newValue)}`
                : pending
                  ? `${pending.delta < 0 ? "Refund" : "Charge"} ${Math.abs(pending.delta)} ${pending.period} request${
                      Math.abs(pending.delta) === 1 ? "" : "s"
                    }`
                  : "Confirm change"}
            </DialogTitle>
            <DialogDescription>
              {pending && (
                <>
                  {pending.user.email || pending.user.id} —{" "}
                  {pending.kind === "limit" ? (
                    <>
                      allowance {fmt(pending.user.limits[pending.period].effective)} → {fmt(pending.newValue)}. Their{" "}
                      <strong>{pending.user.tier}</strong> plan and their consumed usage of{" "}
                      {fmt(pending.user.limits[pending.period].consumed)} stay untouched.
                    </>
                  ) : (
                    <>
                      consumed {fmt(pending.user.limits[pending.period].consumed)} → {fmt(pending.newValue)}. The{" "}
                      {fmt(pending.user.limits[pending.period].effective)} allowance stays untouched.
                    </>
                  )}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <Input
            placeholder="Reason (stored in the audit log)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)} disabled={applying}>
              Cancel
            </Button>
            <Button onClick={apply} disabled={applying}>
              {applying ? "Applying…" : "Confirm change"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
