"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle, Loader2, Clock } from "lucide-react";
import { supabase } from "~/lib/supabaseClient";
import { trackEvent } from "~/lib/analytics";

type OrderStatus = "loading" | "pending" | "completed" | "cancelled" | "error" | "timeout";

const POLL_INTERVAL = 3000;
const POLL_TIMEOUT = 60000;

function PaymentStatusContent() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<OrderStatus>("loading");
  const [plan, setPlan] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const purchaseTrackedRef = useRef(false);

  const ref = searchParams.get("ref");
  const cancelled = searchParams.get("status") === "cancelled" || searchParams.get("cancelled") === "true";


  useEffect(() => {
    if (cancelled) {
      setStatus("cancelled");
      return;
    }

    if (!ref) {
      setStatus("error");
      return;
    }

    const startTime = Date.now();

    const poll = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) {
          setStatus("error");
          return;
        }

        const res = await fetch(`/.netlify/functions/check-order-status?reference=${ref}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        const data = await res.json();

        if (data.status === "completed") {
          setPlan(data.plan);
          setStatus("completed");
          if (!purchaseTrackedRef.current && ref) {
            purchaseTrackedRef.current = true;
            trackEvent("purchase", {
              transaction_id: ref,
              value: data.plan === "premium" ? 1499 : 999,
              currency: "PKR",
              plan: data.plan ?? undefined,
            });
          }
          return;
        }

        if (data.status === null) {
          setStatus("pending");
        }

        if (Date.now() - startTime >= POLL_TIMEOUT) {
          setStatus("timeout");
          return;
        }

        setStatus("pending");
      } catch {
        if (Date.now() - startTime >= POLL_TIMEOUT) {
          setStatus("timeout");
        }
      }
    };

    poll();
    timerRef.current = setInterval(poll, POLL_INTERVAL);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [ref, cancelled]);

  if (cancelled || status === "cancelled") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="flex flex-col items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-amber-500/20 flex items-center justify-center">
              <XCircle size={48} className="text-amber-400" />
            </div>
            <h1 className="text-2xl font-bold text-white">Payment Cancelled</h1>
            <p className="text-zinc-400">Your payment was cancelled. No charges were made.</p>
            <Link
              href="/pricing"
              className="mt-6 px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-all"
            >
              Back to Pricing
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (status === "loading" || status === "pending") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="flex flex-col items-center gap-4">
            <Loader2 size={48} className="text-indigo-400 animate-spin" />
            <h1 className="text-2xl font-bold text-white">Verifying your payment</h1>
            <p className="text-zinc-400">Please wait while we confirm your transaction.</p>
          </div>
        </div>
      </div>
    );
  }

  if (status === "completed") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="flex flex-col items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center">
              <CheckCircle2 size={48} className="text-emerald-400" />
            </div>
            <h1 className="text-2xl font-bold text-white">Payment Successful!</h1>
            <p className="text-zinc-400">
              Your {plan === "premium" ? "Premium" : "Pro"} subscription is now active.
            </p>
            <Link
              href="/dashboard"
              className="mt-6 px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-all"
            >
              Go to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (status === "timeout") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="flex flex-col items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-amber-500/20 flex items-center justify-center">
              <Clock size={48} className="text-amber-400" />
            </div>
            <h1 className="text-2xl font-bold text-white">Still confirming your payment</h1>
            <p className="text-zinc-400">
              We're still confirming your payment. Please refresh in a few moments or visit your dashboard.
            </p>
            <Link
              href="/dashboard"
              className="mt-6 px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-all"
            >
              Go to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950">
      <div className="text-center max-w-md mx-auto p-8">
        <div className="flex flex-col items-center gap-4">
          <div className="w-20 h-20 rounded-full bg-red-500/20 flex items-center justify-center">
            <XCircle size={48} className="text-red-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">Something went wrong</h1>
          <p className="text-zinc-400">We couldn't verify your payment. Please contact support.</p>
          <Link
            href="/pricing"
            className="mt-6 px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-all"
          >
            Back to Pricing
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function PaymentStatus() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-zinc-950"><p className="text-zinc-400">Loading...</p></div>}>
      <PaymentStatusContent />
    </Suspense>
  );
}
