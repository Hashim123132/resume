/**
 * Trustpilot AFS trigger tests (netlify/functions/lib/afsTrigger.ts).
 *
 * Runs the REAL afsTrigger module natively via Node type-stripping.
 * The Supabase client is the shared in-memory mock (tests/mocks/supabaseClient.mjs),
 * injected directly — no resolve hook needed for this suite.
 * Resend is replaced with an injectable sendEmail stub (no network).
 *
 * Run: node tests/afs-trigger.test.mjs
 */

import assert from "node:assert/strict";

import { state as db, supabase, resetState } from "./mocks/supabaseClient.mjs";
import {
  maybeSendAfsAnalysisEmail,
  maskEmail,
  newAfsReferenceId,
  buildTrustpilotSnippet,
  AFS_THROTTLE_DAYS,
  AFS_PENDING_STALE_MS,
} from "../netlify/functions/lib/afsTrigger.ts";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------
const USER_ID = "22222222-2222-4222-8222-222222222222";
const EMAIL = "jordan@example.com";
const AFS_BCC = "afs-bcc@trustpilot.example";
const BASE_NOW = Date.parse("2026-10-20T12:00:00.000Z");

function nowFn(offsetMs = 0) {
  return () => new Date(BASE_NOW + offsetMs);
}

function makeSendStub(overrides = {}) {
  const calls = [];
  const sendEmail = async (payload, opts) => {
    calls.push({ payload, opts });
    if (overrides.impl) return overrides.impl(payload, opts);
    return { error: null };
  };
  sendEmail.calls = calls;
  return sendEmail;
}

function baseInput(extra = {}) {
  return {
    userId: USER_ID,
    userEmail: EMAIL,
    userName: "Jordan Lee",
    emailConfirmedAt: "2026-01-01T00:00:00.000Z",
    overallScore: 72,
    resumeFilePath: "user123/resume.pdf",
    ...extra,
  };
}

function seedResume(id = "resume-uuid-1") {
  db.tables.resumes.push({ id, user_id: USER_ID, resume_path: "user123/resume.pdf" });
}

function reservationRows() {
  return db.tables.afs_trigger_reservations;
}

function logs() {
  return db.log.filter((e) => e.table === "afs_trigger_reservations");
}

// Capture structured logs from the module (defaultLog uses console.log).
const capturedLogs = [];
const realLog = console.log;
function captureLogs() {
  capturedLogs.length = 0;
  console.log = (line) => {
    if (typeof line === "string" && line.includes("afs_trigger")) {
      try {
        capturedLogs.push(JSON.parse(line));
      } catch {
        capturedLogs.push({ raw: line });
      }
    }
  };
}
function restoreLogs() {
  console.log = realLog;
}

async function run(input = baseInput(), { send, deps = {} } = {}) {
  const sendEmail = send ?? makeSendStub();
  const result = await maybeSendAfsAnalysisEmail(supabase, input, {
    afsBccEmail: AFS_BCC,
    sendEmail,
    now: deps.now ?? nowFn(),
    log: deps.log,
    ...deps,
  });
  return { result, sendEmail };
}

// ---------------------------------------------------------------------------
// Tiny runner
// ---------------------------------------------------------------------------
const tests = [];
function test(name, fn) {
  tests.push([name, fn]);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

test("happy path: reserves, BCCs Trustpilot, embeds official snippet, marks sent", async () => {
  resetState();
  seedResume();
  const { result, sendEmail } = await run();

  assert.equal(result.outcome, "sent");
  assert.match(result.referenceId, /^RSL-[0-9A-F-]+$/);
  assert.equal(sendEmail.calls.length, 1);

  const { payload, opts } = sendEmail.calls[0];
  assert.equal(payload.from, "RezLens <no-reply@rezlens.app>");
  assert.equal(payload.replyTo, "contact@rezlens.app");
  assert.deepEqual(payload.to, [EMAIL]);
  assert.deepEqual(payload.bcc, [AFS_BCC]);
  assert.equal(opts.idempotencyKey, result.referenceId);
  assert.equal(payload.subject, `Your RezLens ATS analysis is ready (ref ${result.referenceId})`);

  // Official Trustpilot snippet format, comment-wrapped per troubleshooting doc.
  assert.match(payload.html, /<!--/);
  assert.match(payload.html, /<script type="application\/json\+trustpilot">/);
  assert.match(payload.html, /"recipientName": "Jordan Lee"/);
  assert.match(payload.html, new RegExp(`"referenceId": "${result.referenceId}"`));
  assert.match(payload.html, new RegExp(`"recipientEmail": "${EMAIL}"`));
  assert.ok(payload.html.includes(`</script>`));

  const rows = reservationRows();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, "sent");
  assert.equal(rows[0].reference_id, result.referenceId);
  assert.ok(rows[0].completed_at);
});

