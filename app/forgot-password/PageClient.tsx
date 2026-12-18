"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "~/lib/supabaseClient";
import MinimalNavbar from "~/components/MinimalNavbar";
import { useTheme } from "next-themes";
import { showSuccess, showError } from "~/lib/toast";
import BottomBar from "~/components/BottomBar";
import Turnstile, { TURNSTILE_SITE_KEY, type TurnstileHandle } from "~/components/Turnstile";

const ForgotPassword = () => {
    const router = useRouter();
    const { theme } = useTheme();


    const [email, setEmail] = useState("");
    const [loading, setLoading] = useState(false);
    const [emailSent, setEmailSent] = useState(false);
    const [captchaToken, setCaptchaToken] = useState<string | null>(null);
    const captchaRef = useRef<TurnstileHandle>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!email) {
            showError("Please enter your email address");
            return;
        }

        if (!TURNSTILE_SITE_KEY) {
            showError("CAPTCHA is not configured. Please contact support.");
            return;
        }

        if (!captchaToken) {
            showError("Please complete the CAPTCHA verification.");
            return;
        }

        setLoading(true);
        try {
            const origin = typeof window !== 'undefined' ? window.location.origin : '';
            const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: `${origin}/reset-password`,
                captchaToken,
            });
            if (error) throw error;

            setEmailSent(true);
            showSuccess("Password reset email sent! Check your inbox.");
        } catch (err: any) {
            if (err.message?.toLowerCase().includes("rate limit") || err.status === 429) {
                showError("Too many attempts. Please wait a few minutes before trying again.");
            } else if (err.code === "captcha_failed" || /captcha/i.test(err.message || "")) {
                showError("CAPTCHA verification failed or expired. Please try again.");
            } else {
                showError(err.message);
            }
        } finally {
            setCaptchaToken(null);
            captchaRef.current?.reset();
            setLoading(false);
        }
    };

    return (
        <main
            className={`relative min-h-screen flex flex-col transition-colors duration-300 bg-line-pattern
      ${theme === "dark" ? "bg-black" : "bg-gray-100"}`}
        >
            <MinimalNavbar />

            <div className="flex flex-1 items-center justify-center">
                <div className="gradient-border shadow-lg">
                    <section
                        className={`flex flex-col gap-6 rounded-2xl p-10 w-96 transition-colors duration-300
            ${theme === "dark" ? "bg-gray-900 text-gray-100" : "bg-white text-gray-900"}`}
                    >
                        <div className="flex flex-col items-center gap-2 text-center">
                            <h1 className="text-2xl font-bold">Forgot Password</h1>
                            <p className="text-base text-muted-foreground">
                                Enter your email address and we'll send you a link to reset your password.
                            </p>
                        </div>

                        {emailSent ? (
                            <div className="flex flex-col gap-4 text-center">
                                <div className="p-4 rounded-lg bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200">
                                    <p className="text-sm">
                                        We've sent a password reset link to <strong>{email}</strong>
                                    </p>
                                </div>
                                <p className="text-sm text-muted-foreground">
                                    Please check your inbox and follow the instructions to reset your password.
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    Didn't receive it? You can request another email in a few minutes.
                                </p>
                                <button
                                    className="auth-button cursor-pointer"
                                    onClick={() => router.push("/auth")}
                                >
                                    Back to Sign In
                                </button>
                            </div>
                        ) : (
                            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                                <input
                                    type="email"
                                    placeholder="Email Address"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className={`input-field ${theme === "dark"
                                        ? "bg-gray-800 border-gray-700 text-gray-100 placeholder-gray-400"
                                        : "bg-white border-gray-300 text-gray-900"
                                        }`}
                                    required
                                />

                                <Turnstile
                                    ref={captchaRef}
                                    action="password_reset"
                                    theme={theme === "dark" ? "dark" : "light"}
                                    onVerify={setCaptchaToken}
                                    onExpire={() => {
                                        setCaptchaToken(null);
                                        showError("CAPTCHA expired. Please verify again.");
                                    }}
                                    onError={() => setCaptchaToken(null)}
                                    className="flex justify-center"
                                />

                                <button
                                    type="submit"
                                    className="auth-button cursor-pointer"
                                    disabled={loading}
                                >
                                    {loading ? "Sending..." : "Send Reset Link"}
                                </button>

                                <button
                                    type="button"
                                    className="text-sm text-indigo-600 underline hover:text-indigo-800"
                                    onClick={() => router.push("/auth")}
                                >
                                    Back to Sign In
                                </button>
                            </form>
                        )}
                    </section>
                </div>
            </div>
        <BottomBar />
        </main>
    );
};
export default ForgotPassword;
