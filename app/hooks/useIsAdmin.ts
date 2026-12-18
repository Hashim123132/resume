import { useEffect, useState } from "react";
import { supabase } from "~/lib/supabaseClient";

export type AdminStatus = "checking" | "admin" | "none";

/**
 * Resolves whether the signed-in account is on the server-side ADMIN_EMAILS
 * allowlist. Never assumes: the status stays "checking" until the server
 * answers, and every failure maps to "none", so the admin entry can't flash
 * for a regular user.
 */
export function useIsAdmin(user: any) {
  const [status, setStatus] = useState<AdminStatus>("checking");

  useEffect(() => {
    if (!user) {
      setStatus("none");
      return;
    }

    let active = true;
    let runId = 0;
    setStatus("checking");

    const check = async () => {
      const run = ++runId;
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!active || run !== runId) return;
        if (!session?.access_token) {
          setStatus("none");
          return;
        }

        const baseUrl = process.env.NEXT_PUBLIC_API_URL || "/.netlify/functions";
        const response = await fetch(`${baseUrl}/adminCheck`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (!active || run !== runId) return;
        if (!response.ok) {
          setStatus("none");
          return;
        }

        const data = await response.json();
        setStatus(data.admin === true ? "admin" : "none");
      } catch {
        if (active && run === runId) setStatus("none");
      }
    };

    check();

    // The result belongs to the signed-in account, not to this component: on
    // sign-in, sign-out, or token refresh the answer is re-verified, so the
    // entry never lingers from a previous session.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      if (active) check();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [user]);

  return status;
}
