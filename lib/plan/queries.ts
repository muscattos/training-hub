import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/calendar/dates";
import type { CalendarPlan } from "@/lib/calendar/events";

const PLAN_COLUMNS =
  "id, date, sport, title, description, planned_duration_s, planned_distance_m, target_zone, structure, status" as const;

export async function getPlan(supabase: SupabaseClient, id: string): Promise<CalendarPlan | null> {
  const { data } = await supabase.from("planned_workouts").select(PLAN_COLUMNS).eq("id", id).maybeSingle();
  return (data as CalendarPlan | null) ?? null;
}

/** Plans within ±`days` of a day, for the manual pairing picker. */
export async function plansAround(supabase: SupabaseClient, day: string, days = 3): Promise<CalendarPlan[]> {
  const { data } = await supabase
    .from("planned_workouts")
    .select(PLAN_COLUMNS)
    .gte("date", addDays(day, -days))
    .lte("date", addDays(day, days))
    .order("date");
  return (data ?? []) as CalendarPlan[];
}
