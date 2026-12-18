/**
 * Marketing consent + Brevo synchronization tests.
 *
 * Runs the REAL handlers (netlify/functions/marketing-consent.ts,
 * netlify/functions/brevo-webhook.ts) natively via Node type-stripping.
 * A resolve hook swaps ./lib/supabaseClient for tests/mocks/supabaseClient.mjs
 * and patches extensionless relative imports to .ts. Brevo HTTP is mocked
 * via global fetch (routing + call recording).
 *
 * Run: node tests/brevo-marketing.test.mjs
 */

import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { state as db, resetState } from "./mocks/supabaseClient.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MOCK_URL = pathToFileURL(path.join(ROOT, "tests/mocks/supabaseClient.mjs")).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.endsWith("lib/supabaseClient")) {
      return { url: MOCK_URL, shortCircuit: true };
    }
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\.[cm]?[jt]sx?$/.test(specifier)) {
      try {
        return nextResolve(specifier + ".ts", context);
      } catch {
        /* fall through */
      }
    }
    return nextResolve(specifier, context);
  },
});

// ---------------------------------------------------------------------------
// Server configuration the handlers read from process.env (call time).
// ---------------------------------------------------------------------------
const API_KEY = "brv_test_key_never_logged";
const LIST_ID = 3;
const WEBHOOK_TOKEN = "test-webhook-token";
const UNSUB_SECRET = "test-unsubscribe-secret";

process.env.BREVO_API_KEY = API_KEY;
process.env.BREVO_MARKETING_LIST_ID = String(LIST_ID);
process.env.BREVO_WEBHOOK_TOKEN = WEBHOOK_TOKEN;
process.env.MARKETING_UNSUBSCRIBE_SECRET = UNSUB_SECRET;

const { handler: webhook } = await import(
  pathToFileURL(path.join(ROOT, "netlify/functions/brevo-webhook.ts")).href
);
const { handler: consent } = await import(
  pathToFileURL(path.join(ROOT, "netlify/functions/marketing-consent.ts")).href
);
const { classifyMarketingUnsubscribe, buildMarketingUnsubscribeEventKey } = await import(
  pathToFileURL(path.join(ROOT, "netlify/functions/lib/brevoWebhook.ts")).href
);

// ---------------------------------------------------------------------------
// Brevo API mock (global fetch).
// ---------------------------------------------------------------------------
const EMAIL = "jane@rezlens.app";
const USER_ID = "11111111-1111-4111-8111-111111111111";

const brevo = {
  calls: [],
  contacts: new Map(),
  /** Optional override: ({method, path, body}) => ({status, json}) | null */
  respond: null,
};

function fakeResponse(status, json) {
  const text = json == null ? "" : typeof json === "string" ? json : JSON.stringify(json);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => text,
    json: async () => (text ? JSON.parse(text) : null),
  };
}

function routeBrevo({ method, path: p, body }) {
  const addMatch = p.match(/^\/v3\/contacts\/lists\/(\d+)\/contacts\/add$/);
  if (method === "POST" && addMatch) {
    const listId = Number(addMatch[1]);
    for (const email of body?.emails ?? []) {
      const c = brevo.contacts.get(email);
      if (c && !c.listIds.includes(listId)) c.listIds.push(listId);
    }
    return { status: 200, json: { code: "success" } };
  }
  if (p === "/v3/contacts" && method === "POST") {
    brevo.contacts.set(body.email, {
      id: brevo.contacts.size + 1,
      email: body.email,
      emailBlacklisted: false,
      listIds: body.listIds ?? [],
      listUnsubscribed: [],
    });
    return { status: 201, json: { id: brevo.contacts.size } };
  }
  if (p.startsWith("/v3/contacts/")) {
    const email = decodeURIComponent(p.slice("/v3/contacts/".length));
    const contact = brevo.contacts.get(email);
    if (method === "GET") {
      if (!contact) return { status: 404, json: { code: "not_found", message: "Contact does not exist" } };
      return { status: 200, json: contact };
    }
    if (method === "PUT") {
      if (!contact) return { status: 404, json: { code: "contact_not_found", message: "Contact not found" } };
      if (Array.isArray(body?.listIds)) {
        for (const id of body.listIds) if (!contact.listIds.includes(id)) contact.listIds.push(id);
      }
      if (Array.isArray(body?.unlinkListIds)) {
        contact.listIds = contact.listIds.filter((id) => !body.unlinkListIds.includes(id));
      }
      if (typeof body?.emailBlacklisted === "boolean") contact.emailBlacklisted = body.emailBlacklisted;
      if (body?.attributes) contact.attributes = { ...(contact.attributes ?? {}), ...body.attributes };
      return { status: 204, json: null };
    }
  }
  throw new Error(`mock brevo: unrouted ${method} ${p}`);
}

globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url);
  if (u.hostname !== "api.brevo.com") throw new Error(`mock fetch: unexpected network call to ${url}`);
  const method = (init.method ?? "GET").toUpperCase();
  const body = init.body ? JSON.parse(init.body) : undefined;
  const decodedPath = decodeURIComponent(u.pathname);
  const call = { method, path: decodedPath, query: u.search, body };
  brevo.calls.push(call);
  if (brevo.respond) {
    const override = brevo.respond(call);
    if (override) return fakeResponse(override.status, override.json);
  }
  const result = routeBrevo({ method, path: u.pathname, body });
  return fakeResponse(result.status, result.json);
};

// ---------------------------------------------------------------------------
// Helpers.
// ---------------------------------------------------------------------------
function resetAll() {
  resetState();
  brevo.calls = [];
  brevo.contacts = new Map();
  brevo.respond = null;
}

function hevent(method, body, headers = {}) {
  return { httpMethod: method, headers, body: body == null ? null : JSON.stringify(body) };
}

function json(res) {
  return JSON.parse(res.body);
}

function seedUser({ consentRow = false } = {}) {
  const user = {
    id: USER_ID,
    email: EMAIL,
    user_metadata: { first_name: "Jane", last_name: "Doe" },
  };
  db.authToken = "valid-token";
  db.authUser = user;
  db.usersById[USER_ID] = user;
  db.rpcUserByEmail[EMAIL] = USER_ID;
  if (consentRow) {
    db.tables.marketing_consent.push({
      user_id: USER_ID,
      email: EMAIL,
      email_marketing_consent: true,
      consent_source: "signup",
      consent_updated_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    });
  }
  return user;
}

function signUid(uid) {
  return createHmac("sha256", UNSUB_SECRET).update(`unsubscribe:${uid}`).digest("hex");
}

function webhookPayload(extra = {}) {
  return {
    event: "unsubscribe",
    email: EMAIL,
    list_id: [LIST_ID],
    camp_id: 42,
    ts_event: 1718000000,
    ...extra,
  };
}

function postWebhook(payload, token = WEBHOOK_TOKEN) {
  return webhook(
    hevent("POST", payload, token ? { authorization: `Bearer ${token}`, "user-agent": "Brevo" } : {})
  );
}

function consentPost(body, { auth = true } = {}) {
  return consent(
    hevent("POST", body, auth ? { authorization: "Bearer valid-token", "user-agent": "test" } : { "user-agent": "test" })
  );
}

function consentGet({ auth = true } = {}) {
  return consent(hevent("GET", null, auth ? { authorization: "Bearer valid-token" } : {}));
}

const consentRows = () => db.tables.marketing_consent;
const eventRows = () => db.tables.marketing_consent_events;
const ledgerRows = () => db.tables.brevo_webhook_events;
const puts = () => brevo.calls.filter((c) => c.method === "PUT");
const gets = () => brevo.calls.filter((c) => c.method === "GET");

// ---------------------------------------------------------------------------
// Tiny runner.
// ---------------------------------------------------------------------------
const tests = [];
function test(name, fn) {
  tests.push([name, fn]);
}

