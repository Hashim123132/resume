import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { createClient } from "@supabase/supabase-js";
import { corsHeadersFor, handleOptions } from "./lib/cors";

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") return handleOptions(event);
  if (event.httpMethod !== "DELETE") {
    return { statusCode: 405, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Method not allowed" }) };
  }

  try {
    const authHeader = event.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return { statusCode: 401, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Missing authorization" }) };
    }

    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return { statusCode: 500, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Server config error" }) };
    }

    const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return { statusCode: 401, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Unauthorized" }) };
    }

    const userId = user.id;

    const { data: resumes, error: fetchError } = await supabase
      .from("resumes")
      .select("resume_path, image_path")
      .eq("user_id", userId);

    if (fetchError) {
      return { statusCode: 500, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Failed to fetch resumes" }) };
    }

    const storagePaths: string[] = [];
    for (const r of resumes || []) {
      if (r.resume_path) storagePaths.push(r.resume_path);
      if (r.image_path) storagePaths.push(r.image_path);
    }

    if (storagePaths.length > 0) {
      const { error: storageError } = await supabase.storage
        .from("resumes")
        .remove(storagePaths);

      if (storageError) {
        return { statusCode: 500, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Failed to delete storage files" }) };
      }
    }

    const { error: deleteError } = await supabase
      .from("resumes")
      .delete()
      .eq("user_id", userId);

    if (deleteError) {
      return { statusCode: 500, headers: corsHeadersFor(event), body: JSON.stringify({ error: "Failed to delete resume records" }) };
    }

    return {
      statusCode: 200,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ success: true, deletedStorageFiles: storagePaths.length }),
    };
  } catch (err: any) {
    return {
      statusCode: 500,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: err.message || "Internal error" }),
    };
  }
};

export { handler };
