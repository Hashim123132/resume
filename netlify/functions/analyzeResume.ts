import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions";
import { supabase } from "./lib/supabaseClient";
import { loadUserApiKey } from "./lib/apiKeyStorage";
import { resolveTier } from "./lib/access";
import { aiCostController, DispatchNotStartedError } from "./lib/aiCostController";
import { consumeIndividualDailyQuota, nextDailyReset } from "./lib/individualDailyQuota";
import { prepareInstructions } from "./lib/prepareInstructions";
import Groq from "groq-sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { corsHeadersFor, handleOptions } from "./lib/cors";
import { maybeSendAfsAnalysisEmail } from "./lib/afsTrigger";
import { isUserOwnedResumePath } from "./lib/storagePaths";
import { withGroqFallback } from "./lib/groqFallback";
import pdfParse from "pdf-parse";

const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB, matches mobile client limit
const MAX_TEXT_FIELD_LENGTH = 10000;

async function downloadOwnedFile(
  filePath: unknown,
  userId: string,
  magic: Buffer
): Promise<Buffer | null> {
  if (!isUserOwnedResumePath(filePath, userId)) return null;
  const { data, error } = await supabase.storage.from("resumes").download(filePath);
  if (error || !data) return null;
  const buffer = Buffer.from(await data.arrayBuffer());
  if (buffer.length === 0 || buffer.length > MAX_FILE_BYTES) return null;
  if (!buffer.subarray(0, magic.length).equals(magic)) return null;
  return buffer;
}

