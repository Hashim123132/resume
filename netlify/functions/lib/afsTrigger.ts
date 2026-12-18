/**
 * Trustpilot Automatic Feedback Service (AFS) trigger for RezLens.
 *
 * After a successful ATS analysis we send a transactional "analysis ready"
 * email to the customer via Resend and BCC our unique Trustpilot AFS address.
 * Trustpilot reads the BCC and schedules a verified service-review invitation.
 *
 * Official references (verified 2026-10-20):
 * - BCC setup: https://help.trustpilot.com/s/article/Set-up-Automatic-Feedback-Service-AFS-using-a-BCC-field
 * - Structured data snippet:
 *   https://help.trustpilot.com/s/article/Add-a-structured-data-snippet-for-Automatic-Feedback-Service
 *   Format (do not modify structure):
 *     <script type="application/json+trustpilot">
 *       {"recipientName":"…","recipientEmail":"…","referenceId":"…"}
 *     </script>
 *   Troubleshooting article recommends wrapping in HTML comments so email
 *   systems do not strip the tag:
 *   https://help.trustpilot.com/s/article/Structured-data-snippet-for-Automatic-Feedback-Service-troubleshooting
 * - Reference IDs must be unique per customer experience; reused/static IDs
 *   cause later invitations to fail with "Not delivered - Reference number
 *   error". Supported subject-line forms include digits+uppercase letters
 *   separated by dashes. Letter-only IDs are not supported:
 *   https://help.trustpilot.com/s/article/What-is-a-reference-ID
 *   https://help.trustpilot.com/s/article/Add-a-customer-name-and-reference-number-to-Automatic-Feedback-Service-invitations
 *
 * Safety rules:
 * - Eligibility NEVER depends on ATS scores or any satisfaction signal.
 *   Every authenticated user with a confirmed email is treated the same.
 * - AFS failures must never fail the calling analysis: this module never
 *   throws; all errors are logged and mapped to an outcome.
 * - Never logs full email addresses, resume content, or secrets.
 * - Atomic reservation (pending -> sent | sent_unconfirmed | released) with
 *   a partial unique index (one pending per user) prevents concurrent
 *   double-sends. Released rows free the 30-day window so transient Resend
 *   failures can retry on a later analysis.
 * - "Email sent but DB confirm failed" becomes sent_unconfirmed (still
 *   throttles for 30 days) because the BCC already reached Trustpilot.
 */

import { Resend } from "resend";

export const AFS_THROTTLE_DAYS = 30;
export const AFS_PENDING_STALE_MS = 10 * 60 * 1000;
export const AFS_CONFIRM_RETRIES = 2;

const AFS_FROM = "RezLens <no-reply@rezlens.app>";
const AFS_REPLY_TO = "contact@rezlens.app";
const APP_BASE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://rezlens.app").replace(/\/$/, "");

/** Minimal Supabase client surface we use (injectable for tests). */
export interface AfsSupabaseLike {
  from(table: string): any;
}

export interface AfsAnalysisInput {
  userId: string;
  /** Customer email from Supabase Auth. Never logged in full. */
  userEmail: string;
  /** From auth user_metadata (signup first/last name). Optional. */
  userName?: string;
  /** user.email_confirmed_at — unconfirmed addresses are skipped. */
  emailConfirmedAt?: string | null;
  /** Display-only. Must never gate eligibility. */
  overallScore?: number;
  /** resumes.resume_path when known; used to build a deep link. */
  resumeFilePath?: string;
}

export interface AfsSendPayload {
  from: string;
  to: string[];
  bcc?: string[];
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
}

export type AfsSendFn = (
  payload: AfsSendPayload,
  opts: { idempotencyKey: string }
) => Promise<{ error: { message?: string } | null }>;

export type AfsOutcome =
  | "skipped_missing_env"
  | "skipped_no_email"
  | "skipped_unconfirmed_email"
  | "skipped_throttle"
  | "skipped_concurrent"
  | "skipped_db_error"
  | "skipped_stale_db_error"
  | "sent"
  | "sent_unconfirmed"
  | "released_after_send_failure";

export interface AfsDeps {
  /** Overrides TRUSTPILOT_AFS_BCC_EMAIL (tests). */
  afsBccEmail?: string;
  /** Overrides RESEND_API_KEY when building the default sender (tests). */
  resendApiKey?: string;
  /** Injected sender (tests). Defaults to Resend SDK. */
  sendEmail?: AfsSendFn;
  /** Clock injection for tests. */
  now?: () => Date;
  /** Structured operational logs (tests capture these). */
  log?: (event: string, fields: Record<string, unknown>) => void;
}

