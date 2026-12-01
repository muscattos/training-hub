import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, localDay } from "@/lib/calendar/dates";
import {
  BASELINE_DAYS,
  readinessAlerts,
  readinessSeries,
  weekTrend,
  type Alert,
  type Checkin,
  type ReadinessDay,
  type Trend,
  type WatchSignals,
} from "./score";

const COLUMNS =
  "date, sleep_quality, fatigue, soreness, stress, mood, motivation, sleep_hours, resting_hr, weight_kg, pains, note" as const;

export type CheckinLoad = { ready: true; checkins: Checkin[] } | { ready: false; error: string };

function normalize(row: Record<string, unknown>): Checkin {
  const num = (v: unknown) => (v == null ? null : Number(v));
  return {
    ...(row as unknown as Checkin),
    // numeric columns come back as strings from PostgREST
    sleep_hours: num(row.sleep_hours),
    weight_kg: num(row.weight_kg),
    resting_hr: num(row.resting_hr),
    pains: Array.isArray(row.pains) ? (row.pains as Checkin["pains"]) : [],
  };
}

/** Check-ins with date in [from, to]. Reports a missing table instead of throwing, so pages still render before the SQL is run. */
export async function loadCheckins(supabase: SupabaseClient, from: string, to: string): Promise<CheckinLoad> {
  const { data, error } = await supabase
    .from("daily_checkins")
    .select(COLUMNS)
    .gte("date", from)
    .lte("date", to)
    .order("date");
  if (error) return { ready: false, error: error.message };
  return { ready: true, checkins: (data ?? []).map((r) => normalize(r as Record<string, unknown>)) };
}

/**
 * Readiness for days in [from, to]. Loads 28 extra days before `from`, because every
 * day is scored against its own recent history.
 */
export async function loadReadiness(
  supabase: SupabaseClient,
  from: string,
  to: string,
): Promise<{ ready: true; series: ReadinessDay[] } | { ready: false; error: string }> {
  const start = addDays(from, -BASELINE_DAYS);
  const [r, watch] = await Promise.all([loadCheckins(supabase, start, to), loadWatchSignals(supabase, start, to)]);
  if (!r.ready) return r;
  return { ready: true, series: readinessSeries(r.checkins, watch).filter((d) => d.date >= from) };
}

/** Watch signals per day from daily_health. Never throws: without them the score just uses the check-in. */
export async function loadWatchSignals(supabase: SupabaseClient, from: string, to: string): Promise<Map<string, WatchSignals>> {
  const out = new Map<string, WatchSignals>();
  const { data, error } = await supabase
    .from("daily_health")
    .select("date, resting_hr, hrv_ms, hrv_weekly_ms, body_battery")
    .gte("date", from)
    .lte("date", to);
  if (error) return out;
  for (const row of (data ?? []) as (WatchSignals & { date: string })[]) {
    const { date, ...w } = row;
    out.set(date, w);
  }
  return out;
}

type LoadRow = {
  start_time: string;
  timezone: string | null;
  activity_metrics: { hr_tss: number | null } | { hr_tss: number | null }[] | null;
};

/** Daily training load (sum of hrTSS) per local day in [from, to]. Never throws: no load just means empty bars. */
export async function loadDailyLoad(supabase: SupabaseClient, from: string, to: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const { data, error } = await supabase
    .from("activities")
    .select("start_time, timezone, activity_metrics(hr_tss)")
    .gte("start_time", `${addDays(from, -1)}T00:00:00Z`)
    .lt("start_time", `${addDays(to, 2)}T00:00:00Z`);
  if (error) return out;
  for (const row of (data ?? []) as unknown as LoadRow[]) {
    const day = localDay(row.start_time, row.timezone);
    if (day < from || day > to) continue;
    const m = Array.isArray(row.activity_metrics) ? row.activity_metrics[0] : row.activity_metrics;
    out.set(day, (out.get(day) ?? 0) + (m?.hr_tss ?? 0));
  }
  return out;
}

export type ReadinessSnapshot =
  | { ready: false; error: string }
  | { ready: true; date: string; series: ReadinessDay[]; day: ReadinessDay | null; trend: Trend; alerts: Alert[] };

/** Everything needed to show one day's readiness: its score, the 7-day trend and warnings. */
export async function loadReadinessSnapshot(supabase: SupabaseClient, date: string): Promise<ReadinessSnapshot> {
  const r = await loadReadiness(supabase, addDays(date, -34), date);
  if (!r.ready) return r;
  const day = r.series.find((d) => d.date === date) ?? null;
  return {
    ready: true,
    date,
    series: r.series,
    day,
    trend: weekTrend(r.series, date),
    alerts: day ? readinessAlerts(r.series, date) : [],
  };
}
