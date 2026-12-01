import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/calendar/dates";
import { weekStart } from "@/lib/analytics/fitness";
import { buildOverview, type Overview, type OverviewActivity, type OverviewPlan } from "./build";

type Joined = Omit<OverviewActivity, "hr_tss" | "time_in_zones" | "efficiency_factor"> & {
  activity_metrics:
    | { hr_tss: number | null; time_in_zones: number[] | null; efficiency_factor: number | null }
    | { hr_tss: number | null; time_in_zones: number[] | null; efficiency_factor: number | null }[]
    | null;
};

export function pragueToday(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" });
}

/** Load ~9 months of activities with their metrics plus this week's plans. Works with any client (owner or service role). */
export async function loadOverview(supabase: SupabaseClient, today = pragueToday()): Promise<Overview> {
  // 42-day CTL needs history before the 180 days shown; 90 extra days are plenty.
  const since = addDays(today, -270);
  const ws = weekStart(today);
  const [acts, plans] = await Promise.all([
    supabase
      .from("activities")
      .select(
        "id, sport, sub_sport, activity_type, name, start_time, timezone, elapsed_s, distance_m, planned_workout_id, activity_metrics(hr_tss, time_in_zones, efficiency_factor)",
      )
      .gte("start_time", `${since}T00:00:00Z`)
      .order("start_time"),
    supabase
      .from("planned_workouts")
      .select("id, date, sport, title, planned_duration_s, planned_distance_m, status")
      .gte("date", ws)
      .lte("date", addDays(ws, 6))
      .order("date"),
  ]);
  if (acts.error) throw new Error(`Failed to load activities: ${acts.error.message}`);
  const activities: OverviewActivity[] = ((acts.data ?? []) as unknown as Joined[]).map(({ activity_metrics, ...a }) => {
    const m = Array.isArray(activity_metrics) ? activity_metrics[0] : activity_metrics;
    return { ...a, hr_tss: m?.hr_tss ?? null, time_in_zones: m?.time_in_zones ?? null, efficiency_factor: m?.efficiency_factor ?? null };
  });
  return buildOverview(activities, (plans.data ?? []) as OverviewPlan[], today);
}