test("deep link uses resume id when the resumes row is found", async () => {
  resetState();
  seedResume("abc-resume-id");
  const { sendEmail } = await run();
  assert.ok(sendEmail.calls[0].payload.html.includes("https://rezlens.app/resume/abc-resume-id"));
});

test("skips when TRUSTPILOT_AFS_BCC_EMAIL is unset", async () => {
  resetState();
  const sendEmail = makeSendStub();
  const result = await maybeSendAfsAnalysisEmail(supabase, baseInput(), {
    sendEmail,
    now: nowFn(),
    // afsBccEmail omitted; process.env may or may not be set — force empty
    afsBccEmail: "",
  });
  assert.equal(result.outcome, "skipped_missing_env");
  assert.equal(sendEmail.calls.length, 0);
  assert.equal(reservationRows().length, 0);
});

test("skips unconfirmed emails (sender-reputation guard)", async () => {
  resetState();
  const { result, sendEmail } = await run(baseInput({ emailConfirmedAt: null }));
  assert.equal(result.outcome, "skipped_unconfirmed_email");
  assert.equal(sendEmail.calls.length, 0);
  assert.equal(reservationRows().length, 0);
});

test("skips when userEmail is empty", async () => {
  resetState();
  const { result, sendEmail } = await run(baseInput({ userEmail: "" }));
  assert.equal(result.outcome, "skipped_no_email");
  assert.equal(sendEmail.calls.length, 0);
});

test("throttles within 30 days of a prior sent reservation", async () => {
  resetState();
  db.tables.afs_trigger_reservations.push({
    id: "prior-1",
    user_id: USER_ID,
    reference_id: "RSL-PRIOR-0001",
    status: "sent",
    created_at: "2026-10-01T00:00:00.000Z",
    completed_at: "2026-10-01T00:00:00.000Z",
  });
  const { result, sendEmail } = await run();
  assert.equal(result.outcome, "skipped_throttle");
  assert.equal(result.referenceId, "RSL-PRIOR-0001");
  assert.equal(sendEmail.calls.length, 0);
  assert.equal(reservationRows().length, 1);
});

test("throttles sent_unconfirmed the same as sent (BCC already left)", async () => {
  resetState();
  db.tables.afs_trigger_reservations.push({
    id: "prior-2",
    user_id: USER_ID,
    reference_id: "RSL-PRIOR-0002",
    status: "sent_unconfirmed",
    created_at: "2026-10-10T00:00:00.000Z",
    completed_at: "2026-10-10T00:00:00.000Z",
  });
  const { result, sendEmail } = await run();
  assert.equal(result.outcome, "skipped_throttle");
  assert.equal(sendEmail.calls.length, 0);
});

test("released rows do not count toward the 30-day window (retry allowed)", async () => {
  resetState();
  db.tables.afs_trigger_reservations.push({
    id: "released-1",
    user_id: USER_ID,
    reference_id: "RSL-RELEASED-1",
    status: "released",
    created_at: "2026-10-01T00:00:00.000Z",
    completed_at: "2026-10-01T00:00:00.000Z",
    error: "resend: rate limited",
  });
  const { result, sendEmail } = await run();
  assert.equal(result.outcome, "sent");
  assert.equal(sendEmail.calls.length, 1);
  assert.equal(reservationRows().length, 2);
});

function seedPriorSent(daysAgo) {
  const completed = new Date(BASE_NOW - daysAgo * 24 * 60 * 60 * 1000).toISOString();
  db.tables.afs_trigger_reservations.push({
    id: `prior-${daysAgo}`,
    user_id: USER_ID,
    reference_id: `RSL-PRIOR-${daysAgo}D`,
    status: "sent",
    created_at: completed,
    completed_at: completed,
  });
}

test("throttle boundary: 29 days ago still throttles", async () => {
  resetState();
  seedPriorSent(29);
  const { result, sendEmail } = await run();
  assert.equal(result.outcome, "skipped_throttle");
  assert.equal(result.referenceId, "RSL-PRIOR-29D");
  assert.equal(sendEmail.calls.length, 0);
});

test("throttle boundary: exactly 30 days ago still throttles (inclusive)", async () => {
  resetState();
  seedPriorSent(30);
  const { result, sendEmail } = await run();
  assert.equal(result.outcome, "skipped_throttle");
  assert.equal(result.referenceId, "RSL-PRIOR-30D");
  assert.equal(sendEmail.calls.length, 0);
});

