import { addDays, localDay } from "@/lib/calendar/dates";
import { activityCategory } from "@/lib/calendar/category";
import { fitnessSeries, intensityDistribution, weekStart } from "@/lib/analytics/fitness";
import { loadDistance } from "@/lib/analytics/rucking";
import { planStatus, type PlanStatus } from "@/lib/plan/pairing";
import { readinessAlerts, readinessLevel, type Level, type ReadinessDay } from "@/lib/checkin/score";
import { e1rm, type LoggedSet } from "@/lib/programs/progress";
import { weeklyStrength, type StrengthWeek } from "@/lib/strength/summary";
import type { MobilityWeek } from "@/lib/today/mobility";

/**
 * Weekly summary (Monday–Sunday) for the e-mail sent on Monday morning.
 * Pure functions only: lib/weekly/queries.ts loads the rows, lib/weekly/email.ts renders them.
 */

export type WeeklyActivity = {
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
  hr_tss: number | null;
  time_in_zones: number[] | null;
  decoupling_pct: number | null;
};

export type WeeklyPlan = {
  id: string;
  date: string;
  sport: string;
  title: string;
  planned_duration_s: number | null;
  planned_distance_m: number | null;
  status: string;
};

export type WeeklyComment = { id: string; activity_id: string; activity_name: string | null; body: string; created_at: string };

export type WeeklyHealth = { date: string; resting_hr: number | null; hrv_ms: number | null };

export type WeeklyInput = {
  /** Monday of the summarised week. */
  weekStart: string;
  /** Activities up to the end of the week; ~9 months of history make CTL meaningful. */
  activities: WeeklyActivity[];
  /** Plans of the summarised week and the week after. */
  plans: WeeklyPlan[];
  /** Logged strength sets of at least the summarised and the previous weeks. */
  sets: (LoggedSet & { log_id: string })[];
  exerciseNames: Map<string, string>;
  /** Readiness days covering the summarised and the previous week, or null without check-ins. */
  readiness: ReadinessDay[] | null;
  health: WeeklyHealth[];
  mobility: MobilityWeek;
  comments: WeeklyComment[];
};

export type Totals = { workouts: number; seconds: number; runKm: number; ruckKm: number; ruckKgKm: number; ascentM: number };

export type PlanItem = { id: string; date: string; title: string; sport: string };

export type WeeklySummary = {
  weekStart: string;
  weekEnd: string;
  totals: { current: Totals; previous: Totals };
  plan: { counts: Record<PlanStatus, number>; total: number; missed: PlanItem[] };
  load: { ctl: number; atl: number; tsb: number; ctlChange: number } | null;
  intensity: { low: number; moderate: number; high: number; total: number };
  longestRun: { id: string; name: string | null; date: string; km: number; decouplingPct: number | null } | null;
  strength: { current: StrengthWeek; previous: StrengthWeek; top: { name: string; e1rm: number; previousBest: number | null }[] };
  mobility: { done: number; target: number };
  readiness: {
    avg: number | null;
    previousAvg: number | null;
    level: Level | null;
    checkins: number;
    alerts: string[];
    restingHr: number | null;
    hrv: number | null;
  };
  comments: WeeklyComment[];
  nextWeek: PlanItem[];
};

/** Monday of the week before the one `today` is in: what the Monday e-mail summarises. */
export function previousWeekStart(today: string): string {
  return addDays(weekStart(today), -7);
}

export const RUN = new Set(["running", "trail_running"]);

