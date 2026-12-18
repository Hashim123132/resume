"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "~/lib/supabaseClient";
import { FcGoogle } from "react-icons/fc";
import { useTheme } from "next-themes";
import MinimalNavbar from "~/components/MinimalNavbar";
import { Eye, EyeOff, LogIn, Mail, Lock, UserPlus } from "lucide-react";
import { sanitizeInput, isSafe, MAX_LENGTH } from "~/lib/sanitize";
import { trackEvent } from "~/lib/analytics";
import { showLoading, dismissToast, showSuccess, showError } from "~/lib/toast";
import BottomBar from "~/components/BottomBar";
import AuthSkeleton from "~/components/AuthSkeleton";
import { Button } from "~/components/ui/button";
import Turnstile, { TURNSTILE_SITE_KEY, type TurnstileHandle } from "~/components/Turnstile";

function AuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/dashboard";
  const plan = searchParams.get("plan");
  const redirectTarget = plan ? `${next}?plan=${plan}` : next;

  const { theme } = useTheme();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loadingAction, setLoadingAction] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [emailUnconfirmed, setEmailUnconfirmed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [emailStatus, setEmailStatus] = useState<null | "checking" | "exists" | "not_found">(null);
  const emailTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captchaRef = useRef<TurnstileHandle>(null);

  const isCaptchaError = (err: any) =>
    err?.code === "captcha_failed" || /captcha/i.test(err?.message || "");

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
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setEmailStatus(null);
      return;
    }

    clearTimeout(emailTimer.current);
    setEmailStatus("checking");

    emailTimer.current = setTimeout(async () => {
      try {
        const res = await fetch("/.netlify/functions/check-user", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: trimmed }),
        });
        const data = await res.json();
        setEmailStatus(data.exists ? "exists" : "not_found");
      } catch {
        setEmailStatus(null);
      }
    }, 600);
  }, [email]);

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

  const handleGoogleLogin = async () => {
    try {
      await supabase.auth.signOut();

      const origin = typeof window !== 'undefined' ? window.location.origin : '';

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${origin}/auth`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (error) throw error;
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleLogin = async () => {
    setError(null);
    setEmailUnconfirmed(false);

    if (!isSafe(email)) {
      setError("Email contains invalid characters.");
      return;
    }

    if (!TURNSTILE_SITE_KEY) {
      setError("CAPTCHA is not configured. Please contact support.");
      return;
    }

    if (!captchaToken) {
      setError("Please complete the CAPTCHA verification.");
      return;
    }

    setLoadingAction(true);
    const toastId = showLoading("Logging in...");
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
        options: { captchaToken },
      });
      if (error) {
        if (isCaptchaError(error)) {
          setError("CAPTCHA verification failed or expired. Please verify again.");
        } else if (error.message.includes("email not confirmed")) {
          setEmailUnconfirmed(true);
          setError("Your email is not confirmed yet.");
        } else if (error.message.includes("Invalid login credentials")) {
          try {
            const res = await fetch("/.netlify/functions/check-user", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email }),
            });
            const data = await res.json();
            if (data.exists) {
              setError("Incorrect email or password.");
            } else {
              setError("No account found with this email. Please sign up.");
            }
          } catch {
            setError("Invalid email or password.");
          }
        } else {
          throw error;
        }
      } else {
        dismissToast(toastId);
        showSuccess("Successfully logged in!");
      }
    } catch (err: any) {
      setError(isCaptchaError(err) ? "CAPTCHA verification failed or expired. Please verify again." : err.message);
      dismissToast(toastId);
    } finally {
      setCaptchaToken(null);
      captchaRef.current?.reset();
      setLoadingAction(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!email) return alert("Enter your email first");
    if (!TURNSTILE_SITE_KEY || !captchaToken) {
      return alert("Please complete the CAPTCHA verification first.");
    }
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false, captchaToken },
      });
      if (error) throw error;
      alert("Confirmation email resent! Please check your inbox.");
    } catch (err: any) {
      alert(
        isCaptchaError(err)
          ? "CAPTCHA verification failed or expired. Please try again."
          : "Error resending confirmation email: " + err.message
      );
    } finally {
      setCaptchaToken(null);
      captchaRef.current?.reset();
    }
  };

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

          <div className="space-y-3">
            <div className="relative">
              <Mail className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${theme === "dark" ? "text-zinc-500" : "text-gray-400"}`} />
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(sanitizeInput(e.target.value, MAX_LENGTH.email))}
                className={`w-full rounded-lg pl-10 pr-4 py-2.5 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors ${
                  theme === "dark" ? "bg-zinc-800 border border-zinc-700 text-zinc-100 placeholder-zinc-500" : "bg-white border border-gray-300 text-gray-900 placeholder-gray-400"
                }`}
                maxLength={MAX_LENGTH.email}
              />
            </div>

            {emailStatus === "checking" && (
              <p className="text-xs text-zinc-500 animate-pulse">Checking email...</p>
            )}
            {emailStatus === "not_found" && (
              <p className="text-xs text-amber-400">
                No account found with this email.{" "}
                <button
                  onClick={() => router.push("/signup")}
                  className="underline text-indigo-400 hover:text-indigo-300"
                >
                  Sign up instead?
                </button>
              </p>
            )}

            <div className="relative w-full">
              <Lock className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${theme === "dark" ? "text-zinc-500" : "text-gray-400"}`} />
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(sanitizeInput(e.target.value, MAX_LENGTH.password))}
                className={`w-full rounded-lg pl-10 pr-10 py-2.5 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors ${
                  theme === "dark" ? "bg-zinc-800 border border-zinc-700 text-zinc-100 placeholder-zinc-500" : "bg-white border border-gray-300 text-gray-900 placeholder-gray-400"
                }`}
                maxLength={MAX_LENGTH.password}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className={`absolute right-3 top-1/2 -translate-y-1/2 focus:outline-none ${theme === "dark" ? "text-zinc-500 hover:text-zinc-300" : "text-gray-400 hover:text-gray-600"}`}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          <Link
            href="/forgot-password"
            className={`block text-sm transition-colors self-end text-right ${theme === "dark" ? "text-indigo-400 hover:text-indigo-300" : "text-indigo-600 hover:text-indigo-800"}`}
          >
            Forgot Password?
          </Link>

          {error && (
            <p className={`text-sm text-center ${theme === "dark" ? "text-red-400" : "text-red-600"}`}>{error}</p>
          )}

          {emailUnconfirmed && (
            <button
              className={`text-sm underline cursor-pointer mx-auto block ${theme === "dark" ? "text-indigo-400 hover:text-indigo-300" : "text-indigo-600 hover:text-indigo-800"}`}
              onClick={handleResendConfirmation}
            >
              Resend confirmation email
            </button>
          )}

          {loadingAction ? (
            <Button className="w-full bg-indigo-600 hover:bg-indigo-500 text-white animate-pulse" disabled>
              Processing...
            </Button>
          ) : (
            <div className="space-y-3">
              <Turnstile
                ref={captchaRef}
                action="login"
                theme={theme === "dark" ? "dark" : "light"}
                onVerify={setCaptchaToken}
                onExpire={() => {
                  setCaptchaToken(null);
                  showError("CAPTCHA expired. Please verify again.");
                }}
                onError={() => setCaptchaToken(null)}
                className="flex justify-center"
              />
              <Button
                onClick={handleLogin}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" /> Log In
              </Button>
              <Button
                onClick={() => router.push("/signup")}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4" /> Sign Up
              </Button>
              <Button
                onClick={handleGoogleLogin}
                variant="outline"
                className={`w-full flex items-center justify-center gap-2 ${
                  theme === "dark"
                    ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white"
                    : "border-gray-300 text-gray-700 hover:bg-gray-100"
                }`}
              >
                <FcGoogle className="w-5 h-5" />
                Continue with Google
              </Button>
            </div>
          )}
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
