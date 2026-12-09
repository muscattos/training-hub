/**
 * Synthetic data for the /design specimen page. Nothing here comes from a real athlete; the page
 * labels it "ukázková data". Built through the real domain functions, so the sample screens are the
 * production components rendering realistic input, not mock-ups.
 */
import type { ActivityListRow } from "@/lib/activities/queries";
import type { HealthMetric } from "@/lib/health/series";
import type { StrengthSet } from "@/lib/strength/queries";
import { buildCalendarEvents, type CalendarActivity, type CalendarEvent, type CalendarPlan, type CheckinDot } from "@/lib/calendar/events";
import { buildOverview, type Overview, type OverviewActivity, type OverviewPlan } from "@/lib/overview/build";
import { addDays } from "@/lib/calendar/dates";
import type { ReadinessSnapshot } from "@/lib/checkin/queries";
import { readinessAlerts, readinessSeries, weekTrend, type Checkin } from "@/lib/checkin/score";
import type { RecentComment } from "@/lib/comments/queries";
import { mobilityWeek, type MobilityWeek } from "@/lib/today/mobility";
import type { TodayPlan } from "@/lib/today/plan";
import { buildTodayWeek, type TodayWeek, type WeekActivity } from "@/lib/today/week";
import type { Shift } from "@/lib/work-calendar/ics";

export const SAMPLE_TODAY = "2026-12-09";

const SLEEP = [4, 3, 4, 5, 4, 3, 4, 4, 5, 4, 3, 4, 4];
const FATIGUE = [2, 3, 2, 2, 3, 4, 2, 3, 2, 2, 3, 2, 2];

function sampleCheckins(): Checkin[] {
  return SLEEP.map((sleep, i) => ({
    date: addDays(SAMPLE_TODAY, i - (SLEEP.length - 1)),
    sleep_quality: sleep,
    fatigue: FATIGUE[i],
    soreness: i === SLEEP.length - 1 ? 3 : 2,
    stress: 2,
    mood: 4,
    motivation: 4,
    sleep_hours: 7 + (i % 3) * 0.5,
    resting_hr: 47 + (i % 4),
    weight_kg: null,
    pains: i === SLEEP.length - 1 ? [{ region: "calf_l", tissue: "muscle", intensity: 3 }] : [],
    note: null,
  }));
}

export function sampleReadiness(): ReadinessSnapshot {
  const series = readinessSeries(sampleCheckins());
  const day = series.find((d) => d.date === SAMPLE_TODAY) ?? null;
  return { ready: true, date: SAMPLE_TODAY, series, day, trend: weekTrend(series, SAMPLE_TODAY), alerts: readinessAlerts(series, SAMPLE_TODAY) };
}

const plan = (p: Partial<TodayPlan> & Pick<TodayPlan, "id" | "date" | "sport" | "title">): TodayPlan => ({
  description: null,
  planned_duration_s: null,
  planned_distance_m: null,
  status: "planned",
  source: "manual",
  program_id: null,
  program_session_id: null,
  workout: "none",
  ...p,
});

export const SAMPLE_PLANS: TodayPlan[] = [
  plan({ id: "p1", date: addDays(SAMPLE_TODAY, -2), sport: "running", title: "Klus Z2", planned_distance_m: 8000, status: "done" }),
  plan({ id: "p2", date: addDays(SAMPLE_TODAY, -1), sport: "strength", title: "Síla A", source: "program", status: "done" }),
  plan({
    id: "p3",
    date: SAMPLE_TODAY,
    sport: "running",
    title: "Intervaly 6×800 m",
    description: "WU 15' Z1-2; 6×(800m Z4 / 2' Z1); CD 10'",
    planned_distance_m: 10000,
    planned_duration_s: 3600,
  }),
  plan({ id: "p4", date: SAMPLE_TODAY, sport: "mobility", title: "Mobilita – mikroblok B", source: "program", program_id: "x", program_session_id: "y" }),
  plan({ id: "p5", date: addDays(SAMPLE_TODAY, 1), sport: "rucking", title: "Pochod 12 km, 15 kg", planned_distance_m: 12000 }),
  plan({ id: "p6", date: addDays(SAMPLE_TODAY, 3), sport: "running", title: "Dlouhý běh", planned_distance_m: 16000 }),
];

