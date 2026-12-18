"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import MinimalNavbar from "~/components/MinimalNavbar";
import { useTheme } from "next-themes";
import { showSuccess, showError } from "~/lib/toast";
import { Eye, EyeOff, UserPlus, User, Mail, Lock } from "lucide-react";
import { sanitizeInput, isSafe, MAX_LENGTH } from "~/lib/sanitize";
import { trackEvent } from "~/lib/analytics";
import BottomBar from "~/components/BottomBar";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import Turnstile, { TURNSTILE_SITE_KEY, type TurnstileHandle } from "~/components/Turnstile";

const Signup = () => {
  const router = useRouter();
  const { theme } = useTheme();


  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [emailStatus, setEmailStatus] = useState<null | "checking" | "registered" | "available">(null);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const emailTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captchaRef = useRef<TurnstileHandle>(null);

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
        setEmailStatus(data.exists ? "registered" : "available");
      } catch {
        setEmailStatus(null);
      }
    }, 600);
  }, [email]);

  const validatePassword = (password: string): string | null => {
    if (password.length < 8) {
      return "Password must be at least 8 characters long";
    }
    if (!/[A-Z]/.test(password)) {
      return "Password must contain at least one uppercase letter";
    }
    if (!/[a-z]/.test(password)) {
      return "Password must contain at least one lowercase letter";
    }
    if (!/[0-9]/.test(password)) {
      return "Password must contain at least one number";
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      return "Password must contain at least one special character (!@#$%^&* etc.)";
    }
    return null;
  };

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const handleSignup = async () => {
    setError(null);

    const sanitizedFirstName = sanitizeInput(firstName, MAX_LENGTH.name);
    const sanitizedLastName = sanitizeInput(lastName, MAX_LENGTH.name);
    const sanitizedEmail = sanitizeInput(email, MAX_LENGTH.email);
    const sanitizedPassword = sanitizeInput(password, MAX_LENGTH.password);
    const sanitizedConfirm = sanitizeInput(confirmPassword, MAX_LENGTH.password);

    if (!sanitizedFirstName.trim() || !sanitizedLastName.trim()) {
      setError("Please enter your first and last name.");
      return;
    }

    if (!isSafe(firstName) || !isSafe(lastName)) {
      setError("Names contain invalid characters.");
      return;
    }

    if (!isSafe(email)) {
      setError("Email contains invalid characters.");
      return;
    }

    if (!sanitizedEmail.trim()) {
      setError("Please enter your email address.");
      return;
    }
    if (!validateEmail(sanitizedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!sanitizedPassword) {
      setError("Please enter a password.");
      return;
    }

    setFirstName(sanitizedFirstName);
    setLastName(sanitizedLastName);
    setEmail(sanitizedEmail);
    setPassword(sanitizedPassword);
    setConfirmPassword(sanitizedConfirm);

    const passwordError = validatePassword(sanitizedPassword);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    if (sanitizedPassword !== sanitizedConfirm) {
      setError("Passwords do not match.");
      return;
    }

    if (!agreedToTerms) {
      setError("You must agree to the Privacy Policy and Terms of Service.");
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

    setLoading(true);
    try {
      const res = await fetch("/api/signup-guard", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: sanitizedEmail,
          password: sanitizedPassword,
          marketingConsent,
          options: {
            data: {
              first_name: sanitizedFirstName,
              last_name: sanitizedLastName,
              beta: true,
            },
            emailRedirectTo: "https://rezlens.app/auth",
            captchaToken,
          },
        }),
      });

      const result = await res.json();

      if (!res.ok) throw new Error(result.error);

      trackEvent("sign_up", { method: "email" });
      showSuccess("Signup successful! Please check your email to verify your account before signing in.");
      router.push("/auth");
    } catch (err: any) {
      const message =
        err.code === "captcha_failed" || /captcha/i.test(err.message || "")
          ? "CAPTCHA verification failed or expired. Please try again."
          : err.message;
      setError(message);
      showError(message);
    } finally {
      setCaptchaToken(null);
      captchaRef.current?.reset();
      setLoading(false);
    }
  };

  const getPasswordStrength = (password: string): { label: string; color: string } => {
    if (!password) return { label: "", color: "" };

    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) score++;

    switch (score) {
      case 0:
      case 1:
        return { label: "Weak", color: "text-red-400" };
      case 2:
      case 3:
        return { label: "Medium", color: "text-yellow-400" };
      case 4:
      case 5:
        return { label: "Strong", color: "text-green-400" };
      default:
        return { label: "", color: "" };
    }
  };

  const passwordStrength = getPasswordStrength(password);

  return (
    <main className={`min-h-screen font-sans selection:bg-indigo-500/30 flex flex-col transition-colors duration-300 ${theme === "dark" ? "bg-zinc-950 text-zinc-100" : "bg-gray-100 text-gray-900"}`}>
      <MinimalNavbar />

      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <section
          className={`w-full max-w-md rounded-xl p-6 sm:p-8 space-y-4 transition-colors duration-300 ${
            theme === "dark" ? "bg-zinc-900/50 backdrop-blur-xl border border-zinc-800" : "bg-white border border-gray-200 text-gray-900"
          }`}
        >
          <div className="flex flex-col items-center gap-3 mb-2">
            <div className="p-3 rounded-full bg-indigo-500/10">
              <UserPlus className="w-6 h-6 text-indigo-400" />
            </div>
            <h1 className={`text-2xl font-bold text-center ${theme === "dark" ? "text-white" : "text-gray-900"}`}>Create Account</h1>
          </div>

          <div className="space-y-3">
            <div className="relative">
              <User className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${theme === "dark" ? "text-zinc-500" : "text-gray-400"}`} />
              <input
                type="text"
                placeholder="First Name"
                value={firstName}
                onChange={(e) => setFirstName(sanitizeInput(e.target.value, MAX_LENGTH.name))}
                className={`w-full rounded-lg pl-10 pr-4 py-2.5 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors ${
                  theme === "dark" ? "bg-zinc-800 border border-zinc-700 text-zinc-100 placeholder-zinc-500" : "bg-white border border-gray-300 text-gray-900 placeholder-gray-400"
                }`}
                maxLength={MAX_LENGTH.name}
              />
            </div>
            <div className="relative">
              <User className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${theme === "dark" ? "text-zinc-500" : "text-gray-400"}`} />
              <input
                type="text"
                placeholder="Last Name"
                value={lastName}
                onChange={(e) => setLastName(sanitizeInput(e.target.value, MAX_LENGTH.name))}
                className={`w-full rounded-lg pl-10 pr-4 py-2.5 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors ${
                  theme === "dark" ? "bg-zinc-800 border border-zinc-700 text-zinc-100 placeholder-zinc-500" : "bg-white border border-gray-300 text-gray-900 placeholder-gray-400"
                }`}
                maxLength={MAX_LENGTH.name}
              />
            </div>
            <div className="relative">
              <Mail className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${theme === "dark" ? "text-zinc-500" : "text-gray-400"}`} />
              <input
                type="email"
                placeholder="Email Address"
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
            {emailStatus === "registered" && (
              <p className="text-xs text-amber-400">
                This email is already registered.{" "}
                <button
                  onClick={() => router.push("/auth")}
                  className="underline text-indigo-400 hover:text-indigo-300"
                >
                  Sign in instead?
                </button>
              </p>
            )}
            {emailStatus === "available" && (
              <p className="text-xs text-emerald-400">Email is available</p>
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

            {password && (
              <p className={`text-sm ${theme === "dark" ? "text-zinc-400" : "text-gray-500"}`}>
                Password strength:{" "}
                <span className={passwordStrength.color}>{passwordStrength.label}</span>
              </p>
            )}

            <div className={`text-xs ${theme === "dark" ? "text-zinc-500" : "text-gray-500"} space-y-1`}>
              <p>Password must have:</p>
              <ul className="list-disc list-inside pl-2 space-y-0.5">
                <li className={password.length >= 8 ? "text-green-500" : ""}>At least 8 characters</li>
                <li className={/[A-Z]/.test(password) ? "text-green-500" : ""}>One uppercase letter</li>
                <li className={/[a-z]/.test(password) ? "text-green-500" : ""}>One lowercase letter</li>
                <li className={/[0-9]/.test(password) ? "text-green-500" : ""}>One number</li>
                <li className={/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password) ? "text-green-500" : ""}>One special character</li>
              </ul>
            </div>

            <div className="relative w-full">
              <Lock className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${theme === "dark" ? "text-zinc-500" : "text-gray-400"}`} />
              <input
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Confirm Password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(sanitizeInput(e.target.value, MAX_LENGTH.password))}
                className={`w-full rounded-lg pl-10 pr-10 py-2.5 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors ${
                  theme === "dark" ? "bg-zinc-800 border border-zinc-700 text-zinc-100 placeholder-zinc-500" : "bg-white border border-gray-300 text-gray-900 placeholder-gray-400"
                }`}
                maxLength={MAX_LENGTH.password}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className={`absolute right-3 top-1/2 -translate-y-1/2 focus:outline-none ${theme === "dark" ? "text-zinc-500 hover:text-zinc-300" : "text-gray-400 hover:text-gray-600"}`}
              >
                {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Checkbox
              id="agree-terms"
              checked={agreedToTerms}
              onCheckedChange={(checked) => setAgreedToTerms(checked === true)}
              className="mt-1"
            />
            <label htmlFor="agree-terms" className={`text-sm ${theme === "dark" ? "text-zinc-400" : "text-gray-600"}`}>
              I agree to the{" "}
              <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="underline text-indigo-400 hover:text-indigo-300">
                Privacy Policy
              </a>{" "}
              and{" "}
              <a href="/terms-of-service" target="_blank" rel="noopener noreferrer" className="underline text-indigo-400 hover:text-indigo-300">
                Terms of Service
              </a>
            </label>
          </div>

          <div className="flex items-start gap-3">
            <Checkbox
              id="marketing-consent"
              checked={marketingConsent}
              onCheckedChange={(checked) => setMarketingConsent(checked === true)}
              className="mt-1"
            />
            <label htmlFor="marketing-consent" className={`text-sm ${theme === "dark" ? "text-zinc-400" : "text-gray-600"}`}>
              I agree to receive product updates, tips, and occasional promotional emails from RezLens. Optional &mdash; you can
              unsubscribe at any time, and account-related emails are always sent regardless.
            </label>
          </div>

          {error && (
            <p className={`text-sm text-center ${theme === "dark" ? "text-red-400" : "text-red-600"}`}>{error}</p>
          )}

          <Turnstile
            ref={captchaRef}
            action="signup"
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
            onClick={handleSignup}
            disabled={loading || emailStatus === "registered" || !agreedToTerms}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center gap-2"
          >
            {loading ? "Signing up..." : <><UserPlus className="w-4 h-4" /> Sign Up</>}
          </Button>

          <p className={`text-sm text-center ${theme === "dark" ? "text-zinc-400" : "text-gray-600"}`}>
            Already have an account?{" "}
            <button
              className={`underline cursor-pointer ${theme === "dark" ? "text-indigo-400 hover:text-indigo-300" : "text-indigo-600 hover:text-indigo-800"}`}
              onClick={() => router.push("/auth")}
            >
              Log In
            </button>
          </p>
        </section>
      </div>
      <BottomBar />
    </main>
  );
};
export default Signup;
