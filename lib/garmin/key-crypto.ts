import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/**
 * Garmin Personal API keys are stored encrypted (AES-256-GCM). The encryption key is derived from a
 * server-only secret: GARMIN_KEY_SECRET if set, otherwise the Supabase secret key that the server already has.
 * Reading also tries the Supabase secrets as legacy fallbacks, so setting GARMIN_KEY_SECRET later keeps old keys
 * readable; callers re-encrypt such keys with the current secret (see `decryptStoredSecret`).
 * Server only: never import this from a client component.
 */

const VERSION = "v1";

/** What is encrypted; each purpose gets its own derived key. */
export type SecretPurpose = "garmin-personal-api-key/v1" | "work-calendar-url/v1";

function aesKey(secret: string, purpose: SecretPurpose): Buffer {
  return Buffer.from(hkdfSync("sha256", secret, "training-hub", purpose, 32));
}

export function encryptGarminKey(plain: string, secret: string, purpose: SecretPurpose = "garmin-personal-api-key/v1"): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", aesKey(secret, purpose), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [VERSION, iv.toString("base64"), cipher.getAuthTag().toString("base64"), data.toString("base64")].join(":");
}

/** The plain key, or null when the blob is damaged or was encrypted with another secret. */
export function decryptGarminKey(blob: string, secret: string, purpose: SecretPurpose = "garmin-personal-api-key/v1"): string | null {
  const [version, iv, tag, data] = blob.split(":");
  if (version !== VERSION || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", aesKey(secret, purpose), Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export function encryptionSecret(env: Record<string, string | undefined> = process.env): string {
  const s = env.GARMIN_KEY_SECRET || env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  if (!s || s.length < 16) throw new Error("Missing GARMIN_KEY_SECRET / SUPABASE_SECRET_KEY for encrypting Garmin keys.");
  return s;
}

/**
 * Secrets to try when decrypting, current first. When GARMIN_KEY_SECRET is set, the Supabase secrets follow as
 * legacy fallbacks (values written before GARMIN_KEY_SECRET existed). Duplicates and too-short values are skipped.
 */
export function decryptionSecrets(env: Record<string, string | undefined> = process.env): string[] {
  const current = encryptionSecret(env);
  const out = [current];
  for (const s of [env.SUPABASE_SECRET_KEY, env.SUPABASE_SERVICE_ROLE_KEY]) {
    if (s && s.length >= 16 && !out.includes(s)) out.push(s);
  }
  return out;
}

/**
 * Decrypt with the first secret that works. `legacy` is true when only a fallback secret could read it:
 * the caller should re-encrypt the value with `secrets[0]` and save it back.
 */
export function decryptWithSecrets(
  blob: string,
  secrets: readonly string[],
  purpose: SecretPurpose = "garmin-personal-api-key/v1",
): { plain: string; legacy: boolean } | null {
  for (let i = 0; i < secrets.length; i++) {
    const plain = decryptGarminKey(blob, secrets[i], purpose);
    if (plain != null) return { plain, legacy: i > 0 };
  }
  return null;
}

/**
 * Decrypt a stored value using the env's secrets. `reencrypted` is set (encrypted with the current secret) when the
 * value was readable only with a legacy secret, so the caller can save it back. Throws when no secret is configured.
 */
export function decryptStoredSecret(
  blob: string,
  purpose: SecretPurpose = "garmin-personal-api-key/v1",
  env: Record<string, string | undefined> = process.env,
): { plain: string; reencrypted: string | null } | null {
  const secrets = decryptionSecrets(env);
  const r = decryptWithSecrets(blob, secrets, purpose);
  if (!r) return null;
  return { plain: r.plain, reencrypted: r.legacy ? encryptGarminKey(r.plain, secrets[0], purpose) : null };
}

/** Last 4 characters, so the user can tell which key is saved without seeing it. */
export function keyHint(key: string): string {
  return key.slice(-4);
}

/** Clean what was pasted: no spaces or line breaks, a sane length. Returns null for something that can't be a key. */
export function normalizePastedKey(raw: unknown): string | null {
  const key = String(raw ?? "").replace(/\s+/g, "");
  return key.length >= 16 && key.length <= 2000 ? key : null;
}
