import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/calendar/dates";
import { loadReadiness } from "@/lib/checkin/queries";
import type { HealthRow } from "./series";

/** Watch data and check-in readiness of the last `days` days. Missing tables give empty lists, not errors. */
export async function loadHealth(
  supabase: SupabaseClient,
  today: string,
  days = 90,
): Promise<{ rows: HealthRow[]; readiness: { date: string; score: number }[] }> {
  const from = addDays(today, -days + 1);
  const [health, readiness] = await Promise.all([
    supabase
      .from("daily_health")
      .select("date, resting_hr, hrv_ms, sleep_s, sleep_score, body_battery, weight_kg")
      .gte("date", from)
      .lte("date", today)
      .order("date"),
    loadReadiness(supabase, from, today),
  ]);
  const num = (v: unknown) => (v == null ? null : Number(v));
  const rows = (health.data ?? []).map((r) => ({
    date: r.date as string,
    resting_hr: num(r.resting_hr),
    hrv_ms: num(r.hrv_ms),
    sleep_s: num(r.sleep_s),
    sleep_score: num(r.sleep_score),
    body_battery: num(r.body_battery),
    weight_kg: num(r.weight_kg),
  }));
  return { rows, readiness: readiness.ready ? readiness.series.map((d) => ({ date: d.date, score: d.score })) : [] };
}
