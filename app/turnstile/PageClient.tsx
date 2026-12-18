"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Turnstile, { TURNSTILE_SITE_KEY } from "~/components/Turnstile";

// Only actions the app's backends actually expect. An attacker-controlled
// action string must never reach the widget, so anything else is rejected.
const ALLOWED_ACTIONS = ["login", "signup", "password_reset", "otp"] as const;

type NativeMessage = {
  type: "token" | "expired" | "error";
  action: string;
  token?: string;
};

function postToNative(action: string, msg: Omit<NativeMessage, "action">) {
  try {
    const w = window as unknown as {
      ReactNativeWebView?: { postMessage: (data: string) => void };
    };
    w.ReactNativeWebView?.postMessage(JSON.stringify({ ...msg, action }));
  } catch {
    // The page is also viewable in a plain browser; messaging failures there
    // must never break the visible widget.
  }
}

export default function PageClient() {
  const params = useSearchParams();
  const action = params.get("action") ?? "";
  const theme = params.get("theme") === "dark" ? "dark" : "light";
  const [status, setStatus] = useState<"waiting" | "verified" | "expired" | "error">("waiting");

  if (!ALLOWED_ACTIONS.includes(action as (typeof ALLOWED_ACTIONS)[number])) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white p-6 text-center dark:bg-zinc-950">
        <p className="text-sm text-red-600 dark:text-red-400">
          Invalid or missing verification action.
        </p>
      </main>
    );
  }

  if (!TURNSTILE_SITE_KEY) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white p-6 text-center dark:bg-zinc-950">
        <p className="text-sm text-amber-600 dark:text-amber-400">
          Verification is unavailable. Please contact support.
        </p>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-white p-4 dark:bg-zinc-950">
      <Turnstile
        action={action}
        theme={theme}
        onVerify={(token) => {
          setStatus("verified");
          postToNative(action, { type: "token", token });
        }}
        onExpire={() => {
          setStatus("expired");
          postToNative(action, { type: "expired" });
        }}
        onError={() => {
          setStatus("error");
          postToNative(action, { type: "error" });
        }}
      />
      <p className="text-center text-xs text-gray-500 dark:text-zinc-400">
        {status === "verified"
          ? "Verified. Return to the RezLens app."
          : status === "expired"
            ? "Verification expired. Refresh this screen and try again."
            : status === "error"
              ? "Verification failed. Refresh this screen and try again."
              : "Please complete the verification below."}
      </p>
    </main>
  );
}