// ===========================================================================
// Settings endpoint: GET
// ===========================================================================
test("GET consent with no stored row returns false", async () => {
  seedUser();
  const res = await consentGet();
  assert.equal(res.statusCode, 200);
  assert.deepEqual(json(res), {
    consent: false,
    consentUpdatedAt: null,
    consentSource: null,
    brevoSyncStatus: null,
  });
  assert.equal(brevo.calls.length, 0);
});

// ===========================================================================
// Settings endpoint: opt-out scope
// ===========================================================================
test("settings opt-out removes the contact from the marketing list only", async () => {
  seedUser();
  brevo.contacts.set(EMAIL, { id: 1, email: EMAIL, emailBlacklisted: false, listIds: [LIST_ID], listUnsubscribed: [] });

  const res = await consentPost({ consent: false });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(json(res), { success: true, consent: false, brevo: { ok: true, status: "unsubscribed" } });

  const row = consentRows()[0];
  assert.equal(row.email_marketing_consent, false);
  assert.equal(row.consent_source, "settings");
  assert.equal(row.brevo_sync_status, "synced");
  assert.equal(eventRows().length, 1);
  assert.equal(eventRows()[0].consent, false);

  assert.equal(puts().length, 1);
  const put = puts()[0];
  assert.equal(put.path, `/v3/contacts/${EMAIL}`);
  assert.ok(put.query.includes("identifierType=email_id"));
  // List removal ONLY — never the global blacklist.
  assert.deepEqual(put.body, { unlinkListIds: [LIST_ID] });
  assert.equal(brevo.contacts.get(EMAIL).emailBlacklisted, false);
});

test("settings opt-out with a missing Brevo contact still succeeds (404 tolerated)", async () => {
  seedUser();
  const res = await consentPost({ consent: false });
  assert.equal(res.statusCode, 200);
  assert.equal(json(res).brevo.status, "not_found");
  assert.equal(consentRows()[0].brevo_sync_status, "synced");
});

test("GET consent reflects a stored opted-in row", async () => {
  seedUser({ consentRow: true });
  const res = await consentGet();
  assert.equal(json(res).consent, true);
  assert.equal(json(res).consentSource, "signup");
});

// ===========================================================================
// Settings endpoint: opt-in never overrides Brevo suppressions
// ===========================================================================
test("settings opt-in respects a global blacklist: no writes to Brevo, conflict flagged", async () => {
  seedUser();
  brevo.contacts.set(EMAIL, { id: 1, email: EMAIL, emailBlacklisted: true, listIds: [], listUnsubscribed: [] });

  const res = await consentPost({ consent: true });
  assert.equal(res.statusCode, 200);
  const body = json(res);
  assert.equal(body.consent, true);
  assert.equal(body.brevo.ok, true);
  assert.equal(body.brevo.status, "respected_existing_unsubscribe");
  assert.ok(body.brevo.message);

  assert.equal(consentRows()[0].email_marketing_consent, true);
  assert.equal(consentRows()[0].brevo_sync_status, "conflict");

  // Only the read — the blacklist is never cleared, nothing is added.
  assert.equal(brevo.calls.length, 1);
  assert.equal(gets().length, 1);
  assert.equal(brevo.contacts.get(EMAIL).emailBlacklisted, true);
});

test("settings opt-in respects a list-level unsubscribe for our list", async () => {
  seedUser();
  brevo.contacts.set(EMAIL, { id: 1, email: EMAIL, emailBlacklisted: false, listIds: [], listUnsubscribed: [LIST_ID] });

  const res = await consentPost({ consent: true });
  assert.equal(res.statusCode, 200);
  assert.equal(json(res).brevo.status, "respected_existing_unsubscribe");
  assert.equal(consentRows()[0].brevo_sync_status, "conflict");
  assert.equal(brevo.calls.length, 1); // GET only — never re-added
  assert.deepEqual(brevo.contacts.get(EMAIL).listIds, []);
});