export interface AfsResult {
  outcome: AfsOutcome;
  referenceId?: string;
}

// ---------------------------------------------------------------------------
// Logging — structured, PII-safe
// ---------------------------------------------------------------------------

/** j***@e*** style mask; never returns the full address. */
export function maskEmail(email: string): string {
  const at = email.indexOf("@");
  if (at <= 0) return "***";
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const localMasked = local.length <= 1 ? "*" : `${local[0]}***`;
  const domainMasked = domain.length <= 2 ? "***" : `${domain[0]}***`;
  return `${localMasked}@${domainMasked}`;
}

function defaultLog(event: string, fields: Record<string, unknown>): void {
  // Single-line JSON for log aggregation; no PII beyond the mask.
  console.log(JSON.stringify({ evt: event, ...fields }));
}

// ---------------------------------------------------------------------------
// Reference ID — RSL-<UPPERCASE-UUID>; matches Trustpilot's supported
// "digits and uppercase letters separated by dashes" form and is unique
// per reservation (fresh UUID every attempt).
// ---------------------------------------------------------------------------

export function newAfsReferenceId(): string {
  return `RSL-${crypto.randomUUID().toUpperCase()}`;
}

// ---------------------------------------------------------------------------
// Email body — official snippet format, comment-wrapped per troubleshooting
// ---------------------------------------------------------------------------

export function buildTrustpilotSnippet(opts: {
  recipientName: string;
  recipientEmail: string;
  referenceId: string;
}): string {
  const json = JSON.stringify(
    {
      recipientName: opts.recipientName,
      recipientEmail: opts.recipientEmail,
      referenceId: opts.referenceId,
    },
    null,
    2
  );
  return `<!--\n<script type="application/json+trustpilot">\n${json}\n</script>\n-->`;
}

export function buildAnalysisReadyEmail(opts: {
  recipientName: string;
  recipientEmail: string;
  referenceId: string;
  overallScore?: number;
  resumeUrl?: string;
}): { subject: string; html: string; text: string } {
  const name = opts.recipientName.trim();
  const greeting = name ? `Hi ${name},` : "Hi,";
  const scoreLine =
    typeof opts.overallScore === "number" && Number.isFinite(opts.overallScore)
      ? `<p>Overall ATS score: <strong>${Math.round(opts.overallScore)}</strong>/100</p>\n`
      : "";
  const scoreText =
    typeof opts.overallScore === "number" && Number.isFinite(opts.overallScore)
      ? `Overall ATS score: ${Math.round(opts.overallScore)}/100\n`
      : "";
  const link = opts.resumeUrl || APP_BASE_URL;
  const snippet = buildTrustpilotSnippet({
    recipientName: name,
    recipientEmail: opts.recipientEmail,
    referenceId: opts.referenceId,
  });

  const html = `<!DOCTYPE html>
<html>
  <body style="font-family: Georgia, serif; line-height: 1.5; color: #111;">
    <p>${greeting}</p>
    <p>Your ATS resume analysis is ready.</p>
    ${scoreLine}    <p><a href="${link}">View your full analysis</a></p>
    <p>&mdash; The RezLens team</p>
    <p style="font-size: 12px; color: #666;">Reference: ${opts.referenceId}</p>
    ${snippet}
  </body>
</html>`;

  const text =
    `${greeting}\n\n` +
    `Your ATS resume analysis is ready.\n` +
    (scoreText ? `${scoreText}\n` : "") +
    `View your full analysis: ${link}\n\n` +
    `— The RezLens team\n` +
    `Reference: ${opts.referenceId}\n`;

  return { subject: `Your RezLens ATS analysis is ready (ref ${opts.referenceId})`, html, text };
}

// ---------------------------------------------------------------------------
// DB helpers
// ---------------------------------------------------------------------------

interface ReservationRow {
  id: string;
  user_id: string;
  reference_id: string;
  status: "pending" | "sent" | "sent_unconfirmed" | "released";
  error?: string | null;
  created_at: string;
  completed_at?: string | null;
}

function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null;
  return e?.code === "23505" || /duplicate key/i.test(e?.message || "");
}

