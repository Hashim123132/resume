"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTheme } from "next-themes";
import { supabase } from "~/lib/supabaseClient";
import BottomBar from "~/components/BottomBar";
import { useUserUsage } from "~/hooks/useUserUsage";
import { showSuccess, showError, showWarning } from "~/lib/toast";
import { Checkbox } from "~/components/ui/checkbox";
import { Mail, ExternalLink, Shield, Zap, Megaphone } from "lucide-react";

const dark = "bg-white/5 border-white/10";
const light = "bg-white border-gray-200";
const sectionCls = (t: string) => `rounded-2xl border p-6 mb-6 ${t === "dark" ? dark : light}`;
const headingCls = (t: string) => `text-lg font-bold mb-4 ${t === "dark" ? "text-white" : "text-gray-900"}`;

export default function Settings() {
  const router = useRouter();
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;
  const t = currentTheme === "dark" ? "dark" : "light";
  const { usage, loading: usageLoading } = useUserUsage();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [consentSaving, setConsentSaving] = useState(false);


  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push("/auth?next=/settings");
        return;
      }
      setUser(session.user);
      setLoading(false);

      fetch("/.netlify/functions/marketing-consent", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
        .then((res) => res.json())
        .then((data) => {
          if (typeof data.consent === "boolean") setMarketingConsent(data.consent);
        })
        .catch(() => {});
    });
  }, [router]);

  const handleMarketingConsentChange = async (checked: boolean) => {
    if (!user || consentSaving) return;
    const previous = marketingConsent;
    setMarketingConsent(checked);
    setConsentSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not signed in");

      const res = await fetch("/.netlify/functions/marketing-consent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ consent: checked }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.consentSaved === true) {
          // Preference IS stored, but the email provider sync failed. Keep
          // the new state (Supabase is the source of truth) and say so.
          showWarning(
            data.error || "Saved, but our email provider could not be updated. Please try again shortly."
          );
          return;
        }
        throw new Error(data.error || "Failed to update preference");
      }

      if (data.brevo?.status === "respected_existing_unsubscribe") {
        showWarning(
          "Your preference is saved, but an earlier unsubscribe in our email provider is still in effect, so marketing emails remain off until that is resolved."
        );
        return;
      }

      showSuccess(
        checked
          ? "You're subscribed to marketing emails. You can unsubscribe anytime."
          : "You've unsubscribed from marketing emails."
      );
    } catch (err: any) {
      setMarketingConsent(previous);
      showError(err.message || "Failed to update preference");
    } finally {
      setConsentSaving(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    router.push("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

const tierName =
  usage?.tier === "premium" ? "Premium" :
  usage?.tier === "pro" ? "Pro" : "Free";
  
  const dailyLimit =
  usage?.tier === "premium" ? 100 :
  usage?.tier === "pro" ? 30 : 3;

  const isDark = t === "dark";

  return (
    <>
      <div className={`h-[calc(100vh-4rem)] flex flex-col overflow-hidden ${isDark ? "bg-black text-white" : "bg-gray-50 text-gray-900"}`}>
          <div className="flex-grow overflow-y-auto custom-scrollbar">
            <div className="absolute inset-0 bg-grid-pattern opacity-10 pointer-events-none" />

            <div className="px-4 lg:px-8 pb-24 lg:pb-12 relative z-10 w-full max-w-4xl mx-auto py-8">
              <h1 className={`text-3xl font-black tracking-tight mb-8 ${isDark ? "text-white" : "text-gray-900"}`}>
                Settings
              </h1>

              <section className={sectionCls(t)}>
                <h2 className={headingCls(t)}>Account</h2>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className={`text-sm ${isDark ? "text-slate-400" : "text-gray-600"}`}>Email</span>
                    <span className={`text-sm font-medium ${isDark ? "text-white" : "text-gray-900"}`}>{user?.email}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={`text-sm ${isDark ? "text-slate-400" : "text-gray-600"}`}>Account ID</span>
                    <span className={`text-sm font-mono ${isDark ? "text-slate-500" : "text-gray-400"}`}>{user?.id?.substring(0, 8)}...</span>
                  </div>
                </div>
              </section>

              <section className={sectionCls(t)}>
                <div className="flex items-center justify-between mb-4">
                  <h2 className={headingCls(t)}>Subscription</h2>
                  <Link href="/pricing" className={`text-sm font-medium flex items-center gap-1 ${isDark ? "text-indigo-400 hover:text-indigo-300" : "text-indigo-600 hover:text-indigo-700"}`}>
                    <ExternalLink size={14} />
                    {usage?.tier === "free" ? "Upgrade" : "Manage"}
                  </Link>
                </div>

                {usageLoading ? (
                  <div className="animate-pulse h-16 bg-gray-200 dark:bg-white/10 rounded-lg" />
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${usage?.tier !== "free" ? "bg-indigo-500/20" : "bg-gray-100 dark:bg-white/10"}`}>
                        <Zap size={20} className={usage?.tier !== "free" ? "text-indigo-500" : "text-gray-400"} />
                      </div>
                      <div>
                        <p className={`font-bold ${isDark ? "text-white" : "text-gray-900"}`}>{tierName} Plan</p>
                        <p className={`text-xs ${isDark ? "text-slate-500" : "text-gray-500"}`}>
                          {usage?.hasApiKey ? "Using custom API key" : `${dailyLimit} credits per day`}
                        </p>
                      </div>
                    </div>

                    {!usage?.hasApiKey && (
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className={isDark ? "text-slate-400" : "text-gray-600"}>Credits used today</span>
                          <span className={isDark ? "text-slate-400" : "text-gray-600"}>
                            {usage?.credits.used ?? 0} / {dailyLimit}
                          </span>
                        </div>
                        <div className={`h-2 rounded-full overflow-hidden ${isDark ? "bg-white/10" : "bg-gray-200"}`}>
                          <div
                            className="h-full bg-indigo-500 rounded-full transition-all"
                            style={{ width: `${Math.max(0, ((usage?.credits.used ?? 0) / dailyLimit) * 100)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <p className={`text-xs ${isDark ? "text-slate-500" : "text-gray-400"}`}>
                      Credits reset daily. To cancel your subscription, contact us at{" "}
                      <a href="mailto:contact@rezlens.app" className="underline text-indigo-400 hover:text-indigo-300">contact@rezlens.app</a>.
                    </p>
                  </div>
                )}
              </section>

              <section className={sectionCls(t)}>
                <h2 className={headingCls(t)}>Security</h2>
                <div className="space-y-3">
                  <Link href="/reset-password" className={`flex items-center justify-between p-3 rounded-lg border transition-colors ${isDark ? "border-white/10 hover:bg-white/5" : "border-gray-200 hover:bg-gray-50"}`}>
                    <div className="flex items-center gap-3">
                      <Shield size={18} className={isDark ? "text-slate-400" : "text-gray-500"} />
                      <span className={`text-sm font-medium ${isDark ? "text-white" : "text-gray-900"}`}>Change Password</span>
                    </div>
                    <ExternalLink size={14} className={isDark ? "text-slate-500" : "text-gray-400"} />
                  </Link>
                </div>
              </section>

              <section className={sectionCls(t)}>
                <h2 className={headingCls(t)}>Email Preferences</h2>
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="marketing-consent"
                    checked={marketingConsent}
                    onCheckedChange={(checked) => handleMarketingConsentChange(checked === true)}
                    disabled={consentSaving}
                    className="mt-1"
                  />
                  <div>
                    <label
                      htmlFor="marketing-consent"
                      className={`text-sm font-medium flex items-center gap-2 ${isDark ? "text-white" : "text-gray-900"}`}
                    >
                      <Megaphone size={14} className={isDark ? "text-slate-400" : "text-gray-500"} />
                      Receive marketing emails
                    </label>
                    <p className={`text-xs mt-1 ${isDark ? "text-slate-400" : "text-gray-500"}`}>
                      Product updates, tips, and occasional promotional emails from RezLens. Account emails
                      (verification, password resets, security notices) are always sent and are not affected
                      by this setting. You can also unsubscribe from the link in any marketing email.
                    </p>
                  </div>
                </div>
              </section>

              <section className={`rounded-2xl border p-6 ${isDark ? "bg-white/5 border-white/10" : "bg-white border-gray-200"}`}>
                <h2 className={headingCls(t)}>Support</h2>
                <div className="space-y-3">
                  <a href="mailto:contact@rezlens.app" className={`flex items-center justify-between p-3 rounded-lg border transition-colors ${isDark ? "border-white/10 hover:bg-white/5" : "border-gray-200 hover:bg-gray-50"}`}>
                    <div className="flex items-center gap-3">
                      <Mail size={18} className={isDark ? "text-slate-400" : "text-gray-500"} />
                      <span className={`text-sm font-medium ${isDark ? "text-white" : "text-gray-900"}`}>Contact Support</span>
                    </div>
                    <ExternalLink size={14} className={isDark ? "text-slate-500" : "text-gray-400"} />
                  </a>
                </div>
              </section>
            </div>
          </div>
          <BottomBar />
      </div>
    </>
  );
}