test("explicit re-opt-in adds the contact back when no suppression is held", async () => {
  seedUser({ consentRow: true });
  // Previous local withdrawal; Brevo contact is on the list but has no
  // blacklist and no list-level unsubscribe — nothing to override.
  brevo.contacts.set(EMAIL, {
    id: 1,
    email: EMAIL,
    emailBlacklisted: false,
    listIds: [],
    listUnsubscribed: [],
  });
  consentRows()[0].email_marketing_consent = false;

  const res = await consentPost({ consent: true });
  assert.equal(res.statusCode, 200);
  assert.equal(json(res).brevo.status, "added_to_list");
  assert.equal(consentRows()[0].brevo_sync_status, "synced");

  const add = brevo.calls.find((c) => c.method === "POST" && c.path.includes("/contacts/add"));
  assert.ok(add, "expected an add-to-list call");
  assert.deepEqual(add.body, { emails: [EMAIL] });
  // Attributes refresh is allowed, but never a blacklist change.
  for (const put of puts()) assert.ok(!("emailBlacklisted" in put.body));
});

// ===========================================================================
// Settings endpoint: signed one-click unsubscribe
// ===========================================================================
test("signed unsubscribe link works without auth and syncs list removal", async () => {
  seedUser();
  brevo.contacts.set(EMAIL, { id: 1, email: EMAIL, emailBlacklisted: false, listIds: [LIST_ID], listUnsubscribed: [] });

  const res = await consentPost({ uid: USER_ID, sig: signUid(USER_ID) }, { auth: false });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(json(res), { success: true, consent: false, brevo: { ok: true, status: "unsubscribed" } });

  const row = consentRows()[0];
  assert.equal(row.email_marketing_consent, false);
  assert.equal(row.consent_source, "unsubscribe_link");
  assert.deepEqual(puts()[0].body, { unlinkListIds: [LIST_ID] });
});

test("tampered unsubscribe signature is rejected with no side effects", async () => {
  seedUser();
  const res = await consentPost({ uid: USER_ID, sig: "ab".repeat(32) }, { auth: false });
  assert.equal(res.statusCode, 403);
  assert.equal(consentRows().length, 0);
  assert.equal(eventRows().length, 0);
  assert.equal(brevo.calls.length, 0);
});

test("settings POST without auth is rejected", async () => {
  const res = await consentPost({ consent: true }, { auth: false });
  assert.equal(res.statusCode, 401);
  assert.equal(consentRows().length, 0);
});

test("settings opt-out reports an explicit 502 when Brevo rejects the call", async () => {
  seedUser();
  brevo.respond = () => ({ status: 400, json: { message: "bad request" } });

  const res = await consentPost({ consent: false });
  assert.equal(res.statusCode, 502);
  const body = json(res);
  assert.equal(body.consentSaved, true);
  assert.equal(body.consent, false);
  assert.equal(body.brevo.ok, false);
  // Local withdrawal stands; sync is flagged for reconciliation.
  assert.equal(consentRows()[0].email_marketing_consent, false);
  assert.equal(consentRows()[0].brevo_sync_status, "failed");
});

// ===========================================================================
// Webhook: authentication and scope
// ===========================================================================
test("webhook rejects requests without the bearer token", async () => {
  const res = await postWebhook(webhookPayload(), "wrong-token");
  assert.equal(res.statusCode, 401);
  assert.equal(ledgerRows().length, 0);
  assert.equal(consentRows().length, 0);
  assert.equal(brevo.calls.length, 0);
});

test("webhook rejects a missing bearer header", async () => {
  const res = await postWebhook(webhookPayload(), null);
  assert.equal(res.statusCode, 401);
  assert.equal(ledgerRows().length, 0);
});

