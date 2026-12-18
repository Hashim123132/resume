import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { supabase } from "./lib/supabaseClient";
import { corsHeadersFor, handleOptions as sharedHandleOptions } from "./lib/cors";
import { isValidUUID, isUserOwnedTempPath, isUserOwnedResumePath } from "./lib/storagePaths";

const handler: Handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  const headers = corsHeadersFor(event);

  if (event.httpMethod === "OPTIONS") {
    return sharedHandleOptions(event);
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  }

  try {
    const authHeader = event.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({ error: "Unauthorized" }),
      };
    }

    const token = authHeader.split(" ")[1];
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData.user) {
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({ error: "Unauthorized" }),
      };
    }
    const userId = userData.user.id;

    let body: any;
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: "Invalid JSON body" }),
      };
    }

    const { resumeId, tempFilePath } = body;

    if (!isValidUUID(resumeId)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: "Invalid resumeId" }),
      };
    }

    if (!isUserOwnedTempPath(tempFilePath, userId)) {
      return {
        statusCode: 403,
        headers,
        body: JSON.stringify({ error: "Invalid or unowned temp file path" }),
      };
    }

    const { data: resume, error: resumeError } = await supabase
      .from("resumes")
      .select("resume_path, user_id")
      .eq("id", resumeId)
      .eq("user_id", userId)
      .single();

    if (resumeError || !resume || resume.user_id !== userId) {
      return {
        statusCode: 404,
        headers,
        body: JSON.stringify({ error: "Resume not found" }),
      };
    }

    const oldPdfPath: string | null = resume.resume_path || null;
    const newPath = `resumes/${userId}/${Date.now()}-resume.pdf`;

    const { error: moveError } = await supabase.storage
      .from("resumes")
      .move(tempFilePath, newPath);

    if (moveError) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: "Failed to move improved resume" }),
      };
    }

    const { error: dbError } = await supabase
      .from("resumes")
      .update({ resume_path: newPath })
      .eq("id", resumeId)
      .eq("user_id", userId);

    if (dbError) {
      // Roll the file back so the user's original resume is untouched.
      await supabase.storage.from("resumes").move(newPath, tempFilePath);
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: "Failed to update resume record" }),
      };
    }

    // Only delete the previous PDF after the new one is fully in place, and
    // only when the stored old path provably belongs to this user (a
    // `temp/`-prefix check alone does not prove ownership). Skip when the old
    // path is the temp source we just moved.
    if (
      oldPdfPath &&
      oldPdfPath !== newPath &&
      isUserOwnedResumePath(oldPdfPath, userId) &&
      !isUserOwnedTempPath(oldPdfPath, userId)
    ) {
      await supabase.storage.from("resumes").remove([oldPdfPath]);
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        newResumePath: newPath,
        message: "Improved resume confirmed and saved.",
      }),
    };
  } catch (err: any) {
    console.error("[confirmResume] failed:", err?.message || err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: "Failed to confirm improved resume" }),
    };
  }
};

export { handler };
