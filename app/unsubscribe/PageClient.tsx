"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import MinimalNavbar from "~/components/MinimalNavbar";
import BottomBar from "~/components/BottomBar";

type Status = "processing" | "success" | "error";

const Unsubscribe = () => {
  const { theme } = useTheme();
  const searchParams = useSearchParams();
  const uid = searchParams.get("uid");
  const sig = searchParams.get("sig");
  const [status, setStatus] = useState<Status>("processing");
  const [message, setMessage] = useState("");
  const [warning, setWarning] = useState("");

  useEffect(() => {
    if (!uid || !sig) {
      setStatus("error");
      setMessage("This unsubscribe link is incomplete. Please use the link from your email.");
      return;
    }

    let cancelled = false;

    fetch("/.netlify/functions/marketing-consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid, sig }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (data.consent === false && (res.ok || data.consentSaved === true)) {
          // The withdrawal is recorded on RezLens either way. If the email
          // provider could not be updated in this request, the sync is
          // retried server-side — surface that honestly.
          setStatus("success");
          if (!res.ok) {
            setWarning(
              "Our email provider could not be updated in this request; the unsubscribe is saved and will be retried automatically."
            );
          }
        } else {
          setStatus("error");
          setMessage(data.error || "This unsubscribe link is invalid or has expired.");
        }
      })
      .catch(() => {
        if (cancelled) return;
        setStatus("error");
        setMessage("Something went wrong. Please try again or contact us at contact@rezlens.app.");
      });

    return () => {
      cancelled = true;
    };
  }, [uid, sig]);

  const isDark = theme === "dark";

  return (
    <main
      className={`min-h-screen font-sans flex flex-col transition-colors duration-300 ${
        isDark ? "bg-zinc-950 text-zinc-100" : "bg-gray-100 text-gray-900"
      }`}
    >
      <MinimalNavbar />

      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <section
          className={`w-full max-w-md rounded-xl p-6 sm:p-8 space-y-4 text-center transition-colors duration-300 ${
            isDark
              ? "bg-zinc-900/50 backdrop-blur-xl border border-zinc-800"
              : "bg-white border border-gray-200 text-gray-900"
          }`}
        >
          {status === "processing" && (
            <>
              <Loader2 className="w-8 h-8 mx-auto text-indigo-400 animate-spin" />
              <h1 className={`text-xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>
                Processing your request...
              </h1>
            </>
          )}

          {status === "success" && (
            <>
              <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-400" />
              <h1 className={`text-xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>
                You&apos;ve been unsubscribed
              </h1>
              <p className={`text-sm ${isDark ? "text-zinc-400" : "text-gray-600"}`}>
                You will no longer receive marketing emails from RezLens. You may still receive
                account-related emails such as verification and password reset messages.
              </p>
              {warning && (
                <p className={`text-xs ${isDark ? "text-amber-400" : "text-amber-600"}`}>{warning}</p>
              )}
              <a
                href="/"
                className={`inline-block text-sm underline ${isDark ? "text-indigo-400 hover:text-indigo-300" : "text-indigo-600 hover:text-indigo-800"}`}
              >
                Back to RezLens
              </a>
            </>
          )}

          {status === "error" && (
            <>
              <XCircle className="w-8 h-8 mx-auto text-red-400" />
              <h1 className={`text-xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>
                Unsubscribe failed
              </h1>
              <p className={`text-sm ${isDark ? "text-zinc-400" : "text-gray-600"}`}>{message}</p>
              <p className={`text-xs ${isDark ? "text-zinc-500" : "text-gray-500"}`}>
                You can also unsubscribe anytime from{" "}
                <a
                  href="/settings"
                  className={`underline ${isDark ? "text-indigo-400 hover:text-indigo-300" : "text-indigo-600 hover:text-indigo-800"}`}
                >
                  Settings
                </a>{" "}
                or by contacting us at{" "}
                <a
                  href="mailto:contact@rezlens.app"
                  className={`underline ${isDark ? "text-indigo-400 hover:text-indigo-300" : "text-indigo-600 hover:text-indigo-800"}`}
                >
                  contact@rezlens.app
                </a>
                .
              </p>
            </>
          )}
        </section>
      </div>
      <BottomBar />
    </main>
  );
};

export default Unsubscribe;
