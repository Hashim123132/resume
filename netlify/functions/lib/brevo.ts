/**
 * Shared Brevo (formerly Sendinblue) marketing-contact sync helpers.
 *
 * Runtime-agnostic on purpose: this module is imported by Node Netlify
 * Functions (marketing-consent, brevo-webhook) AND the Deno edge function
 * (signup-guard), so it uses only fetch/AbortController — no process.env,
 * no Deno.*, no node:*. Callers pass the API key and list id explicitly;
 * the key never reaches client code and is never logged.
 *
 * Brevo API behavior relied on (verified against developers.brevo.com):
 * - GET  /v3/contacts/{email}?identifierType=email_id -> contact or 404;
 *   response includes emailBlacklisted (global campaign suppression) and
 *   listIds (membership).
 * - POST /v3/contacts                                  -> create (+ listIds).
 * - PUT  /v3/contacts/{email}                          -> emailBlacklisted
 *   (set/unset global suppression), listIds (add), unlinkListIds (remove),
 *   attributes. Updating a contact's EMAIL attribute clears its blocklist
 *   status — we never send an EMAIL attribute update, so this cannot happen.
 * - POST /v3/contacts/lists/{listId}/contacts/add      -> { emails: [...] }.
 *
 * Safety rules:
 * - Scope: RezLens marketing == BREVO_MARKETING_LIST_ID only. App-initiated
 *   opt-outs remove the contact from that list; they NEVER set the global
 *   emailBlacklisted flag (other Brevo lists/sends are unaffected).
 * - Opt-in NEVER clears a global blacklist (emailBlacklisted=true) and NEVER
 *   re-adds a contact that holds an existing unsubscribe — global
 *   (emailBlacklisted) or list-level (listUnsubscribed contains our list id).
 *   Explicit consent adds a contact only when doing so overrides nothing.
 * - Opt-out removes the contact from the marketing list only. Missing
 *   contacts are tolerated. Does not affect Supabase Auth emails
 *   (verification, password resets), which never go through Brevo.
 */

const BREVO_API_BASE = "https://api.brevo.com/v3";

const REQUEST_TIMEOUT_MS = 5000;
const MAX_ATTEMPTS = 3;
const MAX_BACKOFF_MS = 2000;

export type BrevoOptInStatus =
  | "created" // no contact existed; created and added to the list
  | "added_to_list" // contact existed, free to subscribe; added to the list
  | "already_listed" // contact existed, already on the list (idempotent)
  | "respected_existing_unsubscribe"; // global blacklist or list-level
    // unsubscribe held by Brevo; contact left exactly as-is

export type BrevoOptOutStatus = "unsubscribed" | "not_found";

export class BrevoError extends Error {
  readonly retryable: boolean;
  readonly status?: number;

