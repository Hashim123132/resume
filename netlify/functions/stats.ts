import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { createClient } from "@supabase/supabase-js";
import { corsHeadersFor, handleOptions } from "./lib/cors";

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false },
});

async function getTotalUsers(): Promise<number | null> {
  try {
    let total = 0;
    let page = 1;
    const perPage = 1000;

    while (true) {
      const { data, error } = await supabase.auth.admin.listUsers({
        page,
        perPage,
      });

      if (error) return null;

      const users = data?.users ?? [];
      total += users.length;

      if (users.length < perPage) {
        break;
      }

      page += 1;
    }

    return total;
  } catch (err) {
    return null;
  }
}

async function getTotalAnalyses(): Promise<number | null> {
  try {
    const { count, error } = await supabase
      .from("resumes")
      .select("id", { count: "exact", head: true });

    if (error) return null;

    return count ?? 0;
  } catch (err) {
    return null;
  }
}

async function getAvgDurationMs(): Promise<number | null> {
  try {
    const { data, error } = await supabase
      .from("resumes")
      .select("duration_ms")
      .not("duration_ms", "is", null);

    if (error) return null;

    const durations: number[] = (data ?? [])
      .map((row: any) => row.duration_ms)
      .filter((d: number) => typeof d === "number" && d > 0);

    if (durations.length === 0) return null;

    return Math.round(
      durations.reduce((sum: number, d: number) => sum + d, 0) / durations.length
    );
  } catch (err) {
    return null;
  }
}

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") {
    return handleOptions(event);
  }

  if (event.httpMethod !== "GET") {
    return {
      statusCode: 405,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  }

  try {
    const [users, analyses, avgDurationMs] = await Promise.all([
      getTotalUsers(),
      getTotalAnalyses(),
      getAvgDurationMs(),
    ]);

    return {
      statusCode: 200,
      headers: corsHeadersFor(event),
      body: JSON.stringify({
        users,
        analyses,
        avgDurationMs,
      }),
    };
  } catch (err: any) {
    return {
      statusCode: 500,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: err.message || "Failed to fetch stats" }),
    };
  }
};

export { handler };