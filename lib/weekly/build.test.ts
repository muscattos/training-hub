import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/calendar/dates";
import { readinessSeries, type CheckinValues } from "@/lib/checkin/score";
import { mobilityWeek } from "@/lib/today/mobility";
import { buildWeeklySummary, previousWeekStart, type WeeklyActivity, type WeeklyInput, type WeeklyPlan } from "./build";

const WS = "2026-11-30"; // Monday
const WE = "2026-12-06"; // Sunday

function act(over: Partial<WeeklyActivity> & { id: string; day: string }): WeeklyActivity {
  const { day, ...rest } = over;
  return {
    sport: "running",
    sub_sport: null,
    activity_type: null,
    name: null,
    start_time: `${day}T07:00:00Z`,
    timezone: "+01:00",
    elapsed_s: 3600,
    distance_m: 10000,
    ascent_m: 50,
    load_kg: null,
    planned_workout_id: null,
    hr_tss: 60,
    time_in_zones: [0, 1200, 1800, 300, 300, 0],
    decoupling_pct: null,
    ...rest,
  };
}

function plan(id: string, date: string, title = "Běh"): WeeklyPlan {
  return { id, date, sport: "running", title, planned_duration_s: 3600, planned_distance_m: 10000, status: "planned" };
}

const neutral: CheckinValues = {
  sleep_quality: 4,
  fatigue: 2,
  soreness: 2,
  stress: 2,
  mood: 4,
  motivation: 4,
  sleep_hours: null,
  resting_hr: null,
  weight_kg: null,
  pains: [],
  note: null,
};

function input(over: Partial<WeeklyInput> = {}): WeeklyInput {
  return {
    weekStart: WS,
    activities: [],
    plans: [],
    sets: [],
    exerciseNames: new Map(),
    readiness: null,
    health: [],
    mobility: mobilityWeek(WE, [], []),
    comments: [],
    ...over,
  };
}

describe("previousWeekStart", () => {
  it("gives the Monday of last week on a Monday and on a Sunday", () => {
    expect(previousWeekStart("2026-12-07")).toBe(WS);
    expect(previousWeekStart("2026-12-13")).toBe(WS);
  });
});

