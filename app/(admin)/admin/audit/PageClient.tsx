"use client";

import { useCallback, useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { adminApi, type AuditEntry } from "~/lib/adminApi";
import { showError } from "~/lib/toast";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Skeleton } from "~/components/ui/skeleton";

const fmt = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString());

const ACTION_LABELS: Record<string, string> = {
  limit_override: "Changed allowance",
  usage_adjust: "Adjusted usage",
  refund: "Refunded requests",
  global_limit: "Changed global limit",
};

export default function AdminAuditPage() {
  const { theme, systemTheme } = useTheme();
  const t = (theme === "system" ? systemTheme : theme) === "dark" ? "dark" : "light";
  const card = t === "dark" ? "bg-white/5 border-white/10" : "bg-white border-gray-200";
  const muted = t === "dark" ? "text-white/60" : "text-gray-500";

  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState("");
  const [loading, setLoading] = useState(true);
  const perPage = 50;

  const load = useCallback(async (p: number, t2: string) => {
    setLoading(true);
    try {
      const res = await adminApi.audit({ page: p, perPage, target: t2 || undefined });
      setEntries(res.entries);
      setTotal(res.total);
      setPage(res.page);
    } catch (err: any) {
      showError(err.message || "Failed to load the audit log");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(1, "");
  }, [load]);

  const pages = Math.max(1, Math.ceil(total / perPage));

  return (
    <div className="space-y-6">
      <div className={`rounded-2xl border p-6 ${card}`}>
        <h1 className="text-lg font-bold">Admin audit log</h1>
        <p className={`mt-1 text-sm ${muted}`}>
          Every allowance, usage and global-limit change, with the value it replaced. Append-only and readable only by
          allowlisted administrators.
        </p>
        <form
          className="mt-4 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            load(1, target.trim());
          }}
        >
          <Input
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="Filter by target user ID"
            className="max-w-xs"
          />
          <Button size="sm" type="submit" disabled={loading}>
            Filter
          </Button>
          <Button
            size="sm"
            type="button"
            variant="outline"
            onClick={() => {
              setTarget("");
              load(1, "");
            }}
          >
            Clear
          </Button>
        </form>
      </div>

      <div className={`rounded-2xl border p-6 ${card}`}>
        {loading ? (
          <Skeleton className="h-40 w-full" />
        ) : entries.length === 0 ? (
          <div className={`text-sm ${muted}`}>Nothing recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className={`text-left text-xs uppercase tracking-wider ${muted}`}>
                  <th className="pb-3 pr-4 font-medium">Timestamp</th>
                  <th className="pb-3 pr-4 font-medium">Admin</th>
                  <th className="pb-3 pr-4 font-medium">Target</th>
                  <th className="pb-3 pr-4 font-medium">Action</th>
                  <th className="pb-3 pr-4 font-medium">Field</th>
                  <th className="pb-3 pr-4 font-medium">Change</th>
                  <th className="pb-3 font-medium">Reason</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id} className="border-t border-black/5 align-top dark:border-white/5">
                    <td className={`py-3 pr-4 whitespace-nowrap ${muted}`}>{new Date(e.created_at).toLocaleString()}</td>
                    <td className="py-3 pr-4">{e.admin_email}</td>
                    <td className="py-3 pr-4 font-mono text-xs">
                      {e.target_user_id ? (
                        <button
                          type="button"
                          className="text-indigo-500 hover:underline"
                          title="Filter by this user"
                          onClick={() => {
                            setTarget(e.target_user_id as string);
                            load(1, e.target_user_id as string);
                          }}
                        >
                          {String(e.target_user_id).slice(0, 8)}…
                        </button>
                      ) : (
                        <span className={muted}>global</span>
                      )}
                    </td>
                    <td className="py-3 pr-4">{ACTION_LABELS[e.action] || e.action}</td>
                    <td className="py-3 pr-4">{e.field}</td>
                    <td className="py-3 pr-4 tabular-nums whitespace-nowrap">
                      {fmt(e.old_value)} → {fmt(e.new_value)}
                    </td>
                    <td className="py-3 text-xs">
                      {e.reason || <span className={muted}>—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <div className="mt-5 flex items-center justify-center gap-3">
            <Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => load(page - 1, target.trim())}>
              Previous
            </Button>
            <span className={`text-sm ${muted}`}>
              Page {page} of {pages} · {total.toLocaleString()} entries
            </span>
            <Button size="sm" variant="outline" disabled={page >= pages || loading} onClick={() => load(page + 1, target.trim())}>
              Next
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
