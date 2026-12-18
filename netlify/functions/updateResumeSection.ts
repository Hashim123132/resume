import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { supabase } from "./lib/supabaseClient";
import { isValidUUID } from "./lib/storagePaths";
import { corsHeadersFor, handleOptions } from "./lib/cors";

const ALLOWED_SECTIONS = new Set([
  "ATS",
  "toneAndStyle",
  "content",
  "structure",
  "skills",
  "spatialAnalysis",
  "overallScore",
]);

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
        body: JSON.stringify({ error: "Unauthorized" }),
      };
    }

    const { resumeId, section, data: newSectionData } = JSON.parse(event.body || "{}");

    if (!isValidUUID(resumeId) || !section || !newSectionData) {
      return {
        statusCode: 400,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Missing required fields" }),
      };
    }

    if (typeof section !== "string" || !ALLOWED_SECTIONS.has(section)) {
      return {
        statusCode: 400,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Invalid section" }),
      };
    }

    const { data: resume, error } = await supabase
      .from("resumes")
      .select("feedback, user_id")
      .eq("id", resumeId)
      .eq("user_id", userData.user.id)
      .single();

    if (error || !resume || resume.user_id !== userData.user.id) {
      return {
        statusCode: 404,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Resume not found" }),
      };
    }

    const updatedFeedback = {
      ...(resume.feedback as any),
      [section]: newSectionData,
    };

    const { error: updateError } = await supabase
      .from("resumes")
      .update({ feedback: updatedFeedback })
      .eq("id", resumeId)
      .eq("user_id", userData.user.id);

    if (updateError) throw updateError;

    return {
      statusCode: 200,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ success: true, message: "Section updated successfully" }),
    };
  } catch (err: any) {
    console.error("[updateResumeSection] failed:", err?.message || err);
    return {
      statusCode: 500,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: "Failed to update section" }),
    };
  }
};

export { handler };
