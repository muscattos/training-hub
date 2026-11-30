import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "./dates";
import { buildCalendarEvents, type CalendarActivity, type CalendarEvent, type CalendarPlan } from "./events";

const ACTIVITY_COLUMNS =
  "id, sport, sub_sport, activity_type, name, start_time, timezone, elapsed_s, distance_m, planned_workout_id" as const;
const PLAN_COLUMNS =
  "id, date, sport, title, description, planned_duration_s, planned_distance_m, target_zone, structure, status" as const;

/** Events for days in [start, end). RLS limits rows to the owner. */
export async function loadCalendarEvents(supabase: SupabaseClient, start: string, end: string): Promise<CalendarEvent[]> {
  // Activities are stored in UTC; widen by a day on both sides and let localDay() place them.
  const [acts, plans] = await Promise.all([
    supabase
      .from("activities")
      .select(ACTIVITY_COLUMNS)
      .gte("start_time", `${addDays(start, -1)}T00:00:00Z`)
      .lt("start_time", `${addDays(end, 1)}T00:00:00Z`)
      .order("start_time"),
    supabase.from("planned_workouts").select(PLAN_COLUMNS).gte("date", start).lt("date", end).order("date"),
  ]);
  if (acts.error) throw new Error(`Failed to load activities: ${acts.error.message}`);
  if (plans.error) throw new Error(`Failed to load plan: ${plans.error.message}`);
  return buildCalendarEvents((acts.data ?? []) as CalendarActivity[], (plans.data ?? []) as CalendarPlan[]).filter(
    (e) => e.start >= start && e.start < end,
  );
}