test("webhook in-scope unsubscribe records withdrawal and removes from our list only", async () => {
  seedUser();
  brevo.contacts.set(EMAIL, { id: 1, email: EMAIL, emailBlacklisted: false, listIds: [LIST_ID], listUnsubscribed: [] });

  const res = await postWebhook(webhookPayload());
  assert.equal(res.statusCode, 200);
  assert.deepEqual(json(res), { success: true, consent: false });

  const row = consentRows()[0];
  assert.equal(row.email_marketing_consent, false);
  assert.equal(row.consent_source, "brevo_webhook");
  assert.equal(row.brevo_sync_status, "synced");
  assert.equal(eventRows()[0].source, "brevo_webhook");
  assert.equal(ledgerRows()[0].status, "processed");

  assert.equal(puts().length, 1);
  assert.deepEqual(puts()[0].body, { unlinkListIds: [LIST_ID] });
  assert.equal(brevo.contacts.get(EMAIL).emailBlacklisted, false);
});

test("webhook event delivered twice is acknowledged as duplicate with no side effects", async () => {
  seedUser();
  brevo.contacts.set(EMAIL, { id: 1, email: EMAIL, emailBlacklisted: false, listIds: [LIST_ID], listUnsubscribed: [] });

  const first = await postWebhook(webhookPayload());
  assert.equal(first.statusCode, 200);

  const second = await postWebhook(webhookPayload());
  assert.equal(second.statusCode, 200);
  assert.deepEqual(json(second), { duplicate: true });

  assert.equal(ledgerRows().length, 1);
  assert.equal(consentRows().length, 1);
  assert.equal(eventRows().length, 1);
  assert.equal(brevo.calls.length, 1);
});

test("webhook with no matching RezLens user writes nothing but the ledger", async () => {
  db.rpcUserByEmail[EMAIL] = null;
  const res = await postWebhook(webhookPayload());
  assert.equal(res.statusCode, 200);
  assert.deepEqual(json(res), { ignored: "no_matching_user" });
  assert.equal(ledgerRows().length, 1);
  assert.equal(ledgerRows()[0].status, "processed");
  assert.equal(consentRows().length, 0);
  assert.equal(brevo.calls.length, 0);
});

test("webhook for another list only is ignored entirely", async () => {
  seedUser();
  const res = await postWebhook(webhookPayload({ list_id: [7] }));
  assert.equal(res.statusCode, 200);
  assert.deepEqual(json(res), { ignored: "out_of_scope" });
  assert.equal(ledgerRows().length, 0);
  assert.equal(consentRows().length, 0);
  assert.equal(eventRows().length, 0);
  assert.equal(brevo.calls.length, 0);
});

test("webhook with an unknown scope (no list_id) is handled conservatively as in-scope", async () => {
  seedUser();
  brevo.contacts.set(EMAIL, { id: 1, email: EMAIL, emailBlacklisted: false, listIds: [LIST_ID], listUnsubscribed: [] });

  const res = await postWebhook(webhookPayload({ list_id: undefined }));
  assert.equal(res.statusCode, 200);
  assert.deepEqual(json(res), { success: true, consent: false });
  assert.equal(consentRows()[0].email_marketing_consent, false);
  assert.deepEqual(puts()[0].body, { unlinkListIds: [LIST_ID] });
});

test("webhook whose list_id includes our list alongside others still processes", async () => {
  seedUser();
  brevo.contacts.set(EMAIL, { id: 1, email: EMAIL, emailBlacklisted: false, listIds: [LIST_ID], listUnsubscribed: [] });

  const res = await postWebhook(webhookPayload({ list_id: [7, LIST_ID] }));
  assert.equal(res.statusCode, 200);
  assert.deepEqual(json(res), { success: true, consent: false });
});

test("webhook with an invalid email is rejected before any write", async () => {
  const res = await postWebhook(webhookPayload({ email: "not-an-email" }));
  assert.equal(res.statusCode, 400);
  assert.equal(ledgerRows().length, 0);
  assert.equal(brevo.calls.length, 0);
});

