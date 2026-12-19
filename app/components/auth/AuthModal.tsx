"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { CheckCircle2, LogIn, UserPlus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { AuthLoginForm } from "./AuthLoginForm";
import { AuthSignupForm } from "./AuthSignupForm";

type AuthMode = "login" | "signup";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  /** Called after a successful password login (or when an existing session is confirmed). */
  onAuthenticated: () => void;
  /** Called immediately before Google OAuth leaves the page. */
  onBeforeOAuth?: () => void;
}

/**
 * In-builder authentication modal. Reuses the exact Login and Sign Up forms
 * from /auth and /signup so there is a single authentication implementation.
 */
export function AuthModal({ open, onClose, onAuthenticated, onBeforeOAuth }: AuthModalProps) {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [mode, setMode] = useState<AuthMode>("login");
  const [signupComplete, setSignupComplete] = useState(false);

  // Every fresh open starts on the Log In experience.
  useEffect(() => {
    if (open) {
      setMode("login");
      setSignupComplete(false);
    }
  }, [open]);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent
        className={`sm:max-w-md max-h-[90vh] overflow-y-auto ${
          isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-gray-200 text-gray-900"
        }`}
      >
        <DialogHeader className="text-center sm:text-center">
          <div className="mx-auto p-3 rounded-full bg-indigo-500/10">
            {signupComplete ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
            ) : mode === "login" ? (
              <LogIn className="w-6 h-6 text-indigo-400" />
            ) : (
              <UserPlus className="w-6 h-6 text-indigo-400" />
            )}
          </div>
          <DialogTitle className={`text-2xl font-bold text-center ${isDark ? "text-white" : "text-gray-900"}`}>
            {signupComplete
              ? "Check your email"
              : mode === "login"
                ? "Sign in to continue"
                : "Create your account"}
          </DialogTitle>
          <DialogDescription className={`text-sm text-center ${isDark ? "text-zinc-400" : "text-gray-500"}`}>
            {signupComplete
              ? "We sent a confirmation link to your email. Verify your account, then sign in to continue where you left off."
              : "AI Auto-Improve is available to signed-in users. Your resume stays exactly as you left it."}
          </DialogDescription>
        </DialogHeader>

        {signupComplete ? (
          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setSignupComplete(false);
                setMode("login");
              }}
              className="w-full py-3 rounded-xl font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition-all"
            >
              Go to Log In
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`w-full py-3 rounded-xl font-bold transition-all ${
                isDark ? "bg-white/10 hover:bg-white/20 text-white" : "bg-gray-100 hover:bg-gray-200 text-gray-900"
              }`}
            >
              Continue editing
            </button>
          </div>
        ) : mode === "login" ? (
          <AuthLoginForm
            oauthRedirectPath="/resume-builder"
            onBeforeOAuth={onBeforeOAuth}
            onAuthenticated={onAuthenticated}
            onSwitchToSignup={() => setMode("signup")}
          />
        ) : (
        <AuthSignupForm
          emailRedirectTo="https://rezlens.app/resume-builder"
          onSuccess={() => setSignupComplete(true)}
          onSwitchToLogin={() => setMode("login")}
        />
        )}
      </DialogContent>
    </Dialog>
  );
}