  constructor(message: string, opts: { retryable?: boolean; status?: number } = {}) {
    super(message);
    this.name = "BrevoError";
    this.retryable = opts.retryable ?? false;
    this.status = opts.status;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

interface BrevoResponseBody {
  code?: string | number;
  message?: string;
}

async function request(
  apiKey: string,
  method: string,
  path: string,
  body?: unknown
): Promise<{ status: number; json: any }> {
  const url = `${BREVO_API_BASE}${path}`;
  let lastError = new BrevoError("Brevo request failed", { retryable: true });

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        method,
        headers: {
          "api-key": apiKey,
          "content-type": "application/json",
          accept: "application/json",
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });

      const text = await res.text();
      let json: any = null;
      if (text) {
        try {
          json = JSON.parse(text);
        } catch {
          json = null;
        }
      }

      if (res.status === 429 || res.status >= 500) {
        const retryAfterHeader = res.headers.get("retry-after");
        const retryAfterMs = retryAfterHeader
          ? Math.min(Number(retryAfterHeader) * 1000 || 0, MAX_BACKOFF_MS)
          : 0;
        lastError = new BrevoError(
          `Brevo ${method} ${path} failed with HTTP ${res.status}${
            json?.message ? `: ${json.message}` : ""
          }`,
          { retryable: true, status: res.status }
        );
        if (attempt < MAX_ATTEMPTS - 1) {
          await sleep(retryAfterMs || 250 * 2 ** attempt);
          continue;
        }
        throw lastError;
      }

      if (!res.ok) {
        // 4xx other than 429: deterministic client-side problem, do not retry.
        throw new BrevoError(
          `Brevo ${method} ${path} rejected with HTTP ${res.status}${
            json?.message ? `: ${json.message}` : ""
          }`,
          { retryable: false, status: res.status }
        );
      }

      return { status: res.status, json };
    } catch (err: any) {
      if (err instanceof BrevoError) {
        if (!err.retryable) throw err;
        lastError = err;
      } else {
        // Network failure or abort/timeout.
        lastError = new BrevoError(
          `Brevo ${method} ${path} network error: ${err?.message || "unknown"}`,
          { retryable: true }
        );
      }
      if (attempt < MAX_ATTEMPTS - 1) {
        await sleep(250 * 2 ** attempt);
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError;
}

export interface BrevoContact {
  id: number;
  email?: string;
  emailBlacklisted: boolean;
  listIds: number[];
  listUnsubscribed?: number[];
}

export async function getBrevoContact(apiKey: string, email: string): Promise<BrevoContact | null> {
  try {
    const { status, json } = await request(
      apiKey,
      "GET",
      `/contacts/${encodeURIComponent(normalizeEmail(email))}?identifierType=email_id`
    );
    if (status === 404) return null;
    return json as BrevoContact;
  } catch (err: any) {
    if (err instanceof BrevoError && err.status === 404) return null;
    throw err;
  }
}

function buildAttributes(
  firstName?: string,
  lastName?: string
): Record<string, string> | undefined {
  const attributes: Record<string, string> = {};
  if (typeof firstName === "string" && firstName.trim()) {
    attributes.FIRSTNAME = firstName.trim().slice(0, 80);
  }
  if (typeof lastName === "string" && lastName.trim()) {
    attributes.LASTNAME = lastName.trim().slice(0, 80);
  }
  return Object.keys(attributes).length > 0 ? attributes : undefined;
}

function assertValidListId(listId: number): void {
  if (!Number.isInteger(listId) || listId <= 0) {
    throw new BrevoError("Invalid Brevo marketing list id", { retryable: false });
  }
}

export interface OptInOptions {
  firstName?: string;
  lastName?: string;
}

/**
 * Opt a user in to Brevo marketing: create/update the contact and ensure
 * list membership — without overriding any suppression Brevo already holds.
 *
 * Never overrides:
 * - a global blacklist (emailBlacklisted=true), and
 * - a list-level unsubscribe for our list (listUnsubscribed contains listId).
 *
 * In those cases the contact is left exactly as-is and
 * 'respected_existing_unsubscribe' is returned so the caller can report the
 * conflict. An explicit re-opt-in therefore only adds a contact back to the
 * RezLens list when doing so overrides nothing.
 */
export async function syncMarketingOptIn(
  apiKey: string,
  listId: number,
  email: string,
  options: OptInOptions = {}
): Promise<{ status: BrevoOptInStatus }> {
  assertValidListId(listId);
  const normalizedEmail = normalizeEmail(email);
  const attributes = buildAttributes(options.firstName, options.lastName);
  const contact = await getBrevoContact(apiKey, normalizedEmail);

  if (!contact) {
    await request(apiKey, "POST", "/contacts", {
      email: normalizedEmail,
      listIds: [listId],
      ...(attributes ? { attributes } : {}),
    });
    return { status: "created" };
  }

  if (contact.emailBlacklisted) {
    // Global suppression: never clear it, never add to any list.
    return { status: "respected_existing_unsubscribe" };
  }

  const unsubscribedFromOurList =
    Array.isArray(contact.listUnsubscribed) && contact.listUnsubscribed.includes(listId);
  if (unsubscribedFromOurList) {
    // List-level unsubscribe recorded by Brevo (e.g. campaign footer).
    // Adding them back would violate that unsubscribe — respect it.
    return { status: "respected_existing_unsubscribe" };
  }

  const alreadyOnList = Array.isArray(contact.listIds) && contact.listIds.includes(listId);

  if (!alreadyOnList) {
    const { json } = await request(
      apiKey,
      "POST",
      `/contacts/lists/${listId}/contacts/add`,
      { emails: [normalizedEmail] }
    );
    const failed: unknown[] = json?.failure ?? [];
    const failedEmails = failed.filter((f): f is string => typeof f === "string").map(normalizeEmail);
    if (failedEmails.includes(normalizedEmail)) {
      throw new BrevoError("Brevo refused to add the contact to the marketing list", {
        retryable: false,
      });
    }
  }

  if (attributes) {
    await request(apiKey, "PUT", `/contacts/${encodeURIComponent(normalizedEmail)}?identifierType=email_id`, {
      attributes,
    });
  }

  return { status: alreadyOnList ? "already_listed" : "added_to_list" };
}

/**
 * Opt a user out of RezLens marketing: remove them from the RezLens
 * marketing list ONLY. The global email blacklist (emailBlacklisted) is
 * deliberately NOT set — an app-level opt-out must not suppress other
 * Brevo lists or sends.
 *
 * Idempotent (unlinking a contact that is not on the list succeeds).
 * Missing contacts (404) are treated as success — nothing to remove.
 * Does not touch Supabase Auth transactional emails.
 */
export async function syncMarketingOptOut(
  apiKey: string,
  listId: number,
  email: string
): Promise<{ status: BrevoOptOutStatus }> {
  assertValidListId(listId);
  const normalizedEmail = normalizeEmail(email);

  try {
    await request(apiKey, "PUT", `/contacts/${encodeURIComponent(normalizedEmail)}?identifierType=email_id`, {
      unlinkListIds: [listId],
    });
    return { status: "unsubscribed" };
  } catch (err: any) {
    if (err instanceof BrevoError && err.status === 404) {
      // Contact does not exist in Brevo — already unreachable for our list.
      return { status: "not_found" };
    }
    throw err;
  }
}