test("throttle boundary: more than 30 days ago allows a new invitation", async () => {
  resetState();
  seedPriorSent(31);
  const { result, sendEmail } = await run();
  assert.equal(result.outcome, "sent");
  assert.notEqual(result.referenceId, "RSL-PRIOR-31D");
  assert.equal(sendEmail.calls.length, 1);
});

test("concurrent duplicate: fresh pending row loses the reservation insert", async () => {
  resetState();
  db.tables.afs_trigger_reservations.push({
    id: "in-flight",
    user_id: USER_ID,
    reference_id: "RSL-INFLIGHT-1",
    status: "pending",
    created_at: nowFn()().toISOString(),
  });
  const { result, sendEmail } = await run();
  assert.equal(result.outcome, "skipped_concurrent");
  assert.equal(sendEmail.calls.length, 0);
  assert.equal(reservationRows().length, 1);
});

test("stale pending (>= 10 min) is released, then a new send proceeds", async () => {
  resetState();
  const staleAt = new Date(BASE_NOW - AFS_PENDING_STALE_MS - 1000).toISOString();
  db.tables.afs_trigger_reservations.push({
    id: "stale",
    user_id: USER_ID,
    reference_id: "RSL-STALE-1",
    status: "pending",
    created_at: staleAt,
  });
  const { result, sendEmail } = await run();
  assert.equal(result.outcome, "sent");
  assert.equal(sendEmail.calls.length, 1);
  const stale = reservationRows().find((r) => r.id === "stale");
  assert.equal(stale.status, "released");
  assert.equal(stale.error, "stale_timeout");
});

test("Resend failure releases the reservation; next attempt can retry", async () => {
  resetState();
  const failing = makeSendStub({
    impl: async () => ({ error: { message: "service unavailable" } }),
  });
  const first = await run(baseInput(), { send: failing });
  assert.equal(first.result.outcome, "released_after_send_failure");
  const released = reservationRows().find((r) => r.status === "released");
  assert.ok(released);
  assert.match(released.error, /resend: service unavailable/);

  const second = await run(baseInput());
  assert.equal(second.result.outcome, "sent");
  assert.equal(second.sendEmail.calls.length, 1);
});

test("Resend throw releases the reservation (never throws out of the module)", async () => {
  resetState();
  const throwing = makeSendStub({
    impl: async () => {
      throw new Error("network down");
    },
  });
  const { result } = await run(baseInput(), { send: throwing });
  assert.equal(result.outcome, "released_after_send_failure");
  assert.equal(reservationRows()[0].status, "released");
});

test("email sent but DB confirm fails -> sent_unconfirmed (still throttles)", async () => {
  resetState();
  // Allow load + reserve + stale-release selects/inserts; fail only updates
  // that try to set status=sent (the confirm step).
  let confirmAttempts = 0;
  db.failWhen = (entry) => {
    if (
      entry.table === "afs_trigger_reservations" &&
      entry.op === "update" &&
      entry.payload?.status === "sent"
    ) {
      confirmAttempts++;
      return { code: "57014", message: "canceling statement due to statement timeout" };
    }
    return null;
  };

  const { result, sendEmail } = await run();
  assert.equal(result.outcome, "sent_unconfirmed");
  assert.equal(sendEmail.calls.length, 1);
  assert.ok(confirmAttempts >= 2, "confirm should retry");
  const row = reservationRows().find((r) => r.reference_id === result.referenceId);
  assert.equal(row.status, "sent_unconfirmed");
  assert.equal(row.error, "confirm_failed_after_send");

  // Next call must throttle — do not invite again after uncertain send.
  db.failWhen = null;
  const next = await run();
  assert.equal(next.result.outcome, "skipped_throttle");
  assert.equal(next.sendEmail.calls.length, 0);
});

test("DB error on load reservations -> skipped_db_error, no send", async () => {
  resetState();
  db.failWhen = (entry) =>
    entry.table === "afs_trigger_reservations" && entry.op === "select"
      ? { message: "connection reset" }
      : null;
  const { result, sendEmail } = await run();
  assert.equal(result.outcome, "skipped_db_error");
  assert.equal(sendEmail.calls.length, 0);
});

test("DB error on reserve insert (non-unique) -> skipped_db_error, no send", async () => {
  resetState();
  db.failWhen = (entry) =>
    entry.table === "afs_trigger_reservations" && entry.op === "insert"
      ? { message: "disk full" }
      : null;
  const { result, sendEmail } = await run();
  assert.equal(result.outcome, "skipped_db_error");
  assert.equal(sendEmail.calls.length, 0);
});

