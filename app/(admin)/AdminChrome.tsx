"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { supabase } from "~/lib/supabaseClient";
import DarkModeToggle from "~/components/DarkModeToggle";
import { Gauge, Users, SlidersHorizontal, ScrollText, ShieldAlert, LogOut } from "lucide-react";

const NAV = [
  { href: "/admin", label: "Overview", icon: Gauge },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/limits", label: "AI safety limits", icon: SlidersHorizontal },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText },
];

// The allowlist check lives in the Netlify functions. This probe only decides
// whether to render the console or a "not authorised" screen, so a normal
// signed-in user who types /admin learns nothing a direct 403 would not
// already tell them.
function useAdminAccess() {
  const router = useRouter();
  const [state, setState] = useState<"checking" | "authorized" | "unauthorized">("checking");
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const check = async () => {
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      if (!data.session?.user) {
        router.replace("/auth?next=/admin");
        return;
      }
      setEmail(data.session.user.email ?? null);
      try {
        const res = await fetch("/.netlify/functions/adminOverview", {
          headers: { Authorization: `Bearer ${data.session.access_token}` },
        });
        if (active) setState(res.status === 403 ? "unauthorized" : "authorized");
      } catch {
        if (active) setState("unauthorized");
      }
    };

    check();
    const { data: sub } = supabase.auth.onAuthStateChange(() => check());
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [router]);

  return { state, email };
}

export default function AdminChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;
  const dark = currentTheme === "dark";
  const { state, email } = useAdminAccess();

  const shell = dark ? "bg-[#0b0b12] text-white" : "bg-gray-50 text-gray-900";
  const panel = dark ? "bg-white/5 border-white/10" : "bg-white border-gray-200";
  const muted = dark ? "text-white/60" : "text-gray-500";

  if (state === "checking") {
    return (
      <div className={`flex min-h-screen items-center justify-center ${shell}`}>
        <div className={`text-sm ${muted}`}>Checking administrator access…</div>
      </div>
    );
  }

  if (state === "unauthorized") {
    return (
      <div className={`flex min-h-screen items-center justify-center px-6 ${shell}`}>
        <div className={`w-full max-w-md rounded-2xl border p-8 text-center ${panel}`}>
          <ShieldAlert className="mx-auto mb-4 h-8 w-8 text-amber-500" />
          <h1 className="text-lg font-bold">Not an administrator</h1>
          <p className={`mt-2 text-sm ${muted}`}>
            {email
              ? `${email} is not on the RezLens administrator allowlist.`
              : "This account is not on the RezLens administrator allowlist."}
          </p>
          <Link href="/dashboard" className="mt-6 inline-block text-sm font-semibold text-indigo-500 hover:underline">
            Back to your dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${shell}`}>
      <div className="mx-auto max-w-[1400px] px-4 py-6 lg:px-8">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold tracking-tight">RezLens</span>
              <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-500">
                Admin
              </span>
            </div>
            <p className={`mt-1 text-xs ${muted}`}>Private operations console · {email}</p>
          </div>
          <div className="flex items-center gap-3">
            <DarkModeToggle />
            <Link
              href="/dashboard"
              className={`hidden items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold sm:inline-flex ${panel} hover:opacity-80`}
            >
              <LogOut className="h-3.5 w-3.5" /> App
            </Link>
          </div>
        </header>

        <nav className="mb-8 flex flex-wrap gap-2">
          {NAV.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? "border-indigo-500 bg-indigo-500 text-white"
                    : `${panel} ${dark ? "text-white/80" : "text-gray-700"} hover:border-indigo-500/40`
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {children}
      </div>
    </div>
  );
}
