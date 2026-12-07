import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/calendar/dates";
import { loadReadiness } from "@/lib/checkin/queries";
import { exerciseNames, loadStrengthSets } from "@/lib/strength/queries";
import { loadMobilityWeek } from "@/lib/today/queries";
import { buildWeeklySummary, type WeeklyActivity, type WeeklyComment, type WeeklyHealth, type WeeklyPlan, type WeeklySummary } from "./build";

type Metrics = { hr_tss: number | null; time_in_zones: number[] | null; decoupling_pct: number | null };
type ActivityRow = Omit<WeeklyActivity, keyof Metrics> & { activity_metrics: Metrics | Metrics[] | null };

/**
 * Everything the weekly e-mail needs for the week starting `weekStart` (Monday). Works with a
 * signed-in client (preview) and with the cron's user-scoped client. Only reads.
 */
export async function loadWeeklySummary(db: SupabaseClient, weekStart: string): Promise<WeeklySummary> {
  const weekEnd = addDays(weekStart, 6);
  const nextEnd = addDays(weekStart, 13);
  // UTC bounds with a day of margin; the builder assigns activities to their local day.
  const until = `${addDays(weekEnd, 2)}T00:00:00Z`;

  const [acts, plans, sets, readiness, health, mobility, comments] = await Promise.all([
    db
      .from("activities")
      .select(
        "id, sport, sub_sport, activity_type, name, start_time, timezone, elapsed_s, distance_m, ascent_m, load_kg, planned_workout_id, activity_metrics(hr_tss, time_in_zones, decoupling_pct)",
      )
      .gte("start_time", `${addDays(weekEnd, -270)}T00:00:00Z`)
      .lt("start_time", until)
      .order("start_time"),
    db
      .from("planned_workouts")
      .select("id, date, sport, title, planned_duration_s, planned_distance_m, status")
      .gte("date", weekStart)
      .lte("date", nextEnd)
      .order("date"),
    loadStrengthSets(db, weekEnd, 63),
    loadReadiness(db, addDays(weekStart, -7), weekEnd),
    db.from("daily_health").select("date, resting_hr, hrv_ms").gte("date", weekStart).lte("date", weekEnd),
    loadMobilityWeek(db, weekEnd),
    db
      .from("activity_comments")
      .select("id, activity_id, body, created_at, activities(name)")
      .eq("author", "coach")
      .gte("created_at", `${weekStart}T00:00:00Z`)
      .lt("created_at", `${addDays(weekEnd, 1)}T00:00:00Z`)
      .order("created_at")
      .limit(20),
  ]);
  if (acts.error) throw new Error(`Failed to load activities: ${acts.error.message}`);
  if (plans.error) throw new Error(`Failed to load plans: ${plans.error.message}`);

  const activities: WeeklyActivity[] = ((acts.data ?? []) as unknown as ActivityRow[]).map(({ activity_metrics, ...a }) => {
    const m = Array.isArray(activity_metrics) ? activity_metrics[0] : activity_metrics;
    return { ...a, hr_tss: m?.hr_tss ?? null, time_in_zones: m?.time_in_zones ?? null, decoupling_pct: m?.decoupling_pct ?? null };
  });

  const weekSetIds = [...new Set(sets.filter((s) => s.date >= weekStart && s.date <= weekEnd).map((s) => s.exercise_id))];
  const names = weekSetIds.length ? await exerciseNames(db, weekSetIds) : new Map<string, string>();

  const weeklyComments: WeeklyComment[] = comments.error
    ? []
    : (comments.data ?? []).map((r) => {
        const a = (r as { activities: { name: string | null } | { name: string | null }[] | null }).activities;
        const act = Array.isArray(a) ? a[0] : a;
        return { id: r.id as string, activity_id: r.activity_id as string, body: r.body as string, created_at: r.created_at as string, activity_name: act?.name ?? null };
      });

  return buildWeeklySummary({
    weekStart,
    activities,
    plans: (plans.data ?? []) as WeeklyPlan[],
    sets,
    exerciseNames: names,
    readiness: readiness.ready ? readiness.series : null,
    health: health.error ? [] : ((health.data ?? []) as WeeklyHealth[]),
    mobility,
    comments: weeklyComments,
  });
}