const act = (a: Partial<WeekActivity> & Pick<WeekActivity, "id" | "sport" | "start_time">): WeekActivity => ({
  sub_sport: null,
  activity_type: null,
  name: null,
  timezone: "Europe/Prague",
  elapsed_s: null,
  distance_m: null,
  ascent_m: null,
  load_kg: null,
  planned_workout_id: null,
  ...a,
});

const WEEK_ACTIVITIES: WeekActivity[] = [
  act({ id: "a1", sport: "running", name: "Klus Z2", start_time: `${addDays(SAMPLE_TODAY, -2)}T06:10:00Z`, elapsed_s: 2920, distance_m: 8120, planned_workout_id: "p1" }),
  act({ id: "a2", sport: "training", sub_sport: "strengthTraining", name: "Síla A", start_time: `${addDays(SAMPLE_TODAY, -1)}T16:30:00Z`, elapsed_s: 4310, planned_workout_id: "p2" }),
];

export function sampleWeek(): TodayWeek {
  return buildTodayWeek(SAMPLE_TODAY, SAMPLE_PLANS, WEEK_ACTIVITIES);
}

export function sampleMobility(): MobilityWeek {
  return mobilityWeek(SAMPLE_TODAY, [addDays(SAMPLE_TODAY, -2), addDays(SAMPLE_TODAY, -1), SAMPLE_TODAY], [addDays(SAMPLE_TODAY, -2), addDays(SAMPLE_TODAY, -1)]);
}

export const SAMPLE_COMMENTS: RecentComment[] = [
  {
    id: "c1",
    activity_id: "a1",
    body: "Tempo v Z2 sedí, drift pod 5 %. Ve čtvrtek přidáme 2 km.",
    created_at: `${addDays(SAMPLE_TODAY, -1)}T19:40:00Z`,
    activity_name: "Klus Z2",
  },
];

export const SAMPLE_ACTIVITIES: ActivityListRow[] = [
  {
    id: "a2",
    sport: "training",
    sub_sport: "strengthTraining",
    activity_type: null,
    load_kg: null,
    name: "Síla A",
    start_time: `${addDays(SAMPLE_TODAY, -1)}T16:30:00Z`,
    timezone: "Europe/Prague",
    elapsed_s: 4310,
    moving_s: null,
    distance_m: null,
    ascent_m: null,
    avg_hr: 112,
    has_gps: false,
  },
  {
    id: "a1",
    sport: "running",
    sub_sport: null,
    activity_type: null,
    load_kg: null,
    name: "Klus Z2",
    start_time: `${addDays(SAMPLE_TODAY, -2)}T06:10:00Z`,
    timezone: "Europe/Prague",
    elapsed_s: 2920,
    moving_s: 2890,
    distance_m: 8120,
    ascent_m: 64,
    avg_hr: 141,
    has_gps: true,
    comment_count: 1,
  },
  {
    id: "a0",
    sport: "hiking",
    sub_sport: null,
    activity_type: "rucking",
    load_kg: 15,
    name: "Pochod se zátěží",
    start_time: `${addDays(SAMPLE_TODAY, -4)}T07:00:00Z`,
    timezone: "Europe/Prague",
    elapsed_s: 7820,
    moving_s: 7600,
    distance_m: 12400,
    ascent_m: 310,
    avg_hr: 128,
    has_gps: true,
  },
];

/** Time in Z0…Z5 (s) and the zone floors (bpm) of a sample interval run. */
export const SAMPLE_ZONES = { seconds: [120, 980, 1260, 540, 610, 90], lowerBounds: [0, 118, 137, 152, 166, 178] };

/* ---- Longer synthetic history for the overview and calendar specimens ---- */

type DayTemplate = { sport: string; sub_sport?: string; activity_type?: string; title: string; km: number; pace: number; tss: number; zones: number[] };