test("score invariance: low and high ATS scores both trigger identically", async () => {
  resetState();
  const low = await run(baseInput({ overallScore: 12 }));
  assert.equal(low.result.outcome, "sent");

  resetState();
  const high = await run(baseInput({ overallScore: 94 }));
  assert.equal(high.result.outcome, "sent");
  assert.equal(high.sendEmail.calls.length, 1);
});

test("score invariance: missing score still sends", async () => {
  resetState();
  const { result } = await run(baseInput({ overallScore: undefined }));
  assert.equal(result.outcome, "sent");
});

test("logs never contain the full email address", async () => {
  resetState();
  captureLogs();
  try {
    await run();
    // Also exercise skip paths that log.
    resetState();
    await run(baseInput({ emailConfirmedAt: null }));
    resetState();
    db.tables.afs_trigger_reservations.push({
      id: "x",
      user_id: USER_ID,
      reference_id: "RSL-X",
      status: "sent",
      created_at: "2026-10-19T00:00:00.000Z",
      completed_at: "2026-10-19T00:00:00.000Z",
    });
    await run();
  } finally {
    restoreLogs();
  }
  assert.ok(capturedLogs.length >= 3);
  for (const entry of capturedLogs) {
    const serialized = JSON.stringify(entry);
    assert.ok(!serialized.includes(EMAIL), `log leaked full email: ${serialized}`);
  }
});

test("maskEmail obscures local and domain parts", () => {
  assert.equal(maskEmail("jordan@example.com"), "j***@e***");
  assert.equal(maskEmail("a@b"), "*@***");
  assert.equal(maskEmail("not-an-email"), "***");
});

test("reference IDs are unique, uppercase, and not letter-only", () => {
  const a = newAfsReferenceId();
  const b = newAfsReferenceId();
  assert.notEqual(a, b);
  assert.match(a, /^RSL-[0-9A-F-]+$/);
  assert.ok(/[0-9]/.test(a), "must contain digits (letter-only unsupported by Trustpilot)");
});

test("buildTrustpilotSnippet matches the official documented structure", () => {
  const snippet = buildTrustpilotSnippet({
    recipientName: "Sam",
    recipientEmail: "sam@x.test",
    referenceId: "RSL-AAAA-BBBB",
  });
  assert.match(snippet, /^<!--\n<script type="application\/json\+trustpilot">\n/);
  assert.match(snippet, /\n<\/script>\n-->$/);
  const json = snippet.match(/\{[\s\S]*\}/)[0];
  const parsed = JSON.parse(json);
  assert.deepEqual(Object.keys(parsed).sort(), ["recipientEmail", "recipientName", "referenceId"]);
});

test("module never throws, even when Supabase.from explodes", async () => {
  resetState();
  const exploding = {
    from() {
      throw new Error("catastrophic");
    },
  };
  const result = await maybeSendAfsAnalysisEmail(exploding, baseInput(), {
    afsBccEmail: AFS_BCC,
    sendEmail: makeSendStub(),
    now: nowFn(),
  });
  assert.equal(result.outcome, "skipped_db_error");
});

test("concurrent Promise.all: exactly one send wins", async () => {
  resetState();
  // Seed resumes so both can deep-link if they win.
  seedResume();
  const sendEmail = makeSendStub();
  const deps = { afsBccEmail: AFS_BCC, sendEmail, now: nowFn() };
  const results = await Promise.all([
    maybeSendAfsAnalysisEmail(supabase, baseInput(), deps),
    maybeSendAfsAnalysisEmail(supabase, baseInput(), deps),
    maybeSendAfsAnalysisEmail(supabase, baseInput(), deps),
  ]);
  const outcomes = results.map((r) => r.outcome);
  assert.equal(outcomes.filter((o) => o === "sent").length, 1, `expected 1 sent, got ${outcomes}`);
  assert.equal(
    outcomes.filter((o) => o === "skipped_concurrent").length,
    2,
    `expected 2 concurrent skips, got ${outcomes}`
  );
  assert.equal(sendEmail.calls.length, 1);
});

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------
let failed = 0;
for (const [name, fn] of tests) {
  try {
    await fn();
    realLog(`ok   - ${name}`);
  } catch (err) {
    failed++;
    realLog(`FAIL - ${name}`);
    realLog(err?.stack || String(err));
  }
}
realLog(`\n${tests.length - failed}/${tests.length} passed`);
if (failed > 0) process.exitCode = 1;
