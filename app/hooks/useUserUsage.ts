import { useState, useEffect } from "react";

// Relative URLs for Netlify functions

export interface UserUsage {
  tier: "free" | "pro" | "premium";
  hasApiKey: boolean;
  credits: {
    used: number;
    total: number;
    remaining: number;
    percentRemaining: number;
  };
}

export function useUserUsage() {
  const [usage, setUsage] = useState<UserUsage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUsage = async () => {
    try {
      setLoading(true);
      const supabase = (await import("~/lib/supabaseClient")).supabase;
      const { data: { session } } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setError("Not authenticated");
        setLoading(false);
        return;
      }
      // API URL - use production API in local dev if not configured
      const baseUrl =
        process.env.NEXT_PUBLIC_API_URL || "/.netlify/functions";

      const response = await fetch(`${baseUrl}/usage`, {
        headers: {
          "Authorization": `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to fetch usage");
      }

      const data = await response.json();
      setUsage(data.usage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsage();

    // Refresh when window gains focus (e.g., when navigating back)
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchUsage();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  return { usage, loading, error, refetch: fetchUsage };
}