// Mon…Sun of a typical week: pace in s/km (0 = no distance, duration from `tss`).
const WEEK_TEMPLATE: (DayTemplate | null)[] = [
  { sport: "running", title: "Klus Z2", km: 8, pace: 345, tss: 55, zones: [60, 1500, 1100, 100, 0, 0] },
  { sport: "training", sub_sport: "strengthTraining", title: "Síla A", km: 0, pace: 0, tss: 40, zones: [2400, 1200, 400, 100, 0, 0] },
  { sport: "running", title: "Intervaly 6×800 m", km: 10, pace: 330, tss: 78, zones: [120, 980, 1260, 540, 610, 90] },
  null,
  { sport: "training", sub_sport: "strengthTraining", title: "Síla B", km: 0, pace: 0, tss: 38, zones: [2500, 1100, 300, 60, 0, 0] },
  { sport: "hiking", activity_type: "rucking", title: "Pochod se zátěží", km: 12, pace: 620, tss: 90, zones: [300, 3200, 3600, 400, 0, 0] },
  { sport: "running", title: "Dlouhý běh", km: 15, pace: 355, tss: 105, zones: [100, 2800, 2200, 200, 30, 0] },
];

/** Deterministic 0…1 noise, so the page renders the same on every request. */
const noise = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

function historyDay(offset: number) {
  const date = addDays(SAMPLE_TODAY, offset);
  const dow = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
  const t = WEEK_TEMPLATE[dow];
  if (!t) return null;
  const build = 0.75 + 0.25 * Math.min(1, (offset + 180) / 150); // volume builds over the block
  const n = noise(offset + 200);
  const km = t.km ? Math.round(t.km * build * (0.92 + n * 0.16) * 10) / 10 : 0;
  const seconds = km ? Math.round(km * t.pace * (0.97 + n * 0.06)) : 3600 + Math.round(n * 900);
  return { date, dow, t, km, seconds, n };
}

export function sampleOverviewActivities(days = 230): OverviewActivity[] {
  const out: OverviewActivity[] = [];
  for (let o = -days; o <= 0; o++) {
    const d = historyDay(o);
    if (!d || (o > -days + 7 && d.n < 0.08)) continue; // the odd missed day
    if (o === 0) continue; // today is still ahead
    out.push({
      id: `h${o}`,
      sport: d.t.sport,
      sub_sport: d.t.sub_sport ?? null,
      activity_type: d.t.activity_type ?? null,
      name: d.t.title,
      start_time: `${d.date}T${d.dow === 1 || d.dow === 4 ? "16" : "06"}:15:00Z`,
      timezone: "Europe/Prague",
      elapsed_s: d.seconds,
      distance_m: d.km ? d.km * 1000 : null,
      planned_workout_id: null,
      hr_tss: Math.round(d.t.tss * (0.85 + d.n * 0.3)),
      time_in_zones: d.t.zones,
      efficiency_factor: d.t.sport === "running" ? 1.55 + (o + days) * 0.0006 + d.n * 0.05 : null,
    });
  }
  return out;
}

export function sampleOverviewPlans(): OverviewPlan[] {
  const plans: OverviewPlan[] = [];
  for (let o = -7; o <= 7; o++) {
    const d = historyDay(o);
    if (!d) continue;
    plans.push({
      id: `pl${o}`,
      date: d.date,
      sport: d.t.activity_type ?? (d.t.sub_sport ? "strength" : d.t.sport),
      title: d.t.title,
      planned_duration_s: d.km ? null : 3600,
      planned_distance_m: d.km ? Math.round(d.km) * 1000 : null,
      status: o < 0 ? (d.n < 0.08 ? "skipped" : "done") : "planned",
    });
  }
  return plans;
}

export function sampleOverview(): Overview {
  return buildOverview(sampleOverviewActivities(), sampleOverviewPlans(), SAMPLE_TODAY);
}

