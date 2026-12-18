/**
 * In-memory mock of the supabase-js client exposed by
 * netlify/functions/lib/supabaseClient.ts, shared between the handlers
 * (via the resolve hook in tests/brevo-marketing.test.mjs) and the test
 * assertions (imported directly here — same file URL = same module).
 *
 * Supports only the query chains the marketing and AFS handlers use:
 *   from(t).insert(row) [.select().single()]
 *   from(t).upsert(row, { onConflict })
 *   from(t).update(row).eq(col, val) [.select()]
 *   from(t).select(cols).eq(col, val) [.maybeSingle() | .single()]
 *   rpc(name, args), auth.getUser(token), auth.admin.getUserById(id)
 *
 * AFS extras: partial unique index emulation (one pending reservation per
 * user) and failWhen error injection for database-failure tests.
 */

import { randomUUID } from "node:crypto";

export const state = {
  tables: {
    marketing_consent: [],
    marketing_consent_events: [],
    brevo_webhook_events: [],
    afs_trigger_reservations: [],
    resumes: [],
  },
  /** Primary keys enforced per table (insert rejects duplicates with 23505). */
  pks: {
    brevo_webhook_events: "event_key",
    afs_trigger_reservations: "id",
  },
  /**
   * Partial unique indexes: table -> [{ name, test(existing, incoming) }].
   * Mirrors Postgres CREATE UNIQUE INDEX ... WHERE for AFS reservations
   * (at most one pending row per user).
   */
  partialUnique: {
    afs_trigger_reservations: [
      {
        name: "afs_trigger_one_pending_per_user",
        test: (existing, incoming) =>
          incoming.status === "pending" &&
          existing.status === "pending" &&
          existing.user_id === incoming.user_id,
      },
    ],
  },
  /**
   * Error injection: (entry) => { code?, message } | null.
   * entry = { table, op, payload, filters }. Applied before the operation.
   */
  failWhen: null,
  usersById: {},
  /** email -> user id (or null) returned by lemonsqueezy_user_id_by_email. */
  rpcUserByEmail: {},
  rpcError: null,
  authToken: null,
  authUser: null,
  /** Every operation for assertions: { table, op, payload, filters }. */
  log: [],
};

export function resetState() {
  state.tables.marketing_consent = [];
  state.tables.marketing_consent_events = [];
  state.tables.brevo_webhook_events = [];
  state.tables.afs_trigger_reservations = [];
  state.tables.resumes = [];
  state.pks = {
    brevo_webhook_events: "event_key",
    afs_trigger_reservations: "id",
  };
  state.partialUnique = {
    afs_trigger_reservations: [
      {
        name: "afs_trigger_one_pending_per_user",
        test: (existing, incoming) =>
          incoming.status === "pending" &&
          existing.status === "pending" &&
          existing.user_id === incoming.user_id,
      },
    ],
  };
  state.failWhen = null;
  state.usersById = {};
  state.rpcUserByEmail = {};
  state.rpcError = null;
  state.authToken = null;
  state.authUser = null;
  state.log = [];
}

class Builder {
  constructor(table) {
    this.table = table;
    this.op = null;
    this.payload = null;
    this.upsertOpts = null;
    this.filters = [];
    this.returning = false;
  }
  insert(payload) {
    this.op = "insert";
    this.payload = payload;
    return this;
  }
  upsert(payload, opts) {
    this.op = "upsert";
    this.payload = payload;
    this.upsertOpts = opts;
    return this;
  }
  update(payload) {
    this.op = "update";
    this.payload = payload;
    return this;
  }
  select() {
    // Chained after insert/update it marks "returning"; as the first call
    // after from() it is a plain read.
    if (!this.op) this.op = "select";
    this.returning = true;
    return this;
  }
  eq(col, val) {
    this.filters.push([col, val]);
    return this;
  }

  matches(row) {
    return this.filters.every(([c, v]) => row[c] === v);
  }

  exec() {
    const table = state.tables[this.table];
    if (!table) throw new Error(`mock supabase: unknown table ${this.table}`);
    const payload = this.payload;
    const entry = {
      table: this.table,
      op: this.op,
      payload: payload ? JSON.parse(JSON.stringify(payload)) : null,
      filters: [...this.filters],
    };
    state.log.push(entry);

    if (state.failWhen) {
      const injected = state.failWhen(entry);
      if (injected) return Promise.resolve({ data: null, error: injected });
    }

    if (this.op === "insert") {
      const rows = Array.isArray(payload) ? payload : [payload];
      const pk = state.pks[this.table];
      if (pk === "id") {
        for (const row of rows) {
          if (!row.id) row.id = randomUUID();
        }
      }
      if (pk) {
        for (const row of rows) {
          if (table.some((r) => r[pk] === row[pk])) {
            return Promise.resolve({
              data: null,
              error: { code: "23505", message: `duplicate key value (${row[pk]})` },
            });
          }
        }
      }
      for (const constraint of state.partialUnique[this.table] ?? []) {
        for (const row of rows) {
          if (table.some((r) => constraint.test(r, row))) {
            return Promise.resolve({
              data: null,
              error: { code: "23505", message: `duplicate key value (${constraint.name})` },
            });
          }
        }
      }
      table.push(...rows);
      return Promise.resolve({
        data: this.returning ? rows.length === 1 ? rows[0] : rows : null,
        error: null,
      });
    }

    if (this.op === "upsert") {
      const key = this.upsertOpts?.onConflict;
      const existing = key ? table.find((r) => r[key] === payload[key]) : undefined;
      if (existing) Object.assign(existing, payload);
      else table.push(payload);
      return Promise.resolve({ data: null, error: null });
    }

    if (this.op === "update") {
      const rows = table.filter((r) => this.matches(r));
      for (const row of rows) Object.assign(row, payload);
      return Promise.resolve({
        data: this.returning ? rows : null,
        error: null,
      });
    }

    if (this.op === "select") {
      return Promise.resolve({ data: table.filter((r) => this.matches(r)), error: null });
    }

    return Promise.resolve({ data: null, error: { message: `unsupported op ${this.op}` } });
  }

  then(onFulfilled, onRejected) {
    return this.exec().then(onFulfilled, onRejected);
  }
  catch(onRejected) {
    return this.exec().catch(onRejected);
  }

  async maybeSingle() {
    const { data, error } = await this.exec();
    if (error) return { data: null, error };
    const rows = Array.isArray(data) ? data : data ? [data] : [];
    return { data: rows[0] ?? null, error: null };
  }
  async single() {
    const { data, error } = await this.exec();
    if (error) return { data: null, error };
    const rows = Array.isArray(data) ? data : data ? [data] : [];
    if (rows.length !== 1) {
      return { data: null, error: { code: "PGRST116", message: `expected 1 row, got ${rows.length}` } };
    }
    return { data: rows[0], error: null };
  }
}

export const supabase = {
  from(table) {
    return new Builder(table);
  },
  async rpc(_name, args) {
    if (state.rpcError) return { data: null, error: state.rpcError };
    const email = String(args?.p_email ?? "").trim().toLowerCase();
    return { data: state.rpcUserByEmail[email] ?? null, error: null };
  },
  auth: {
    async getUser(token) {
      if (state.authToken && token === state.authToken && state.authUser) {
        return { data: { user: state.authUser }, error: null };
      }
      return { data: { user: null }, error: { message: "invalid token" } };
    },
    admin: {
      async getUserById(id) {
        const user = state.usersById[id];
        if (user) return { data: { user }, error: null };
        return { data: { user: null }, error: { message: "user not found" } };
      },
    },
  },
};
