import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptStoredSecret, encryptGarminKey, encryptionSecret } from "@/lib/garmin/key-crypto";
import { shiftsInRange, type Shift } from "./ics";
import { calendarHint } from "./url";

const PURPOSE = "work-calendar-url/v1" as const;
/** How long one download of the calendar is reused (seconds). A changed shift shows up at most this late. */
export const REFRESH_S = 120;

/** What Profil shows about the work calendar (never the address itself). */
export type WorkCalendar = { hint: string | null; show_to_coach: boolean; readable: boolean };

type Row = { url_encrypted: string; url_hint: string | null; show_to_coach: boolean };

/** True while the migration 20261209000000_work_calendars.sql has not been run. */
const missingTable = (e: { code?: string; message: string } | null) =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || /work_calendars/.test(e.message));

/** Reads with GARMIN_KEY_SECRET first, then the legacy Supabase secrets (addresses saved before it was set). */
function decrypt(blob: string): string | null {
  try {
    return decryptStoredSecret(blob, PURPOSE)?.plain ?? null;
  } catch {
    return null; // no server secret (preview deployment)
  }
}

async function loadRow(supabase: SupabaseClient): Promise<{ row: Row | null; tableMissing: boolean }> {
  const { data, error } = await supabase.from("work_calendars").select("url_encrypted, url_hint, show_to_coach").maybeSingle();
  if (missingTable(error)) return { row: null, tableMissing: true };
  if (error) throw new Error(`work_calendars: ${error.message}`);
  return { row: (data ?? null) as Row | null, tableMissing: false };
}

/** For Profil. `tableMissing` = the SQL has not been run yet. */
export async function loadWorkCalendar(supabase: SupabaseClient): Promise<{ calendar: WorkCalendar | null; tableMissing: boolean }> {
  const { row, tableMissing } = await loadRow(supabase);
  if (!row) return { calendar: null, tableMissing };
  return { calendar: { hint: row.url_hint, show_to_coach: row.show_to_coach, readable: decrypt(row.url_encrypted) != null }, tableMissing };
}

export async function saveWorkCalendar(supabase: SupabaseClient, url: string, showToCoach: boolean): Promise<string | null> {
  let secret: string;
  try {
    secret = encryptionSecret();
  } catch {
    return "Na tomhle náhledu chybí serverový klíč pro šifrování. Ulož adresu na hlavní adrese aplikace.";
  }
  const { error } = await supabase
    .from("work_calendars")
    .upsert(
      { url_encrypted: encryptGarminKey(url, secret, PURPOSE), url_hint: calendarHint(url), show_to_coach: showToCoach },
      { onConflict: "user_id" },
    );
  if (missingTable(error)) return "Chybí tabulka work_calendars: spusť v Supabase SQL 20261209000000_work_calendars.sql.";
  return error ? error.message : null;
}

export async function setWorkCalendarCoach(supabase: SupabaseClient, userId: string, showToCoach: boolean): Promise<string | null> {
  const { error } = await supabase.from("work_calendars").update({ show_to_coach: showToCoach }).eq("user_id", userId);
  return error ? error.message : null;
}

export async function deleteWorkCalendar(supabase: SupabaseClient, userId: string): Promise<string | null> {
  const { error } = await supabase.from("work_calendars").delete().eq("user_id", userId);
  return error ? error.message : null;
}

export type FetchResult = { ok: true; ics: string } | { ok: false; message: string };

/** Download the calendar. Reused for REFRESH_S seconds so opening several pages doesn't hit Google every time. */
export async function fetchCalendar(url: string, opts: { fresh?: boolean } = {}): Promise<FetchResult> {
  try {
    const res = await fetch(url, {
      ...(opts.fresh ? { cache: "no-store" as const } : { next: { revalidate: REFRESH_S } }),
      headers: { Accept: "text/calendar" },
      redirect: "error", // Google answers directly; a redirect would mean a login page
      signal: AbortSignal.timeout(5000),
    });
    if (res.status === 404) return { ok: false, message: "Google kalendář nenašel. Adresa je špatně nebo byla v Googlu vygenerována znovu." };
    if (!res.ok) return { ok: false, message: `Google odpověděl chybou ${res.status}.` };
    const ics = await res.text();
    if (!ics.includes("BEGIN:VCALENDAR")) return { ok: false, message: "Na adrese není kalendář ve formátu iCal." };
    return { ok: true, ics };
  } catch (e) {
    const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    return { ok: false, message: timeout ? "Google kalendář neodpověděl včas." : "Kalendář se nepodařilo stáhnout." };
  }
}

export type ShiftsResult = { shifts: Shift[]; error: string | null };

/**
 * The user's shifts for Prague days [start, end). Never throws: without a calendar (or before the SQL)
 * it is just no shifts, so the training calendar always loads.
 * `forCoach`: the share view only gets shifts when the user allowed it.
 */
export async function loadShifts(supabase: SupabaseClient, start: string, end: string, opts: { forCoach?: boolean } = {}): Promise<ShiftsResult> {
  try {
    const { row } = await loadRow(supabase);
    if (!row || (opts.forCoach && !row.show_to_coach)) return { shifts: [], error: null };
    const url = decrypt(row.url_encrypted);
    if (!url) return { shifts: [], error: "Adresu pracovního kalendáře nejde přečíst, vlož ji v Profilu znovu." };
    const r = await fetchCalendar(url);
    if (!r.ok) return { shifts: [], error: r.message };
    return { shifts: shiftsInRange(r.ics, start, end), error: null };
  } catch {
    return { shifts: [], error: "Pracovní kalendář se nepodařilo načíst." };
  }
}