async function analyzeWithAI(
  prompt: string,
  provider: string,
  imageBuffer: Buffer | null,
  customApiKey?: string,
  customProvider?: string,
  isPlatformFunded = true
): Promise<{ content: string; inputTokens: number; outputTokens: number }> {
  const effectiveProvider = customApiKey && customProvider ? customProvider : provider;

  if (effectiveProvider === "gemini") {
    const apiKey = customApiKey || (process.env.GEMINI_API_KEY || "").trim();
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

    const parts: any[] = [{ text: prompt }];
    if (imageBuffer) {
      parts.push({
        inlineData: {
          data: imageBuffer.toString("base64"),
          mimeType: "image/png",
        },
      });
    }

    const result = await model.generateContent(parts);
    const response = await result.response;

    const usageMetadata = (response as any).usageMetadata;
    const inputTokens = usageMetadata?.promptTokenCount || aiCostController.estimateTokens(prompt);
    const outputTokens = usageMetadata?.candidatesTokenCount || Math.ceil(response.text().length / 4);

    return {
      content: response.text(),
      inputTokens,
      outputTokens
    };
  } else if (effectiveProvider === "openai") {
    const apiKey = customApiKey || process.env.OPENAI_API_KEY;
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
      }),
    });

    const data: any = await response.json();
    if (!response.ok) throw new Error(data.error?.message || "OpenAI API error");

    return {
      content: data.choices?.[0]?.message?.content ?? "{}",
      inputTokens: data.usage?.prompt_tokens || aiCostController.estimateTokens(prompt),
      outputTokens: data.usage?.completion_tokens || Math.ceil((data.choices?.[0]?.message?.content || "").length / 4),
    };
  } else if (effectiveProvider === "anthropic") {
    const apiKey = customApiKey || "";
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-3-haiku-20240307",
        max_tokens: 4096,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    const data: any = await response.json();
    if (!response.ok) throw new Error(data.error?.message || "Anthropic API error");

    return {
      content: data.content?.[0]?.text || "{}",
      inputTokens: data.usage?.input_tokens || aiCostController.estimateTokens(prompt),
      outputTokens: data.usage?.output_tokens || Math.ceil((data.content?.[0]?.text || "").length / 4),
    };
  } else {
    const funding = isPlatformFunded
      ? { fundingSource: "platform" as const }
      : { fundingSource: "user" as const, userApiKey: customApiKey || "" };
    const response = await withGroqFallback(funding, (apiKey) => {
      const groq = new Groq({ apiKey });
      return groq.chat.completions.create({
        model: "openai/gpt-oss-20b",
        messages: [{ role: "user", content: prompt }],
      });
    });

    const usage = response.usage;
    const inputTokens = usage?.prompt_tokens || aiCostController.estimateTokens(prompt);
    const outputTokens = usage?.completion_tokens || Math.ceil((response.choices?.[0]?.message?.content || "").length / 4);

    return {
      content: response.choices?.[0]?.message?.content ?? "{}",
      inputTokens,
      outputTokens
    };
  }
}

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

    const user_id = userData.user.id;

    const customKey = await loadUserApiKey(supabase, user_id);

    const hasCustomKey = !!customKey;

    // Check user's credits before processing (skip if custom API key is set)
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // Get or create rate limit record
    let { data: rateLimit, error: rateLimitError } = await supabase
      .from("rate_limits")
      .select("*")
      .eq("user_id", user_id)
      .single();

    if (rateLimitError && rateLimitError.code !== "PGRST116") {
      throw rateLimitError;
    }

    if (!rateLimit) {
      // Create new rate limit record
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const { data: newRateLimit, error: insertError } = await supabase
        .from("rate_limits")
        .insert({
          user_id: user_id,
          day_count: 0,
          day_reset: tomorrow.toISOString(),
          hour_count: 0,
          minute_count: 0,
        })
        .select()
        .single();

      if (insertError) {
        // Two first-time requests can both see no row and race to insert.
        // The loser re-reads the row the winner created instead of failing.
        if (insertError.code !== "23505") throw insertError;

        const { data: existingRateLimit, error: refetchError } = await supabase
          .from("rate_limits")
          .select("*")
          .eq("user_id", user_id)
          .single();

        if (refetchError) throw refetchError;
        rateLimit = existingRateLimit;
      } else {
        rateLimit = newRateLimit;
      }
    } else {
      // Reset only if the row is still expired. The conditional update avoids
      // wiping an increment another request made after the calendar rollover.
      const dayReset = new Date(rateLimit.day_reset);
      if (now >= dayReset) {
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const { error: updateError } = await supabase
          .from("rate_limits")
          .update({
            day_count: 0,
            day_reset: tomorrow.toISOString(),
          })
          .eq("user_id", user_id)
          .lte("day_reset", now.toISOString());

        if (updateError) throw updateError;

        const { data: refreshedRateLimit, error: refreshError } = await supabase
          .from("rate_limits")
          .select("*")
          .eq("user_id", user_id)
          .single();

        if (refreshError) throw refreshError;
        rateLimit = refreshedRateLimit;
      }
    }

    const tier = await resolveTier(supabase, user_id, rateLimit?.tier || "free");
    const dailyLimit = tier === "premium" ? 100 : tier === "pro" ? 30 : 3;
    const dayResetMs = rateLimit?.day_reset ? new Date(rateLimit.day_reset).getTime() : 0;
    const dayCount = !dayResetMs || dayResetMs <= now.getTime() ? 0 : (rateLimit?.day_count || 0);
    if (!hasCustomKey && dayCount >= dailyLimit) {
      return {
        statusCode: 429,
        headers: corsHeadersFor(event),
        body: JSON.stringify({
          error: "Daily credit limit reached",
          message: `You have used all ${dailyLimit} credits for today. Credits reset daily.`,
          creditsUsed: dayCount,
          dailyLimit,
        }),
      };
    }
    // This fast pre-check keeps the existing credit messaging contract. The
    // authoritative enforcement is the atomic guard below, which additionally
    // covers admin allowance overrides and the monthly window.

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
    const {
      resumeFilePath,
      imageFilePath,
      job_title = "",
      job_description = "",
      provider = "groq",
    } = body;

    const safeJobTitle = typeof job_title === "string" ? job_title.slice(0, MAX_TEXT_FIELD_LENGTH) : "";
    const safeJobDescription =
      typeof job_description === "string" ? job_description.slice(0, MAX_TEXT_FIELD_LENGTH) : "";
    const safeProvider = provider === "gemini" ? "gemini" : "groq";

    if (!isUserOwnedResumePath(resumeFilePath, user_id)) {
      return {
        statusCode: 400,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Missing or invalid resume" }),
      };
    }

    if (!hasCustomKey && safeProvider === "gemini" && !process.env.GEMINI_API_KEY) {
      return {
        statusCode: 500,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Analysis service is temporarily unavailable" }),
      };
    }

    // PDF magic bytes (%PDF) — rejects non-PDF content at the server.
    const pdfBuffer = await downloadOwnedFile(resumeFilePath, user_id, Buffer.from("%PDF", "ascii"));

    let pdfText = "";
    if (pdfBuffer) {
      try {
        const parsed = await pdfParse(pdfBuffer);
        pdfText = parsed.text;
      } catch {
        pdfText = "";
      }
    }

    if (!pdfText) {
      return {
        statusCode: 400,
        headers: corsHeadersFor(event),
        body: JSON.stringify({ error: "Could not read resume file. Please re-upload your PDF." }),
      };
    }

    const effectiveProvider = hasCustomKey ? customKey.provider : safeProvider;

    let imageBuffer: Buffer | null = null;
    if (effectiveProvider === "gemini") {
      // PNG magic bytes for the client-generated preview image.
      imageBuffer = await downloadOwnedFile(imageFilePath, user_id, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    }

    let prompt = prepareInstructions({ job_title: safeJobTitle, job_description: safeJobDescription }) +
      (pdfText ? `\n\nParsed Resume Text:\n${pdfText}` : "");

    if (effectiveProvider === "gemini") {
      prompt += "\n\nIMPORTANT: Use the provided image to perform a spatial analysis.";
    }

    const customApiKey = hasCustomKey ? customKey.apiKey : undefined;
    // for some reason these are wrong comments we fix it
    // Reserve every applicable allowance (global daily + monthly, and for
    // RezLens-funded traffic the user's own daily + monthly allowance) in one
    // atomic Supabase transaction, then dispatch. Custom API-key traffic
    // bypasses this entirely, and a reservation is only ever given back when
    // the provider request demonstrably never left RezLens.
    const startTime = Date.now();
    const quotaOutcome = await aiCostController.guardQuota({
      userId: user_id,
      tier,
      hasCustomKey,
      headers: corsHeadersFor(event),
      dispatch: async () => {
        if (!hasCustomKey && safeProvider === "gemini" && !(process.env.GEMINI_API_KEY || "").trim()) {
          throw new DispatchNotStartedError("Gemini provider is not configured");
        }
        return analyzeWithAI(
          prompt,
          safeProvider,
          imageBuffer,
          customApiKey,
          hasCustomKey ? customKey.provider : undefined,
          !hasCustomKey
        );
      },
    });
    if ("response" in quotaOutcome) return quotaOutcome.response;
    const aiResult = quotaOutcome.result;
    const durationMs = Date.now() - startTime;

    await aiCostController.recordUsage(
      user_id,
      effectiveProvider,
      { inputTokens: aiResult.inputTokens, outputTokens: aiResult.outputTokens },
      "/api/analyzeResume",
      { isPlatformFunded: !hasCustomKey }
    );

    if (resumeFilePath) {
      await supabase
        .from("resumes")
        .update({ duration_ms: durationMs })
        .eq("user_id", user_id)
        .eq("resume_path", resumeFilePath);
    }

    let content = aiResult.content.trim();
    let feedback: any = {};
    try {
      // 1. Try direct parse
      feedback = JSON.parse(content.replace(/```json|```/g, "").trim());
    } catch (e) {
      try {
        // 2. Try regex to find content between { and }
        const match = content.match(/\{[\s\S]*\}/);
        if (match) {
          feedback = JSON.parse(match[0]);
        } else {
          throw new Error("No JSON object found in AI response");
        }
      } catch (innerE) {
        feedback = {};
      }
    }

    const normalizedFeedback = {
      overallScore: feedback.overallScore ?? feedback.overall_score ?? 0,
      ATS: feedback.ATS ?? { score: feedback.ats_score ?? 0, tips: [] },
      toneAndStyle: feedback.toneAndStyle ?? feedback.tone_and_style ?? { score: 0, tips: [] },
      content: feedback.content ?? { score: 0, tips: [] },
      structure: feedback.structure ?? { score: 0, tips: [] },
      skills: feedback.skills ?? { score: 0, tips: [] },
      spatialAnalysis: feedback.spatialAnalysis ?? feedback.spatial_analysis ?? { issues: [] },
    };

    // Only increment credit usage if user is not using their own API key. The
    // RPC performs the reset, limit check, and increment atomically, so a
    // concurrent burst cannot all pass the pre-check above.
    if (!hasCustomKey) {
      const quota = await consumeIndividualDailyQuota(
        supabase,
        user_id,
        dailyLimit,
        nextDailyReset()
      );

      if (!quota.allowed) {
        return {
          statusCode: 429,
          headers: corsHeadersFor(event),
          body: JSON.stringify({
            error: "Daily credit limit reached",
            message: `You have used all ${dailyLimit} credits for today. Credits reset daily.`,
            creditsUsed: quota.dayCount,
            dailyLimit,
          }),
        };
      }
    }

    // Trustpilot AFS trigger: transactional "analysis ready" email with the
    // AFS address BCC'd. Never throws; score is display-only and never
    // gates eligibility. Failures must not affect the analysis response.
    try {
      const meta = (userData.user.user_metadata ?? {}) as Record<string, string>;
      const userName = [meta.first_name, meta.last_name].filter(Boolean).join(" ").trim();
      await maybeSendAfsAnalysisEmail(supabase, {
        userId: user_id,
        userEmail: userData.user.email || "",
        userName,
        emailConfirmedAt: (userData.user as any).email_confirmed_at ?? null,
        overallScore: normalizedFeedback.overallScore,
        resumeFilePath: resumeFilePath || undefined,
      });
    } catch {
      /* AFS must never fail a successful analysis */
    }

    return {
      statusCode: 200,
      headers: corsHeadersFor(event),
      body: JSON.stringify({
        success: true,
        feedback: normalizedFeedback,
        provider: safeProvider,
        resume_path: resumeFilePath,
        usage: {
          inputTokens: aiResult.inputTokens,
          outputTokens: aiResult.outputTokens,
        }
      }),
    };
  } catch (err: any) {
    console.error("[analyzeResume] failed:", err?.message || err);
    return {
      statusCode: 500,
      headers: corsHeadersFor(event),
      body: JSON.stringify({ error: "Internal Server Error" }),
    };
  }
};

export { handler };
