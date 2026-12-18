"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { ReactNode } from "react";

const TURNSTILE_SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

export type TurnstileHandle = {
  reset: () => void;
};

type TurnstileProps = {
  action: string;
  siteKey?: string;
  theme?: "light" | "dark";
  onVerify: (token: string) => void;
  onExpire?: () => void;
  onError?: () => void;
  className?: string;
};

type TurnstileWidget = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileWidget;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadTurnstile(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = TURNSTILE_SCRIPT_URL;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        scriptPromise = null;
        reject(new Error("Unable to load CAPTCHA script"));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

function Notice({ theme, children }: { theme: "light" | "dark"; children: ReactNode }) {
  return (
    <p className={`text-xs text-center ${theme === "dark" ? "text-amber-400" : "text-amber-600"}`}>
      {children}
    </p>
  );
}

const Turnstile = forwardRef<TurnstileHandle, TurnstileProps>(function Turnstile(
  {
    action,
    siteKey = TURNSTILE_SITE_KEY,
    theme = "light",
    onVerify,
    onExpire,
    onError,
    className = "",
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const handlersRef = useRef({ onVerify, onExpire, onError });
  handlersRef.current = { onVerify, onExpire, onError };
  const [failed, setFailed] = useState(false);

  useImperativeHandle(ref, () => ({
    reset: () => {
      const widgetId = widgetIdRef.current;
      if (widgetId && window.turnstile) {
        window.turnstile.reset(widgetId);
      }
    },
  }));

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;

    loadTurnstile()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile || widgetIdRef.current) return;
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          action,
          theme,
          callback: (token: string) => handlersRef.current.onVerify(token),
          "error-callback": () => handlersRef.current.onError?.(),
          "expired-callback": () => handlersRef.current.onExpire?.(),
          "timeout-callback": () => handlersRef.current.onExpire?.(),
        });
      })
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
        handlersRef.current.onError?.();
      });

    return () => {
      cancelled = true;
      const widgetId = widgetIdRef.current;
      if (widgetId && window.turnstile) {
        window.turnstile.remove(widgetId);
      }
      widgetIdRef.current = null;
    };
  }, [siteKey, action, theme]);

  if (!siteKey) {
    return (
      <Notice theme={theme}>
        CAPTCHA is unavailable (site key is missing). Please contact support.
      </Notice>
    );
  }

  if (failed) {
    return (
      <Notice theme={theme}>
        Unable to load CAPTCHA. Please refresh the page and try again.
      </Notice>
    );
  }

  return <div ref={containerRef} className={className} />;
});

export default Turnstile;
