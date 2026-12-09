/**
 * The address a user pastes for their work calendar: Google Calendar's "secret address in iCal format"
 * (https://calendar.google.com/calendar/ical/<calendar>/private-<key>/basic.ics). Only Google's host is
 * accepted, so the server never fetches an address someone made up (no requests to other servers).
 */

export const ALLOWED_HOSTS = ["calendar.google.com"] as const;

/** Cleaned https address, or null when it is not a Google Calendar iCal address. */
export function normalizeCalendarUrl(raw: unknown): string | null {
  let text = String(raw ?? "").trim().replace(/\s+/g, "");
  if (/^webcals?:\/\//i.test(text)) text = text.replace(/^webcals?:\/\//i, "https://");
  if (text.length < 20 || text.length > 2000) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  if (!(ALLOWED_HOSTS as readonly string[]).includes(url.hostname.toLowerCase())) return null;
  if (!/^\/calendar\/ical\/[^/]+\/[^/]+\/[^/]+\.ics$/i.test(url.pathname)) return null;
  url.hash = "";
  return url.toString();
}

/** Which calendar it is, without the secret part: "jakub@firma.cz" from …/ical/jakub%40firma.cz/private-…/basic.ics. */
export function calendarHint(url: string): string {
  try {
    const id = decodeURIComponent(new URL(url).pathname.split("/")[3] ?? "");
    return id.slice(0, 80) || "Google kalendář";
  } catch {
    return "Google kalendář";
  }
}

/** True for the "private-…" secret address; the public one only works for a calendar shared publicly. */
export function isSecretAddress(url: string): boolean {
  return /\/private-[^/]+\//i.test(new URL(url).pathname);
}
