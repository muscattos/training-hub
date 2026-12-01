import { addDays } from "@/lib/calendar/dates";
import { activityCategory } from "@/lib/calendar/category";
import { localDay } from "@/lib/calendar/dates";
import { fitnessSeries, intensityDistribution, weekStart, weeklyVolumes, type LoadDay } from "@/lib/analytics/fitness";
import { planStatus, type PlanStatus } from "@/lib/plan/pairing";

export type OverviewActivity = {
  id: string;
  sport: string;
  sub_sport: string | null;
  activity_type: string | null;
  name: string | null;
  start_time: string;
  timezone: string | null;
  elapsed_s: number | null;
  distance_m: number | null;
  planned_workout_id: string | null;
  hr_tss: number | null;
  time_in_zones: number[] | null;
  efficiency_factor: number | null;
};

export type OverviewPlan = {
  id: string;
  date: string;
  sport: string;
  title: string;
  planned_duration_s: number | null;
  planned_distance_m: number | null;
  status: string;
};

export type WeekSummary = {
  start: string;
  end: string;
  planned: { count: number; seconds: number; meters: number };
  actual: { count: number; seconds: number; meters: number };
  plans: { id: string; date: string; title: string; sport: string; status: PlanStatus }[];
};

/** Days of CTL/ATL/TSB returned; the 42-day CTL needs history before that (see loadOverview). */
export const FITNESS_DAYS = 180;

export type Overview = {
  today: string;
  week: WeekSummary;
  fitness: LoadDay[];
  volumes: { week: string; byCategory: Record<string, number>; total: number }[];
  intensity: ReturnType<typeof intensityDistribution>;
  efTrend: { day: string; ef: number }[];
  missingLoad: number;
};

/** Everything the overview shows, from activities of the last ~6 months and this week's plans. */
export function buildOverview(activities: OverviewActivity[], plans: OverviewPlan[], today: string): Overview {
  const days = activities.map((a) => ({ a, day: localDay(a.start_time, a.timezone), cat: activityCategory(a) }));

  const ws = weekStart(today);
  const we = addDays(ws, 6);
  const inWeek = days.filter((d) => d.day >= ws && d.day <= we);
  const weekPlans = plans.filter((p) => p.date >= ws && p.date <= we);
  const week: WeekSummary = {
    start: ws,
    end: we,
    planned: {
      count: weekPlans.length,
      seconds: weekPlans.reduce((s, p) => s + (p.planned_duration_s ?? 0), 0),
      meters: weekPlans.reduce((s, p) => s + (p.planned_distance_m ?? 0), 0),
    },
    actual: {
      count: inWeek.length,
      seconds: inWeek.reduce((s, d) => s + (d.a.elapsed_s ?? 0), 0),
      meters: inWeek.reduce((s, d) => s + (d.a.distance_m ?? 0), 0),
    },
    plans: weekPlans.map((p) => ({
      id: p.id,
      date: p.date,
      title: p.title,
      sport: p.sport,
      status: planStatus(p, activities.filter((a) => a.planned_workout_id === p.id), today),
    })),
  };

  const load = new Map<string, number>();
  for (const d of days) if (d.a.hr_tss) load.set(d.day, (load.get(d.day) ?? 0) + d.a.hr_tss);
  // 180 days for the period switcher (30/90/180) on the overview
  const shown = addDays(today, -FITNESS_DAYS);
  const from = days.length ? days.map((d) => d.day).sort()[0] : shown;
  const series = fitnessSeries(load, from < shown ? from : shown, today);
  const fitness = series.filter((s) => s.day >= shown);

  const volumes = weeklyVolumes(
    days.map((d) => ({ day: d.day, category: d.cat, seconds: d.a.elapsed_s ?? 0 })),
    today,
    12,
  );

  const recent = days.filter((d) => d.day > addDays(today, -28));
  const intensity = intensityDistribution(recent.map((d) => d.a.time_in_zones).filter((z): z is number[] => Array.isArray(z)));

  const efTrend = days
    .filter((d) => (d.cat === "running" || d.cat === "trail_running") && d.a.efficiency_factor && d.day > addDays(today, -90))
    .map((d) => ({ day: d.day, ef: d.a.efficiency_factor! }))
    .sort((x, y) => (x.day < y.day ? -1 : 1));

  const missingLoad = days.filter((d) => d.a.hr_tss == null && d.day > addDays(today, -90)).length;

  return { today, week, fitness, volumes, intensity, efTrend, missingLoad };
}
