import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptGarminKey, encryptGarminKey, encryptionSecret, keyHint } from "./key-crypto";

/** What Profil shows about the user's Garmin connection (never the key itself). */
export type GarminConnection = {
  source: "saved" | "env";
  hint: string | null;
  expires_on: string | null;
  last_sync_at: string | null;
  last_status: "ok" | "error" | null;
  last_error: string | null;
  /** false when the saved key can't be decrypted (server secret changed): paste it again */
  readable: boolean;
};

type Row = {
  user_id: string;
  key_encrypted: string;
  key_hint: string | null;
  expires_on: string | null;
  last_sync_at: string | null;
  last_status: "ok" | "error" | null;
  last_error: string | null;
};

const COLS = "user_id, key_encrypted, key_hint, expires_on, last_sync_at, last_status, last_error";

const ownerEnvKey = () => process.env.GARMIN_API_KEY?.trim() || null;

/** True while the migration 20261204010000_garmin_connections.sql has not been run. */
const missingTable = (e: { code?: string; message: string } | null) =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || /garmin_connections/.test(e.message));

/**
 * The signed-in user's Garmin key: their saved key, or for the owner the key in Vercel env (GARMIN_API_KEY).
 * `supabase` is the user's own client, RLS returns only their row.
 */
export async function loadGarminKey(
  supabase: SupabaseClient,
  isOwner: boolean,
): Promise<{ key: string | null; connection: GarminConnection | null }> {
  const { data, error } = await supabase.from("garmin_connections").select(COLS).maybeSingle();
  if (error && !missingTable(error)) throw new Error(`garmin_connections: ${error.message}`);
  const row = (data ?? null) as Row | null;
  if (row) {
    let key: string | null = null;
    try {
      key = decryptGarminKey(row.key_encrypted, encryptionSecret());
    } catch {
      // no server secret (preview deployment): treat the saved key as unreadable rather than crash
    }
    return {
      key,
      connection: {
        source: "saved",
        hint: row.key_hint,
        expires_on: row.expires_on,
        last_sync_at: row.last_sync_at,
        last_status: row.last_status,
        last_error: row.last_error,
        readable: key != null,
      },
    };
  }
  const env = isOwner ? ownerEnvKey() : null;
  return env
    ? { key: env, connection: { source: "env", hint: null, expires_on: null, last_sync_at: null, last_status: null, last_error: null, readable: true } }
    : { key: null, connection: null };
}

/** Save (or replace) the user's key, encrypted. RLS: only their own row. */
export async function saveGarminKey(supabase: SupabaseClient, key: string, expiresOn: string | null): Promise<string | null> {
  let secret: string;
  try {
    secret = encryptionSecret();
  } catch {
    // Preview deployments don't get the server secrets: say so instead of crashing the page.
    return "Na tomhle náhledu chybí serverový klíč pro šifrování. Ulož Garmin klíč na hlavní adrese aplikace.";
  }
  const { error } = await supabase.from("garmin_connections").upsert(
    {
      key_encrypted: encryptGarminKey(key, secret),
      key_hint: keyHint(key),
      expires_on: expiresOn,
      last_status: null,
      last_error: null,
    },
    { onConflict: "user_id" },
  );
  if (missingTable(error)) return "Chybí tabulka garmin_connections: spusť migraci 20261204010000_garmin_connections.sql.";
  return error ? error.message : null;
}

export async function deleteGarminKey(supabase: SupabaseClient): Promise<string | null> {
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return "Nejsi přihlášený.";
  const { error } = await supabase.from("garmin_connections").delete().eq("user_id", userId);
  return error ? error.message : null;
}

/**
 * For the hourly sync (secret key): everyone to sync, with their decrypted key, the ones synced longest ago first.
 * The owner's env key (GARMIN_API_KEY) is used when the owner saved no key, and goes first.
 */
export async function listSyncTargets(admin: SupabaseClient): Promise<{ userId: string; key: string | null }[]> {
  const [{ data: rows, error }, { data: owner }] = await Promise.all([
    admin.from("garmin_connections").select("user_id, key_encrypted").order("last_sync_at", { ascending: true, nullsFirst: true }),
    admin.from("app_owner").select("user_id").maybeSingle(),
  ]);
  if (error && !missingTable(error)) throw new Error(`garmin_connections: ${error.message}`);
  const secret = encryptionSecret();
  const targets = ((rows ?? []) as Pick<Row, "user_id" | "key_encrypted">[]).map((r) => ({
    userId: r.user_id,
    key: decryptGarminKey(r.key_encrypted, secret),
  }));
  const ownerId = owner?.user_id as string | undefined;
  const env = ownerEnvKey();
  if (ownerId && env && !targets.some((t) => t.userId === ownerId)) targets.unshift({ userId: ownerId, key: env });
  return targets;
}

/** Remember how the last sync went, shown in Profil. No-op for the owner's env key (no row). */
export async function recordSyncStatus(admin: SupabaseClient, userId: string, ok: boolean, error?: string) {
  await admin
    .from("garmin_connections")
    .update({ last_sync_at: new Date().toISOString(), last_status: ok ? "ok" : "error", last_error: ok ? null : (error ?? "").slice(0, 2000) })
    .eq("user_id", userId);
}