async function loadUserReservations(
  supabase: AfsSupabaseLike,
  userId: string
): Promise<{ rows: ReservationRow[]; error: unknown }> {
  const { data, error } = await supabase
    .from("afs_trigger_reservations")
    .select("*")
    .eq("user_id", userId);
  if (error) return { rows: [], error };
  return { rows: (data as ReservationRow[]) ?? [], error: null };
}

async function updateReservation(
  supabase: AfsSupabaseLike,
  id: string,
  patch: Partial<Pick<ReservationRow, "status" | "error" | "completed_at">>
): Promise<{ error: unknown }> {
  const { error } = await supabase
    .from("afs_trigger_reservations")
    .update(patch)
    .eq("id", id);
  return { error };
}

// ---------------------------------------------------------------------------
// Main entry — never throws
// ---------------------------------------------------------------------------

export async function maybeSendAfsAnalysisEmail(
  supabase: AfsSupabaseLike,
  input: AfsAnalysisInput,
  deps: AfsDeps = {}
): Promise<AfsResult> {
  const log = deps.log ?? defaultLog;
  const now = deps.now ?? (() => new Date());
  const afsBcc = deps.afsBccEmail ?? process.env.TRUSTPILOT_AFS_BCC_EMAIL;

  if (!afsBcc) {
    log("afs_trigger.skipped_missing_env", { userId: input.userId });
    return { outcome: "skipped_missing_env" };
  }
  if (!input.userEmail) {
    log("afs_trigger.skipped_no_email", { userId: input.userId });
    return { outcome: "skipped_no_email" };
  }
  if (!input.emailConfirmedAt) {
    log("afs_trigger.skipped_unconfirmed_email", {
      userId: input.userId,
      email: maskEmail(input.userEmail),
    });
    return { outcome: "skipped_unconfirmed_email" };
  }

  try {
    // -- 1. Throttle: any successful (or uncertain-success) send in window?
    const { rows, error: loadError } = await loadUserReservations(supabase, input.userId);
    if (loadError) {
      log("afs_trigger.skipped_db_error", {
        userId: input.userId,
        stage: "load_reservations",
      });
      return { outcome: "skipped_db_error" };
    }

    const throttleCutoff = now().getTime() - AFS_THROTTLE_DAYS * 24 * 60 * 60 * 1000;
    const recentSuccess = rows.find((r) => {
      if (r.status !== "sent" && r.status !== "sent_unconfirmed") return false;
      const completed = r.completed_at ? Date.parse(r.completed_at) : NaN;
      return Number.isFinite(completed) && completed >= throttleCutoff;
    });
    if (recentSuccess) {
      log("afs_trigger.skipped_throttle", {
        userId: input.userId,
        email: maskEmail(input.userEmail),
        lastReferenceId: recentSuccess.reference_id,
        lastStatus: recentSuccess.status,
      });
      return { outcome: "skipped_throttle", referenceId: recentSuccess.reference_id };
    }

    // -- 2. Stale-release crashed pending rows so users are never blocked.
    const staleCutoff = now().getTime() - AFS_PENDING_STALE_MS;
    for (const row of rows) {
      if (row.status !== "pending") continue;
      const created = Date.parse(row.created_at);
      if (Number.isFinite(created) && created < staleCutoff) {
        const { error: releaseErr } = await updateReservation(supabase, row.id, {
          status: "released",
          error: "stale_timeout",
          completed_at: now().toISOString(),
        });
        if (releaseErr) {
          log("afs_trigger.skipped_stale_db_error", {
            userId: input.userId,
            reservationId: row.id,
          });
          return { outcome: "skipped_stale_db_error" };
        }
        log("afs_trigger.released_stale", {
          userId: input.userId,
          reservationId: row.id,
        });
      }
    }

    // -- 3. Atomic reserve (partial unique index: one pending per user).
    const referenceId = newAfsReferenceId();
    const createdAt = now().toISOString();
    const { data: inserted, error: insertError } = await supabase
      .from("afs_trigger_reservations")
      .insert({
        user_id: input.userId,
        reference_id: referenceId,
        status: "pending",
        created_at: createdAt,
      })
      .select()
      .single();

    if (insertError) {
      if (isUniqueViolation(insertError)) {
        log("afs_trigger.skipped_concurrent", {
          userId: input.userId,
          email: maskEmail(input.userEmail),
        });
        return { outcome: "skipped_concurrent" };
      }
      log("afs_trigger.skipped_db_error", {
        userId: input.userId,
        stage: "reserve",
      });
      return { outcome: "skipped_db_error" };
    }

    const reservation = inserted as ReservationRow | null;
    if (!reservation?.id) {
      log("afs_trigger.skipped_db_error", {
        userId: input.userId,
        stage: "reserve_lookup",
      });
      return { outcome: "skipped_db_error" };
    }

    // -- 4. Optional deep link (display only; failure is non-fatal).
    let resumeUrl: string | undefined;
    if (input.resumeFilePath) {
      try {
        const { data: resumeRow } = await supabase
          .from("resumes")
          .select("id")
          .eq("resume_path", input.resumeFilePath)
          .maybeSingle();
        if (resumeRow?.id) resumeUrl = `${APP_BASE_URL}/resume/${resumeRow.id}`;
      } catch {
        /* fall through to app root */
      }
    }

    // -- 5. Send. Score is display-only content, never an eligibility gate.
    const recipientName = input.userName?.trim() || "";

    const email = buildAnalysisReadyEmail({
      recipientName,
      recipientEmail: input.userEmail,
      referenceId,
      overallScore: input.overallScore,
      resumeUrl,
    });

    const send = deps.sendEmail ?? defaultSendEmail(deps.resendApiKey);
    let sendError: { message?: string } | null;
    try {
      const result = await send(
        {
          from: AFS_FROM,
          to: [input.userEmail],
          bcc: [afsBcc],
          replyTo: AFS_REPLY_TO,
          subject: email.subject,
          html: email.html,
          text: email.text,
        },
        { idempotencyKey: referenceId }
      );
      sendError = result.error;
    } catch (err: any) {
      sendError = { message: err?.message || "send_threw" };
    }

    // -- 6. Resolve reservation.
    if (sendError) {
      await updateReservation(supabase, reservation.id, {
        status: "released",
        error: `resend: ${(sendError.message || "unknown").slice(0, 200)}`,
        completed_at: now().toISOString(),
      });
      log("afs_trigger.released_after_send_failure", {
        userId: input.userId,
        email: maskEmail(input.userEmail),
        referenceId,
      });
      return { outcome: "released_after_send_failure", referenceId };
    }

    // Email accepted by Resend (BCC reached Trustpilot path). Confirm in DB.
    let confirmError: unknown = null;
    for (let attempt = 0; attempt <= AFS_CONFIRM_RETRIES; attempt++) {
      const { error } = await updateReservation(supabase, reservation.id, {
        status: "sent",
        completed_at: now().toISOString(),
      });
      if (!error) {
        log("afs_trigger.sent", {
          userId: input.userId,
          email: maskEmail(input.userEmail),
          referenceId,
        });
        return { outcome: "sent", referenceId };
      }
      confirmError = error;
    }

    // Uncertain outcome: email left our system; treat as sent for throttle.
    const { error: unconfirmedErr } = await updateReservation(supabase, reservation.id, {
      status: "sent_unconfirmed",
      error: "confirm_failed_after_send",
      completed_at: now().toISOString(),
    });
    if (!unconfirmedErr) {
      log("afs_trigger.sent_unconfirmed", {
        userId: input.userId,
        email: maskEmail(input.userEmail),
        referenceId,
      });
      return { outcome: "sent_unconfirmed", referenceId };
    }

    // Could not even mark sent_unconfirmed — leave pending (stale-release
    // recovers in 10 min). Log at error level for operators.
    log("afs_trigger.confirm_db_error_after_send", {
      userId: input.userId,
      email: maskEmail(input.userEmail),
      referenceId,
      hadConfirmError: Boolean(confirmError),
    });
    return { outcome: "sent_unconfirmed", referenceId };
  } catch (err: any) {
    // Absolute safety net — never propagate to the analysis handler.
    log("afs_trigger.db_error", {
      userId: input.userId,
      message: (err?.message || "unknown").slice(0, 200),
    });
    return { outcome: "skipped_db_error" };
  }
}

// ---------------------------------------------------------------------------
// Default Resend sender
// ---------------------------------------------------------------------------

function defaultSendEmail(apiKeyOverride?: string): AfsSendFn {
  return async (payload, opts) => {
    const apiKey = apiKeyOverride ?? process.env.RESEND_API_KEY;
    if (!apiKey) return { error: { message: "missing RESEND_API_KEY" } };
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send(payload, {
      idempotencyKey: opts.idempotencyKey,
    });
    return { error };
  };
}
