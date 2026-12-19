"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "~/lib/supabaseClient";
import { useTheme } from "next-themes";
import MinimalNavbar from "~/components/MinimalNavbar";
import { LogIn } from "lucide-react";
import { trackEvent } from "~/lib/analytics";
import BottomBar from "~/components/BottomBar";
import AuthSkeleton from "~/components/AuthSkeleton";
import { AuthLoginForm } from "~/components/auth";

function AuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/dashboard";
  const plan = searchParams.get("plan");
  const redirectTarget = plan ? `${next}?plan=${plan}` : next;

  const { theme } = useTheme();

  const [user, setUser] = useState<any>(null);
  const [sessionLoading, setSessionLoading] = useState(true);

  const GOOGLE_SIGNUP_WINDOW_MS = 120_000;

  const trackGoogleSignUpIfNew = (u: any) => {
    try {
      if (sessionStorage.getItem("ga_signup_tracked") === "true") return;
      if (u?.app_metadata?.provider !== "google") return;
      const createdAt = Date.parse(u?.created_at ?? "");
      if (!Number.isFinite(createdAt) || Date.now() - createdAt > GOOGLE_SIGNUP_WINDOW_MS) return;
      sessionStorage.setItem("ga_signup_tracked", "true");
      trackEvent("sign_up", { method: "google" });
    } catch {
    }
  };

  useEffect(() => {
    const hashParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.hash.substring(1)) : new URLSearchParams();
    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');

    if (accessToken || refreshToken) {
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    }

    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setSessionLoading(false);
      if (data.session?.user) {
        trackGoogleSignUpIfNew(data.session.user);
        router.push(redirectTarget);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user ?? null);
        if (event === "SIGNED_IN" && session?.user?.email) {
          trackGoogleSignUpIfNew(session.user);
        }
        if (session?.user) router.push(redirectTarget);
      }
    );

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  if (sessionLoading || user) {
    return <AuthSkeleton />;
  }

  return (
    <main className={`min-h-screen font-sans selection:bg-indigo-500/30 flex flex-col transition-colors duration-300 ${theme === "dark" ? "bg-zinc-950 text-zinc-100" : "bg-gray-100 text-gray-900"}`}>
      <MinimalNavbar />

      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <section
          className={`w-full max-w-md rounded-xl p-6 sm:p-8 space-y-5 transition-colors duration-300 ${
            theme === "dark" ? "bg-zinc-900/50 backdrop-blur-xl border border-zinc-800" : "bg-white border border-gray-200 text-gray-900"
          }`}
        >
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="p-3 rounded-full bg-indigo-500/10">
              <LogIn className="w-6 h-6 text-indigo-400" />
            </div>
            <h1 className={`text-2xl font-bold ${theme === "dark" ? "text-white" : "text-gray-900"}`}>Welcome</h1>
            <p className={`text-sm ${theme === "dark" ? "text-zinc-400" : "text-gray-500"}`}>
              Log In or Sign Up to Analyze your Resume
            </p>
          </div>

          <AuthLoginForm
            oauthRedirectPath="/auth"
            onSwitchToSignup={() => router.push("/signup")}
          />
        </section>
      </div>
      <BottomBar />
    </main>
  );
};

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>}>
      <AuthContent />
    </Suspense>
  );
}
