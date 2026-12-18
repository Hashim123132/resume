import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { supabase } from "./lib/supabaseClient";
import { isUserOwnedResumePath } from "./lib/storagePaths";
import { corsHeadersFor, handleOptions } from "./lib/cors";

const MAX_FILE_BYTES = 20 * 1024 * 1024;

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === "OPTIONS") {
    return handleOptions(event);
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  }

  try {
    const authHeader = event.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return {
        statusCode: 401,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Unauthorized" }),
      };
    }

    const token = authHeader.split(" ")[1];
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData.user) {
      return {
        statusCode: 401,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Invalid token" }),
      };
    }

    let body: any;
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return {
        statusCode: 400,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Invalid JSON body" }),
      };
    }

    const { filePath } = body;
    if (!isUserOwnedResumePath(filePath, userData.user.id)) {
      return {
        statusCode: 403,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Invalid file path" }),
      };
    }

    // Verify the object exists, is a real PDF, and is within size limits.
    // Ownership of the path was proven above, so this download is safe
    // under the service-role client.
    const { data: fileData, error: dlError } = await supabase.storage
      .from("resumes")
      .download(filePath);
    if (dlError || !fileData) {
      return {
        statusCode: 404,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "File not found" }),
      };
    }
    const buffer = Buffer.from(await fileData.arrayBuffer());
    if (buffer.length <= 0 || buffer.length > MAX_FILE_BYTES) {
      return {
        statusCode: 400,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Invalid file size" }),
      };
    }
    if (!buffer.subarray(0, 4).equals(Buffer.from("%PDF", "ascii"))) {
      return {
        statusCode: 400,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Invalid file type" }),
      };
    }

    const { error: dbError } = await supabase
      .from("resumes")
      .insert({
        user_id: userData.user.id,
        resume_path: filePath,
        created_at: new Date().toISOString(),
      });

    if (dbError) {
      console.error("[uploadResume] db insert failed:", dbError.message);
      return {
        statusCode: 500,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Upload failed" }),
      };
    }

    return {
      statusCode: 200,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ path: filePath }),
    };
  } catch (err: any) {
    console.error("[uploadResume] unexpected failure:", err?.message || err);
    return {
      statusCode: 500,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: "Upload failed" }),
    };
  }
};

export { handler };
