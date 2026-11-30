import type { ActivityType } from "@/lib/activities/activity-type";
import { activityCategory } from "@/lib/calendar/category";
import { localDay } from "@/lib/calendar/dates";

/**
 * Plan ↔ reality pairing.
 *
 * Auto-pairing happens once per item: when an activity is imported it looks for a plan,
 * when a plan is created, imported or moved it looks for an activity. Existing links are
 * never touched, so a manual change (pair with another plan, or unpair) stays as it is.
 */

export type PairActivity = {
  id: string;
  sport: string;
  sub_sport: string | null;
  activity_type: string | null;
  start_time: string;
  timezone: string | null;
  elapsed_s: number | null;
  distance_m: number | null;
  planned_workout_id: string | null;
};

export type PairPlan = {
  id: string;
  date: string;
  sport: string;
  planned_duration_s: number | null;
  planned_distance_m: number | null;
  status: string;
};

const GROUPS: ActivityType[][] = [
  ["running", "trail_running"],
  ["rucking", "hiking", "walking"],
  ["cycling", "mtb"],
];

/** 2 = same sport, 1 = related sport (e.g. trail run for a planned run), 0 = no match. */
export function sportMatch(planSport: string, actual: ActivityType): 0 | 1 | 2 {
  if (planSport === actual) return 2;
  return GROUPS.some((g) => g.includes(planSport as ActivityType) && g.includes(actual)) ? 1 : 0;
}

export type Link = { activityId: string; planId: string };

/**
 * Pick links for the `fresh` items only (activities or plans that were just created/moved).
 * An activity pairs with a plan on its local day with the best sport match; ties go to the
 * longer activity. Already linked activities and plans are not reused.
 */
export function autoPair(
  plans: PairPlan[],
  activities: PairActivity[],
  fresh: { activityIds?: string[]; planIds?: string[] },
): Link[] {
  const takenPlans = new Set(activities.map((a) => a.planned_workout_id).filter(Boolean) as string[]);
  const takenActs = new Set(activities.filter((a) => a.planned_workout_id).map((a) => a.id));
  const freshActs = new Set(fresh.activityIds ?? []);
  const freshPlans = new Set(fresh.planIds ?? []);
  const links: Link[] = [];

  const candidates: { a: PairActivity; p: PairPlan; score: number }[] = [];
  for (const a of activities) {
    if (takenActs.has(a.id)) continue;
    const day = localDay(a.start_time, a.timezone);
    const cat = activityCategory(a);
    for (const p of plans) {
      if (takenPlans.has(p.id) || p.date !== day) continue;
      if (!freshActs.has(a.id) && !freshPlans.has(p.id)) continue;
      const m = sportMatch(p.sport, cat);
      if (m) candidates.push({ a, p, score: m * 1e7 + (a.elapsed_s ?? 0) });
    }
  }
  candidates.sort((x, y) => y.score - x.score);
  for (const c of candidates) {
    if (takenActs.has(c.a.id) || takenPlans.has(c.p.id)) continue;
    takenActs.add(c.a.id);
    takenPlans.add(c.p.id);
    links.push({ activityId: c.a.id, planId: c.p.id });
  }
  return links;
}

export type PlanStatus = "planned" | "done" | "partial" | "skipped";

/**
 * Status shown for a plan. A stored status other than "planned" is a manual override.
 * Otherwise: linked activities reaching ≥ 80 % of the planned distance (or duration) → done,
 * less → partial; nothing linked and the day is over → skipped.
 */
export function planStatus(plan: PairPlan, linked: { elapsed_s: number | null; distance_m: number | null }[], today: string): PlanStatus {
  if (plan.status === "done" || plan.status === "partial" || plan.status === "skipped") return plan.status;
  if (linked.length === 0) return plan.date < today ? "skipped" : "planned";
  const dist = linked.reduce((s, a) => s + (a.distance_m ?? 0), 0);
  const dur = linked.reduce((s, a) => s + (a.elapsed_s ?? 0), 0);
  let ratio = 1;
  if (plan.planned_distance_m) ratio = dist / plan.planned_distance_m;
  else if (plan.planned_duration_s) ratio = dur / plan.planned_duration_s;
  return ratio >= 0.8 ? "done" : "partial";
}
