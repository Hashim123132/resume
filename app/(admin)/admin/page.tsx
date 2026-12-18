"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { adminApi, type Overview } from "~/lib/adminApi";
import { showError } from "~/lib/toast";
import { Skeleton } from "~/components/ui/skeleton";
import { Users, Zap, CalendarDays, ShieldCheck, Activity } from "lucide-react";

const fmt = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString());

function pct(used: number, limit: number | null) {
  if (!limit || limit <= 0) return 0;
  return Math.min(100, Math.round((used / limit) * 100));
}

function Meter({ used, limit, label }: { used: number; limit: number | null; label: string }) {
  const ratio = pct(used, limit);
  const tone = ratio >= 90 ? "bg-red-500" : ratio >= 70 ? "bg-amber-500" : "bg-indigo-500";
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-semibold">{label}</span>
        <span className="text-xs tabular-nums opacity-70">
          {fmt(used)} / {fmt(limit)} · {ratio}%
        </span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
        <div className={`h-full rounded-full transition-all ${tone}`} style={{ width: `${ratio}%` }} />
      </div>
    </div>
  );
}

export default function AdminOverviewPage() {
  const { theme, systemTheme } = useTheme();
  const t = (theme === "system" ? systemTheme : theme) === "dark" ? "dark" : "light";
  const card = t === "dark" ? "bg-white/5 border-white/10" : "bg-white border-gray-200";
  const muted = t === "dark" ? "text-white/60" : "text-gray-500";

  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await adminApi.overview());
    } catch (err: any) {
      showError(err.message || "Failed to load the overview");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = [
    { label: "Registered users", value: data ? fmt(data.users.total) : null, icon: Users, note: data && !data.users.complete ? "floor of a capped scan" : "all accounts" },
    { label: "AI requests today", value: data ? fmt(data.requests.today) : null, icon: Zap, note: "logged provider calls" },
    { label: "AI requests this month", value: data ? fmt(data.requests.month) : null, icon: CalendarDays, note: data?.requests.monthTruncated ? "counted from 20k latest" : "logged provider calls" },
    { label: "RezLens-funded share", value: data ? `${pct(data.funding.platformFunded, data.requests.month)}%` : null, icon: ShieldCheck, note: data ? `${fmt(data.funding.userKeyFunded)} on user keys` : "" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={`rounded-2xl border p-5 ${card}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium uppercase tracking-wider ${muted}`}>{s.label}</span>
              <s.icon className={`h-4 w-4 ${muted}`} />
            </div>
            {loading ? <Skeleton className="mt-3 h-8 w-24" /> : <div className="mt-2 text-2xl font-bold tabular-nums">{s.value}</div>}
            <div className={`mt-1 text-[11px] ${muted}`}>{s.note}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`rounded-2xl border p-6 ${card}`}>
          <h2 className="text-lg font-bold">Global AI allowance</h2>
          <p className={`mt-1 text-xs ${muted}`}>
            Enforced atomically before every RezLens-funded provider call. Custom user API keys bypass it.
          </p>
          <div className="mt-5 space-y-5">
            <Meter label="Daily" used={data?.global.dailyUsed ?? 0} limit={data?.global.dailyLimit ?? null} />
            <Meter label="Monthly" used={data?.global.monthlyUsed ?? 0} limit={data?.global.monthlyLimit ?? null} />
          </div>
          <Link href="/admin/limits" className="mt-5 inline-block text-sm font-semibold text-indigo-500 hover:underline">
            Change limits
          </Link>
        </div>

        <div className={`rounded-2xl border p-6 ${card}`}>
          <h2 className="text-lg font-bold">AI provider usage</h2>
          <p className={`mt-1 text-xs ${muted}`}>Calls this month, counted per provider request.</p>
          <div className="mt-5 space-y-3">
            {loading ? (
              <Skeleton className="h-16 w-full" />
            ) : data && Object.keys(data.providerBreakdown).length > 0 ? (
              Object.entries(data.providerBreakdown)
                .sort((a, b) => b[1] - a[1])
                .map(([provider, count]) => (
                  <div key={provider}>
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-semibold capitalize">{provider}</span>
                      <span className={`text-xs tabular-nums ${muted}`}>{fmt(count)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                      <div
                        className="h-full rounded-full bg-indigo-500"
                        style={{ width: `${pct(count, data.requests.month || count)}%` }}
                      />
                    </div>
                  </div>
                ))
            ) : (
              <div className={`text-sm ${muted}`}>No AI calls recorded this month.</div>
            )}
          </div>
        </div>
      </div>

      <div className={`rounded-2xl border p-6 ${card}`}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Recent admin activity</h2>
          <Link href="/admin/audit" className={`inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-500 hover:underline`}>
            <Activity className="h-4 w-4" /> Full log
          </Link>
        </div>
        <div className="mt-4 overflow-x-auto">
          {loading ? (
            <Skeleton className="h-24 w-full" />
          ) : data && data.recentAdminActivity.length > 0 ? (
            <table className="w-full text-sm">
              <thead>
                <tr className={`text-left text-xs uppercase tracking-wider ${muted}`}>
                  <th className="pb-2 pr-4 font-medium">When</th>
                  <th className="pb-2 pr-4 font-medium">Admin</th>
                  <th className="pb-2 pr-4 font-medium">Action</th>
                  <th className="pb-2 pr-4 font-medium">Field</th>
                  <th className="pb-2 pr-4 font-medium">Change</th>
                </tr>
              </thead>
              <tbody>
                {data.recentAdminActivity.map((entry) => (
                  <tr key={entry.id} className="border-t border-black/5 dark:border-white/5">
                    <td className={`py-2 pr-4 whitespace-nowrap ${muted}`}>{new Date(entry.created_at).toLocaleString()}</td>
                    <td className="py-2 pr-4">{entry.admin_email}</td>
                    <td className="py-2 pr-4">{entry.action}</td>
                    <td className="py-2 pr-4">{entry.field}</td>
                    <td className="py-2 pr-4 tabular-nums">
                      {fmt(entry.old_value)} → {fmt(entry.new_value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className={`text-sm ${muted}`}>No administrator has changed anything yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}