describe("buildWeeklySummary", () => {
  it("sums the week and the week before separately, by local day", () => {
    const s = buildWeeklySummary(
      input({
        activities: [
          act({ id: "a", day: "2026-11-30" }),
          act({ id: "b", day: "2026-12-03", activity_type: "rucking", sport: "hiking", distance_m: 8000, load_kg: 15, ascent_m: 200 }),
          act({ id: "prev", day: "2026-11-25", distance_m: 5000 }),
          // Sunday 23:30 UTC is Monday in Prague: belongs to the next week, left out
          act({ id: "late", day: "2026-12-06", start_time: "2026-12-06T23:30:00Z" }),
        ],
      }),
    );
    expect(s.weekEnd).toBe(WE);
    expect(s.totals.current).toEqual({ workouts: 2, seconds: 7200, runKm: 10, ruckKm: 8, ruckKgKm: 120, ascentM: 250 });
    expect(s.totals.previous.workouts).toBe(1);
    expect(s.totals.previous.runKm).toBe(5);
  });

  it("counts plan statuses with the whole week over and lists the missed ones", () => {
    const s = buildWeeklySummary(
      input({
        plans: [plan("p1", "2026-11-30"), plan("p2", "2026-12-02", "Intervaly"), plan("p3", "2026-12-04"), plan("n1", "2026-12-08", "Dlouhý běh")],
        activities: [act({ id: "a", day: "2026-11-30", planned_workout_id: "p1" }), act({ id: "b", day: "2026-12-04", planned_workout_id: "p3", distance_m: 4000, elapsed_s: 1200 })],
      }),
    );
    expect(s.plan.total).toBe(3);
    expect(s.plan.counts).toEqual({ planned: 0, done: 1, partial: 1, skipped: 1 });
    expect(s.plan.missed.map((p) => p.title)).toEqual(["Intervaly"]);
    expect(s.nextWeek.map((p) => p.title)).toEqual(["Dlouhý běh"]);
  });

  it("reports load at the end of the week, intensity of the week and the longest run", () => {
    const s = buildWeeklySummary(
      input({
        activities: [
          act({ id: "old", day: "2026-11-20" }),
          act({ id: "short", day: "2026-12-01", distance_m: 6000 }),
          act({ id: "long", day: "2026-12-06", name: "Dlouhý", distance_m: 18000, decoupling_pct: 4.2 }),
        ],
      }),
    );
    expect(s.load).not.toBeNull();
    expect(s.load!.ctl).toBeGreaterThan(0);
    expect(s.load!.ctlChange).toBeGreaterThan(0);
    expect(s.intensity.total).toBe(2 * 3600);
    expect(s.intensity.low).toBeCloseTo(3000 / 3600);
    expect(s.longestRun).toEqual({ id: "long", name: "Dlouhý", date: WE, km: 18, decouplingPct: 4.2 });
  });

  it("has no load and no longest run in an empty week", () => {
    const s = buildWeeklySummary(input());
    expect(s.load).toBeNull();
    expect(s.longestRun).toBeNull();
    expect(s.intensity.total).toBe(0);
    expect(s.readiness.avg).toBeNull();
    expect(s.readiness.level).toBeNull();
  });

  it("compares strength with the previous week and picks the top 3 exercises by e1RM", () => {
    const set = (log: string, date: string, ex: string, kg: number, reps = 5) => ({ log_id: log, date, exercise_id: ex, load_kg: kg, reps });
    const s = buildWeeklySummary(
      input({
        sets: [
          set("l1", "2026-12-01", "squat", 100),
          set("l1", "2026-12-01", "bench", 70),
          set("l2", "2026-12-03", "deadlift", 120),
          set("l2", "2026-12-03", "row", 50),
          set("l0", "2026-11-25", "squat", 95),
        ],
        exerciseNames: new Map([
          ["squat", "Dřep"],
          ["deadlift", "Mrtvý tah"],
          ["bench", "Bench"],
        ]),
      }),
    );
    expect(s.strength.current).toMatchObject({ week: WS, sets: 4, workouts: 2, tonnage: (100 + 70 + 120 + 50) * 5 });
    expect(s.strength.previous).toMatchObject({ sets: 1, workouts: 1 });
    expect(s.strength.top.map((t) => t.name)).toEqual(["Mrtvý tah", "Dřep", "Bench"]);
    expect(s.strength.top[1].previousBest).toBeCloseTo(95 * (1 + 5 / 30));
    expect(s.strength.top[0].previousBest).toBeNull();
  });

  it("averages readiness and watch values of the week", () => {
    const checkins = Array.from({ length: 14 }, (_, i) => ({ ...neutral, date: addDays("2026-11-23", i) }));
    const s = buildWeeklySummary(
      input({
        readiness: readinessSeries(checkins),
        health: [
          { date: "2026-12-01", resting_hr: 50, hrv_ms: 60 },
          { date: "2026-12-02", resting_hr: 54, hrv_ms: null },
          { date: "2026-11-29", resting_hr: 70, hrv_ms: 10 },
        ],
        mobility: mobilityWeek(WE, [], ["2026-12-01", "2026-12-02", "2026-12-05"]),
      }),
    );
    expect(s.readiness.checkins).toBe(7);
    expect(s.readiness.avg).not.toBeNull();
    expect(s.readiness.previousAvg).not.toBeNull();
    expect(s.readiness.level).not.toBeNull();
    expect(s.readiness.restingHr).toBe(52);
    expect(s.readiness.hrv).toBe(60);
    expect(s.mobility).toEqual({ done: 3, target: 5 });
  });
});
