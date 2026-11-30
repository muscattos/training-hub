import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/calendar/dates";
import { autoPair, type PairActivity, type PairPlan } from "./pairing";

const ACT_COLS = "id, sport, sub_sport, activity_type, start_time, timezone, elapsed_s, distance_m, planned_workout_id";
const PLAN_COLS = "id, date, sport, planned_duration_s, planned_distance_m, status";

async function activitiesAround(supabase: SupabaseClient, from: string, to: string) {
  const { data } = await supabase
    .from("activities")
    .select(ACT_COLS)
    .gte("start_time", `${addDays(from, -1)}T00:00:00Z`)
    .lt("start_time", `${addDays(to, 2)}T00:00:00Z`);
  return (data ?? []) as PairActivity[];
}

async function applyLinks(supabase: SupabaseClient, links: { activityId: string; planId: string }[]) {
  for (const l of links) {
    // Only fill an empty link, so a concurrent manual choice wins.
    await supabase.from("activities").update({ planned_workout_id: l.planId }).eq("id", l.activityId).is("planned_workout_id", null);
  }
  return links.length;
}

/** Pair newly imported activities with plans on their day. Errors are swallowed: pairing is a convenience. */
export async function pairNewActivities(supabase: SupabaseClient, activityIds: string[]): Promise<number> {
  if (!activityIds.length) return 0;
  try {
    const { data: fresh } = await supabase.from("activities").select(ACT_COLS).in("id", activityIds);
    if (!fresh?.length) return 0;
    const days = fresh.map((a) => a.start_time.slice(0, 10)).sort();
    const from = addDays(days[0], -1);
    const to = addDays(days[days.length - 1], 1);
    const [{ data: plans }, acts] = await Promise.all([
      supabase.from("planned_workouts").select(PLAN_COLS).gte("date", from).lte("date", to),
      activitiesAround(supabase, from, to),
    ]);
    return applyLinks(supabase, autoPair((plans ?? []) as PairPlan[], acts, { activityIds }));
  } catch {
    return 0;
  }
}

/** Pair new or moved plans with unlinked activities on their day. */
export async function pairPlans(supabase: SupabaseClient, planIds: string[]): Promise<number> {
  if (!planIds.length) return 0;
  try {
    const { data: plans } = await supabase.from("planned_workouts").select(PLAN_COLS).in("id", planIds);
    if (!plans?.length) return 0;
    const days = plans.map((p) => p.date as string).sort();
    const acts = await activitiesAround(supabase, days[0], days[days.length - 1]);
    return applyLinks(supabase, autoPair(plans as PairPlan[], acts, { planIds }));
  } catch {
    return 0;
  }
}
