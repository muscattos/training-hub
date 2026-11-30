/** Cheap format check before touching the database. */
export function isShareTokenFormat(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{32,128}$/.test(token);
}

export const DEFAULT_PRIVACY_ZONE_M = 300;

/** Parse the privacy zone field (metres, 0–5000, matches the DB check). */
export function parsePrivacyZone(value: FormDataEntryValue | null): number | null {
  const s = typeof value === "string" ? value.trim() : "";
  if (s === "") return DEFAULT_PRIVACY_ZONE_M;
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n <= 5000 ? n : null;
}
