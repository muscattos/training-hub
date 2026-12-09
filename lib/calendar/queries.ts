import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { planStatus } from "@/lib/plan/pairing";
import { commentCounts } from "@/lib/comments/queries";
import { loadReadiness } from "@/lib/checkin/queries";
import { checkinTooltip } from "@/lib/checkin/score";
import { loadShifts } from "@/lib/work-calendar/db";
import { addDays } from "./dates";
import { buildCalendarEvents, type CalendarActivity, type CalendarEvent, type CalendarPlan, type CheckinDot } from "./events";

const ACTIVITY_COLUMNS =
  "id, sport, sub_sport, activity_type, name, start_time, timezone, elapsed_s, distance_m, planned_workout_id" as const;
const PLAN_COLUMNS =
  "id, date, sport, title, description, planned_duration_s, planned_distance_m, target_zone, structure, status, source" as const;

/**
 * Events for days in [start, end). RLS limits rows to the owner.
 * `forCoach`: the share view, which gets work shifts only when the athlete allowed it.
 */
export async function loadCalendarEvents(
  supabase: SupabaseClient,
  start: string,
  end: string,
  opts: { forCoach?: boolean } = {},
): Promise<CalendarEvent[]> {
  // Activities are stored in UTC; widen by a day on both sides and let localDay() place them.
  const [acts, plans, readiness, work] = await Promise.all([
    supabase
      .from("activities")
      .select(ACTIVITY_COLUMNS)
      .gte("start_time", `${addDays(start, -1)}T00:00:00Z`)
      .lt("start_time", `${addDays(end, 1)}T00:00:00Z`)
      .order("start_time"),
    supabase.from("planned_workouts").select(PLAN_COLUMNS).gte("date", start).lt("date", end).order("date"),
    // Before the check-in SQL is run this is { ready: false } and the calendar just has no dots.
    loadReadiness(supabase, start, addDays(end, -1)),
    // Read live from Google on every load, so a changed shift shows up; no calendar = no shifts.
    loadShifts(supabase, start, end, { forCoach: opts.forCoach }),
  ]);
  if (acts.error) throw new Error(`Failed to load activities: ${acts.error.message}`);
  if (plans.error) throw new Error(`Failed to load plan: ${plans.error.message}`);
  const rows = (acts.data ?? []) as CalendarActivity[];
  const counts = await commentCounts(supabase, rows.map((a) => a.id));
  const activities = rows.map((a) => ({ ...a, comment_count: counts.get(a.id) ?? 0 }));
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" });
  const withStatus = ((plans.data ?? []) as CalendarPlan[]).map((p) => {
    const linked = activities.filter((a) => a.planned_workout_id === p.id);
    return { ...p, status: planStatus(p, linked, today), linked_activity_ids: linked.map((a) => a.id) };
  });
  const dots: CheckinDot[] = readiness.ready
    ? readiness.series.map((d) => ({ date: d.date, score: d.score, level: d.level, tooltip: checkinTooltip(d) }))
    : [];
  return [
    // shifts already touch the range (a holiday over several days may start before it)
    ...buildCalendarEvents([], [], [], work.shifts),
    ...buildCalendarEvents(activities, withStatus, dots).filter((e) => e.start >= start && e.start < end),
  ];
}
