"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "~/lib/supabaseClient";
import MinimalNavbar from "~/components/MinimalNavbar";
import { useTheme } from "next-themes";
import { showSuccess, showError } from "~/lib/toast";
import { Eye, EyeOff, Shield } from "lucide-react";
import BottomBar from "~/components/BottomBar";

const ResetPassword = () => {
    const router = useRouter();
    const { theme } = useTheme();


    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [pageState, setPageState] = useState<"loading" | "mfa" | "ready" | "error">("loading");
    const [mfaCode, setMfaCode] = useState("");
    const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
    const [mfaChallengeId, setMfaChallengeId] = useState<string | null>(null);
    const [mfaVerifying, setMfaVerifying] = useState(false);

    useEffect(() => {
        supabase.auth.getSession().then(async ({ data: { session } }) => {
            if (!session) {
                showError("Invalid or expired reset link. Please request a new one.");
                router.push("/forgot-password");
                return;
            }

            if ((session as any).aal === "aal2") {
                setPageState("ready");
                return;
            }

            try {
                const { data: factorsData, error: factorsError } = await supabase.auth.mfa.listFactors();
                if (factorsError) throw factorsError;

                const totpFactor = factorsData?.totp?.find(f => f.status === "verified");
                if (!totpFactor) {
                    setPageState("ready");
                    return;
                }

                const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
                    factorId: totpFactor.id,
                });
                if (challengeError) throw challengeError;

                setMfaFactorId(totpFactor.id);
                setMfaChallengeId(challengeData.id);
                setPageState("mfa");
            } catch (err: any) {
                setPageState("error");
                setError("Failed to check security settings: " + err.message);
            }
        });
    }, []);

    const handleMfaVerify = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!mfaCode.trim() || mfaCode.length !== 6) {
            setError("Please enter your 6-digit authentication code.");
            return;
        }

        setMfaVerifying(true);
        try {
            const { error: verifyError } = await supabase.auth.mfa.verify({
                factorId: mfaFactorId!,
                challengeId: mfaChallengeId!,
                code: mfaCode,
            });
            if (verifyError) throw verifyError;

            setPageState("ready");
            setMfaCode("");
        } catch (err: any) {
            setError(err.message || "Invalid code. Try again.");
        } finally {
            setMfaVerifying(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!password || !confirmPassword) {
            setError("Please enter both password fields");
            return;
        }

        if (password !== confirmPassword) {
            setError("Passwords do not match");
            return;
        }

        if (password.length < 6) {
            setError("Password must be at least 6 characters long");
            return;
        }

        setLoading(true);
        try {
            const { error } = await supabase.auth.updateUser({
                password: password,
            });

            if (error) throw error;

            showSuccess("Password updated successfully!");
            router.push("/auth");
        } catch (err: any) {
            setError(err.message);
            showError("Error updating password: " + err.message);
        } finally {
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
                            <h1 className="text-2xl font-bold">Reset Password</h1>
                            <p className="text-base text-muted-foreground">
                                {pageState === "mfa"
                                    ? "Verify your identity with your authenticator app."
                                    : "Enter your new password below."}
                            </p>
                        </div>

                        {pageState === "loading" && (
                            <p className="text-sm text-zinc-500 text-center animate-pulse">Loading...</p>
                        )}

                        {pageState === "error" && (
                            <div className="text-center">
                                <p className="text-red-600 text-sm mb-4">{error}</p>
                                <button
                                    onClick={() => router.push("/forgot-password")}
                                    className="text-sm text-indigo-600 underline hover:text-indigo-800"
                                >
                                    Request a new reset link
                                </button>
                            </div>
                        )}

                        {pageState === "mfa" && (
                            <form onSubmit={handleMfaVerify} className="flex flex-col gap-4">
                                <div className="flex justify-center">
                                    <div className="p-3 rounded-full bg-indigo-500/10">
                                        <Shield size={32} className="text-indigo-400" />
                                    </div>
                                </div>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    placeholder="000000"
                                    value={mfaCode}
                                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                                    className={`input-field w-full text-center text-2xl tracking-[0.5em] ${
                                        theme === "dark"
                                            ? "bg-gray-800 border-gray-700 text-gray-100 placeholder-gray-400"
                                            : "bg-white border-gray-300 text-gray-900"
                                    }`}
                                    maxLength={6}
                                    autoFocus
                                />
                                {error && <p className="text-red-600 text-sm">{error}</p>}
                                <button
                                    type="submit"
                                    className="auth-button cursor-pointer"
                                    disabled={mfaVerifying}
                                >
                                    {mfaVerifying ? "Verifying..." : "Verify"}
                                </button>
                            </form>
                        )}

                        {pageState === "ready" && (
                            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                                <div className="relative w-full">
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        placeholder="New Password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className={`input-field w-full pr-10 ${theme === "dark"
                                            ? "bg-gray-800 border-gray-700 text-gray-100 placeholder-gray-400"
                                            : "bg-white border-gray-300 text-gray-900"
                                        }`}
                                        required
                                        minLength={6}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
                                    >
                                        {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                    </button>
                                </div>

                                <div className="relative w-full">
                                    <input
                                        type={showConfirmPassword ? "text" : "password"}
                                        placeholder="Confirm New Password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        className={`input-field w-full pr-10 ${theme === "dark"
                                            ? "bg-gray-800 border-gray-700 text-gray-100 placeholder-gray-400"
                                            : "bg-white border-gray-300 text-gray-900"
                                        }`}
                                        required
                                        minLength={6}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
                                    >
                                        {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                    </button>
                                </div>

                                {error && <p className="text-red-600 text-sm">{error}</p>}

                                <button
                                    type="submit"
                                    className="auth-button cursor-pointer"
                                    disabled={loading}
                                >
                                    {loading ? "Updating..." : "Update Password"}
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
export default ResetPassword;
