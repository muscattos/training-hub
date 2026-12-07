import { addDays, localDay } from "@/lib/calendar/dates";
import { activityCategory } from "@/lib/calendar/category";
import type { PlanStatus } from "@/lib/plan/pairing";
import { RUN, totalsFor, type Totals } from "@/lib/weekly/build";
import { mondayOf } from "./mobility";
import type { TodayPlan } from "./plan";

/** An activity of this week, as the "Tento týden" card needs it. */
export type WeekActivity = {
  id: string;
  sport: string;
  sub_sport: string | null;
  activity_type: string | null;
  name: string | null;
  start_time: string;
  timezone: string | null;
  elapsed_s: number | null;
  distance_m: number | null;
  ascent_m: number | null;
  load_kg: number | null;
  planned_workout_id: string | null;
};

export type WeekDot =
  | { kind: "plan"; id: string; title: string; sport: string; status: PlanStatus; started: boolean }
  /** A recording that is not paired with any plan (an extra run, a walk…). */
  | { kind: "extra"; id: string; title: string; sport: string };

export type WeekDay = { date: string; dots: WeekDot[] };

export type TodayWeek = {
  start: string;
  end: string;
  days: WeekDay[];
  plans: { total: number; done: number; partial: number; skipped: number };
  totals: Totals;
  /** Planned running distance this week (km), from plans with a distance. */
  plannedRunKm: number;
};

/**
 * This week (Mon–Sun) on Dnes: every day with its plans (status) and unpaired recordings, how many
 * plans are done and the week's volume (running and rucking km, kg·km, time) against the plan.
 */
export function buildTodayWeek(today: string, plans: TodayPlan[], activities: WeekActivity[]): TodayWeek {
  const start = mondayOf(today);
  const end = addDays(start, 6);
  const weekPlans = plans.filter((p) => p.date >= start && p.date <= end);
  const planIds = new Set(weekPlans.map((p) => p.id));
  const acts = activities
    .map((a) => ({ a, day: localDay(a.start_time, a.timezone), cat: activityCategory(a) }))
    .filter((d) => d.day >= start && d.day <= end);

  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const dots: WeekDot[] = [
      ...weekPlans
        .filter((p) => p.date === date)
        .map((p) => ({ kind: "plan" as const, id: p.id, title: p.title, sport: p.sport, status: p.status, started: p.workout === "started" })),
      ...acts
        .filter((d) => d.day === date && !(d.a.planned_workout_id && planIds.has(d.a.planned_workout_id)))
        .map((d) => ({ kind: "extra" as const, id: d.a.id, title: d.a.name ?? "Trénink", sport: d.cat })),
    ];
    return { date, dots };
  });

  const count = (s: PlanStatus) => weekPlans.filter((p) => p.status === s).length;
  return {
    start,
    end,
    days,
    plans: { total: weekPlans.length, done: count("done"), partial: count("partial"), skipped: count("skipped") },
    totals: totalsFor(acts),
    plannedRunKm: weekPlans.filter((p) => RUN.has(p.sport)).reduce((s, p) => s + (p.planned_distance_m ?? 0), 0) / 1000,
  };
}