/** Calendar events (activities, plans, readiness dots) between two ISO days. */
export function sampleCalendarEvents(start: string, end: string): CalendarEvent[] {
  const inRange = (day: string) => day >= start && day < end;
  const acts: CalendarActivity[] = sampleOverviewActivities(400)
    .filter((a) => inRange(a.start_time.slice(0, 10)))
    .map((a) => ({ ...a, planned_workout_id: null, comment_count: noise(a.elapsed_s ?? 1) < 0.15 ? 1 : 0 }));
  const plans: CalendarPlan[] = [];
  for (let o = -21; o <= 60; o++) {
    const d = historyDay(o);
    if (!d || !inRange(d.date)) continue;
    plans.push({
      id: `cp${o}`,
      date: d.date,
      sport: d.t.activity_type ?? (d.t.sub_sport ? "strength" : d.t.sport),
      title: d.t.title,
      description: null,
      planned_duration_s: d.km ? null : 3600,
      planned_distance_m: d.km ? Math.round(d.km) * 1000 : null,
      target_zone: null,
      structure: null,
      status: o >= 0 ? "planned" : d.n < 0.08 ? "skipped" : d.n < 0.2 ? "partial" : "done",
    });
  }
  const dots: CheckinDot[] = readinessSeries(sampleCheckins())
    .filter((s) => inRange(s.date))
    .map((s) => ({ date: s.date, score: s.score, level: s.level, tooltip: `Připravenost ${s.score}` }));
  return buildCalendarEvents(acts, plans, dots, sampleShifts(start, end));
}

/** Made-up work shifts: weekdays, morning and afternoon weeks taking turns. */
function sampleShifts(start: string, end: string): Shift[] {
  const shifts: Shift[] = [];
  for (let d = start; d < end; d = addDays(d, 1)) {
    const date = new Date(`${d}T12:00:00Z`);
    const wd = date.getUTCDay();
    if (wd === 0 || wd === 6) continue;
    const week = Math.floor((date.getTime() + 3 * 86_400_000) / (7 * 86_400_000)); // weeks from Monday
    const morning = week % 2 === 0;
    shifts.push({
      id: `shift-${d}`,
      title: morning ? "Ranní" : "Odpolední",
      date: d,
      endDate: d,
      startTime: morning ? "06:00" : "14:00",
      endTime: morning ? "14:00" : "22:00",
      allDay: false,
      location: null,
    });
  }
  return shifts;
}

/* ---- Strength and health specimens ---- */

export const SAMPLE_EXERCISES = new Map([
  ["sq", "Dřep s činkou"],
  ["dl", "Mrtvý tah"],
  ["bp", "Bench press"],
  ["pu", "Shyby"],
]);

export function sampleStrengthSets(): StrengthSet[] {
  const base: Record<string, number> = { sq: 80, dl: 110, bp: 62.5, pu: 0 };
  const sets: StrengthSet[] = [];
  for (let o = -120; o < 0; o++) {
    const date = addDays(SAMPLE_TODAY, o);
    const dow = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
    const ids = dow === 1 ? ["sq", "bp", "pu"] : dow === 4 ? ["dl", "bp"] : [];
    for (const id of ids) {
      const load = base[id] ? Math.round((base[id] + (o + 120) * 0.12) / 2.5) * 2.5 : null;
      for (let s = 0; s < 4; s++) sets.push({ log_id: `l${o}`, date, exercise_id: id, reps: id === "pu" ? 8 : 5, load_kg: load });
    }
  }
  return sets;
}

export function sampleHealth(): HealthMetric[] {
  const days = Array.from({ length: 90 }, (_, i) => addDays(SAMPLE_TODAY, i - 89));
  const metric = (key: HealthMetric["key"], label: string, unit: string, better: HealthMetric["better"], f: (i: number) => number): HealthMetric => {
    const points = days.map((date, i) => ({ date, value: Math.round(f(i) * 10) / 10 }));
    const avg = (n: number) => Math.round((points.slice(-n).reduce((s, p) => s + p.value, 0) / n) * 10) / 10;
    return { key, label, unit, better, points, avg7: avg(7), avg28: avg(28) };
  };
  return [
    metric("readiness", "Připravenost", "", "higher", (i) => 68 + 8 * Math.sin(i / 5) + noise(i) * 6),
    metric("hrv", "HRV", "ms", "higher", (i) => 62 + i * 0.05 + noise(i + 3) * 8),
    metric("rhr", "Klidový tep", "bpm", "lower", (i) => 50 - i * 0.03 + noise(i + 7) * 3),
    metric("sleep", "Spánek", "h", "higher", (i) => 7 + noise(i + 11) * 1.4),
    metric("weight", "Váha", "kg", null, (i) => 78.4 - i * 0.01 + noise(i + 13) * 0.6),
  ];
}
