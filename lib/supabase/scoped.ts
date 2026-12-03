import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Server code that runs with the secret key (the coach's share view, the Garmin cron) bypasses RLS,
 * so on its own it would see every user's rows. `scopeToUser` wraps that client so every query
 * behaves as if RLS were on for one user:
 *   - select / update / delete get `user_id = <userId>` added,
 *   - insert / upsert get `user_id` filled in,
 *   - `readOnly` (share view) refuses every write and only allows Storage downloads.
 * The existing query helpers (lib/…/queries.ts) take a SupabaseClient, so they work unchanged.
 */

/** Tables where the user column is called owner_id and rows without an owner are built-in (shared with everyone). */
const OWNER_ID_TABLES = new Set(["exercises", "session_templates"]);

type Row = Record<string, unknown>;
// Only the few builder methods we wrap; everything else is reached through the real builder they return.
type Filterable = { eq(col: string, v: unknown): Filterable; or(filter: string): Filterable };
type TableBuilder = {
  select(...args: unknown[]): Filterable;
  insert(values: Row | Row[], opts?: unknown): unknown;
  upsert(values: Row | Row[], opts?: unknown): unknown;
  update(values: Row, opts?: unknown): Filterable;
  delete(opts?: unknown): Filterable;
};

export class ScopeError extends Error {
  constructor(what: string) {
    super(`User-scoped client: ${what} is not allowed.`);
  }
}

export function scopeToUser(client: SupabaseClient, userId: string, opts: { readOnly?: boolean } = {}): SupabaseClient {
  if (!userId) throw new Error("scopeToUser needs a user id.");
  const readOnly = opts.readOnly ?? false;

  const table = (name: string): TableBuilder => {
    const real = client.from(name) as unknown as TableBuilder;
    const ownerCol = OWNER_ID_TABLES.has(name);
    const col = ownerCol ? "owner_id" : "user_id";
    const own = (q: Filterable) => (ownerCol ? q.or(`owner_id.is.null,owner_id.eq.${userId}`) : q.eq("user_id", userId));
    const stamp = (v: Row | Row[]) => (Array.isArray(v) ? v.map((r) => ({ ...r, [col]: userId })) : { ...v, [col]: userId });
    const deny = (what: string) => () => {
      throw new ScopeError(`${what} on ${name} (read-only)`);
    };
    return {
      select: (...args) => own(real.select(...args)),
      insert: readOnly ? deny("insert") : (v, o) => real.insert(stamp(v), o),
      upsert: readOnly ? deny("upsert") : (v, o) => real.upsert(stamp(v), o),
      // writes never touch built-in rows: owner_id must match exactly
      update: readOnly ? deny("update") : (v, o) => real.update(v, o).eq(col, userId),
      delete: readOnly ? deny("delete") : (o) => real.delete(o).eq(col, userId),
    };
  };

  const storage = readOnly
    ? { from: (bucket: string) => ({ download: (path: string) => client.storage.from(bucket).download(path) }) }
    : client.storage;

  return new Proxy(client, {
    get(target, prop) {
      if (prop === "from") return table;
      if (prop === "storage") return storage;
      // rpc and schema() would run without the user filter
      if (prop === "rpc" || prop === "schema" || (readOnly && prop === "auth")) return deny(String(prop));
      // the client class uses private fields, so methods must run on the real object, not on the proxy
      const value = Reflect.get(target, prop);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

function deny(what: string) {
  return () => {
    throw new ScopeError(what);
  };
}
