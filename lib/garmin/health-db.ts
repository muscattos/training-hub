import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/calendar/dates";
import { fetchHealthRange, HEALTH_RANGE_DAYS, type DailyHealth } from "./health";

/** Columns of daily_health that exist before migration 20261201020000. */
const BASE_COLUMNS = ["date", "resting_hr", "hrv_ms", "sleep_s", "body_battery", "stress"] as const;

export type HealthSyncResult = { ok: true; days: number; partial: boolean } | { ok: false; message: string };

/** Rows that carry at least one value (an empty day would overwrite nothing useful). */
const hasData = (r: DailyHealth) => Object.entries(r).some(([k, v]) => k !== "date" && v != null);

/**
 * Upsert health rows by date. If the new columns are not there yet (migration not run),
 * store just the base columns so the sync keeps working; `partial` tells the caller.
 */
export async function saveDailyHealth(supabase: SupabaseClient, rows: DailyHealth[]): Promise<HealthSyncResult> {
  const data = rows.filter(hasData);
  if (!data.length) return { ok: true, days: 0, partial: false };
  const { error } = await supabase.from("daily_health").upsert(data, { onConflict: "user_id,date" });
  if (!error) return { ok: true, days: data.length, partial: false };
  if (!/column/i.test(error.message)) return { ok: false, message: error.message };
  const base = data.map((r) => Object.fromEntries(BASE_COLUMNS.map((k) => [k, r[k]])));
  const retry = await supabase.from("daily_health").upsert(base, { onConflict: "user_id,date" });
  return retry.error ? { ok: false, message: retry.error.message } : { ok: true, days: data.length, partial: true };
}

/** Fetch [from, to] from Garmin in chunks of HEALTH_RANGE_DAYS and store it. */
export async function syncDailyHealth(
  supabase: SupabaseClient,
  token: string,
  from: string,
  to: string,
): Promise<HealthSyncResult> {
  let days = 0;
  let partial = false;
  for (let start = from; start <= to; start = addDays(start, HEALTH_RANGE_DAYS)) {
    const end = addDays(start, HEALTH_RANGE_DAYS - 1) < to ? addDays(start, HEALTH_RANGE_DAYS - 1) : to;
    const r = await saveDailyHealth(supabase, await fetchHealthRange(token, start, end));
    if (!r.ok) return r;
    days += r.days;
    partial ||= r.partial;
  }
  return { ok: true, days, partial };
}

/** Health row for one day, or null (also when the table or columns are missing). */
export async function loadDailyHealth(supabase: SupabaseClient, date: string): Promise<Partial<DailyHealth> | null> {
  const { data, error } = await supabase.from("daily_health").select("*").eq("date", date).maybeSingle();
  return error ? null : ((data as Partial<DailyHealth> | null) ?? null);
}