// ===========================================================================
// Webhook: failure handling
// ===========================================================================
test("webhook with a missing Brevo contact still completes", async () => {
  seedUser();
  const res = await postWebhook(webhookPayload());
  assert.equal(res.statusCode, 200);
  assert.equal(json(res).success, true);
  assert.equal(consentRows()[0].email_marketing_consent, false);
  assert.equal(consentRows()[0].brevo_sync_status, "synced");
  assert.equal(puts().length, 1);
});

test("webhook marks sync failed and retries on persistent Brevo outage", async () => {
  seedUser();
  brevo.respond = () => ({ status: 500, json: { message: "boom" } });

  const res = await postWebhook(webhookPayload());
  assert.equal(res.statusCode, 502);
  assert.equal(json(res).error, "Partial sync; retrying");

  // Local withdrawal is recorded, but the row must not claim 'synced' and
  // the ledger stays 'received' so a redelivery retries.
  assert.equal(consentRows()[0].email_marketing_consent, false);
  assert.equal(consentRows()[0].brevo_sync_status, "failed");
  assert.equal(ledgerRows()[0].status, "received");
});

// ===========================================================================
// Scope classification unit tests (pure helpers).
// ===========================================================================
test("classifyMarketingUnsubscribe resolves scope from list_id", () => {
  assert.equal(classifyMarketingUnsubscribe({ list_id: [LIST_ID] }, LIST_ID), "marketing_list");
  assert.equal(classifyMarketingUnsubscribe({ list_id: [7, LIST_ID] }, LIST_ID), "marketing_list");
  assert.equal(classifyMarketingUnsubscribe({ list_id: [7] }, LIST_ID), "out_of_scope");
  assert.equal(classifyMarketingUnsubscribe({}, LIST_ID), "unknown");
  assert.equal(classifyMarketingUnsubscribe({ list_id: [] }, LIST_ID), "unknown");
  assert.equal(classifyMarketingUnsubscribe({ list_id: ["x"] }, LIST_ID), "unknown");
  assert.equal(classifyMarketingUnsubscribe({ list_id: "3" }, LIST_ID), "unknown");
  assert.equal(classifyMarketingUnsubscribe({ list_id: [LIST_ID] }, NaN), "unknown");
  assert.equal(classifyMarketingUnsubscribe({ list_id: [7] }, 0), "unknown");
});

test("buildMarketingUnsubscribeEventKey is stable per event and unique across events", () => {
  const a = webhookPayload();
  const b = webhookPayload();
  assert.equal(buildMarketingUnsubscribeEventKey(a, EMAIL), buildMarketingUnsubscribeEventKey(b, EMAIL));
  assert.notEqual(buildMarketingUnsubscribeEventKey(a, EMAIL), buildMarketingUnsubscribeEventKey(a, "other@x.com"));
  assert.notEqual(
    buildMarketingUnsubscribeEventKey(a, EMAIL),
    buildMarketingUnsubscribeEventKey(webhookPayload({ camp_id: 43 }), EMAIL)
  );
  assert.notEqual(
    buildMarketingUnsubscribeEventKey(a, EMAIL),
    buildMarketingUnsubscribeEventKey(webhookPayload({ ts_event: 1718000001 }), EMAIL)
  );
});

// ---------------------------------------------------------------------------
// Runner.
// ---------------------------------------------------------------------------
let passed = 0;
const failures = [];
for (const [name, fn] of tests) {
  resetAll();
  try {
    await fn();
    passed++;
    console.log(`ok     - ${name}`);
  } catch (err) {
    failures.push([name, err]);
    console.log(`FAIL   - ${name}`);
    console.log(`       ${err && err.message ? err.message.split("\n")[0] : err}`);
  }
}

console.log(`\n${passed}/${tests.length} passed`);
if (failures.length) {
  console.log("\nFailures:");
  for (const [name, err] of failures) {
    console.log(`\n--- ${name}\n${err.stack ?? err}`);
  }
  process.exit(1);
}