/** Totals of a set of activities (each with its category); shared with the "Tento týden" card on Dnes. */
export function totalsFor(
  items: { a: Pick<WeeklyActivity, "elapsed_s" | "ascent_m" | "distance_m" | "load_kg">; cat: string }[],
): Totals {
  const t: Totals = { workouts: items.length, seconds: 0, runKm: 0, ruckKm: 0, ruckKgKm: 0, ascentM: 0 };
  for (const { a, cat } of items) {
    t.seconds += a.elapsed_s ?? 0;
    t.ascentM += a.ascent_m ?? 0;
    const m = a.distance_m ?? 0;
    if (RUN.has(cat)) t.runKm += m / 1000;
    if (cat === "rucking") {
      t.ruckKm += m / 1000;
      if (a.load_kg) t.ruckKgKm += loadDistance(a.load_kg, m);
    }
  }
  return t;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

export function buildWeeklySummary(input: WeeklyInput): WeeklySummary {
  const ws = input.weekStart;
  const we = addDays(ws, 6);
  const pws = addDays(ws, -7);
  const nws = addDays(ws, 7);
  // The e-mail goes out after the week: every day of it is over.
  const after = nws;

  const days = input.activities
    .map((a) => ({ a, day: localDay(a.start_time, a.timezone), cat: activityCategory(a) }))
    .filter((d) => d.day <= we);
  const inWeek = days.filter((d) => d.day >= ws);
  const inPrev = days.filter((d) => d.day >= pws && d.day < ws);

  // Plan vs reality
  const counts: Record<PlanStatus, number> = { planned: 0, done: 0, partial: 0, skipped: 0 };
  const missed: PlanItem[] = [];
  const weekPlans = input.plans.filter((p) => p.date >= ws && p.date <= we);
  for (const p of weekPlans) {
    const linked = input.activities.filter((a) => a.planned_workout_id === p.id);
    const s = planStatus(p, linked, after);
    counts[s]++;
    if (s === "skipped") missed.push({ id: p.id, date: p.date, title: p.title, sport: p.sport });
  }

  // Load: CTL/ATL/TSB at the end of the week, and how fitness moved during it
  const load = new Map<string, number>();
  for (const d of days) if (d.a.hr_tss) load.set(d.day, (load.get(d.day) ?? 0) + d.a.hr_tss);
  let loadSummary: WeeklySummary["load"] = null;
  if (load.size > 0) {
    const from = [...load.keys()].sort()[0];
    const series = fitnessSeries(load, from < pws ? from : pws, we);
    const last = series.at(-1)!;
    const weekBefore = series.find((s) => s.day === addDays(ws, -1));
    loadSummary = { ctl: last.ctl, atl: last.atl, tsb: last.tsb, ctlChange: last.ctl - (weekBefore?.ctl ?? 0) };
  }

  const intensity = intensityDistribution(inWeek.map((d) => d.a.time_in_zones).filter((z): z is number[] => Array.isArray(z)));

  const runs = inWeek.filter((d) => RUN.has(d.cat) && (d.a.distance_m ?? 0) > 0);
  const longest = runs.sort((x, y) => (y.a.distance_m ?? 0) - (x.a.distance_m ?? 0))[0];

  // Strength
  const [previous, current] = weeklyStrength(input.sets, we, 2);
  const bestBy = (from: string, to: string) => {
    const best = new Map<string, number>();
    for (const s of input.sets) {
      if (s.date < from || s.date > to) continue;
      const v = e1rm(s.load_kg, s.reps);
      if (v !== null && v > (best.get(s.exercise_id) ?? 0)) best.set(s.exercise_id, v);
    }
    return best;
  };
  const thisWeek = bestBy(ws, we);
  const before = bestBy(addDays(ws, -56), addDays(ws, -1));
  const top = [...thisWeek.entries()]
    .sort((x, y) => y[1] - x[1])
    .slice(0, 3)
    .map(([id, v]) => ({ name: input.exerciseNames.get(id) ?? id, e1rm: v, previousBest: before.get(id) ?? null }));

  // Readiness and watch health
  const series = input.readiness ?? [];
  const weekDays = series.filter((d) => d.date >= ws && d.date <= we);
  const prevDays = series.filter((d) => d.date >= pws && d.date < ws);
  const avg = mean(weekDays.map((d) => d.score));
  const lastDay = weekDays.at(-1);
  const healthWeek = input.health.filter((h) => h.date >= ws && h.date <= we);

  const nextWeek = input.plans
    .filter((p) => p.date >= nws && p.date <= addDays(nws, 6))
    .sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0))
    .map((p) => ({ id: p.id, date: p.date, title: p.title, sport: p.sport }));

  return {
    weekStart: ws,
    weekEnd: we,
    totals: { current: totalsFor(inWeek), previous: totalsFor(inPrev) },
    plan: { counts, total: weekPlans.length, missed },
    load: loadSummary,
    intensity,
    longestRun: longest
      ? { id: longest.a.id, name: longest.a.name, date: longest.day, km: (longest.a.distance_m ?? 0) / 1000, decouplingPct: longest.a.decoupling_pct }
      : null,
    strength: { current, previous, top },
    mobility: { done: input.mobility.done, target: input.mobility.target },
    readiness: {
      avg,
      previousAvg: mean(prevDays.map((d) => d.score)),
      level: avg === null ? null : readinessLevel(avg),
      checkins: weekDays.length,
      alerts: lastDay ? readinessAlerts(series, lastDay.date).map((a) => a.text) : [],
      restingHr: mean(healthWeek.flatMap((h) => (h.resting_hr ? [h.resting_hr] : []))),
      hrv: mean(healthWeek.flatMap((h) => (h.hrv_ms ? [h.hrv_ms] : []))),
    },
    comments: input.comments,
    nextWeek,
  };
}
