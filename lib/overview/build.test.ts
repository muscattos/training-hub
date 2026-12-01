import { describe, expect, it } from "vitest";
import { buildOverview, type OverviewActivity, type OverviewPlan } from "./build";

const act = (id: string, start: string, o: Partial<OverviewActivity> = {}): OverviewActivity => ({
  id,
  sport: "running",
  sub_sport: null,
  activity_type: null,
  name: null,
  start_time: start,
  timezone: "+01:00",
  elapsed_s: 3600,
  distance_m: 10000,
  planned_workout_id: null,
  hr_tss: 60,
  time_in_zones: [0, 600, 2400, 300, 300, 0],
  efficiency_factor: 1.5,
  ...o,
});
const plan = (id: string, date: string, o: Partial<OverviewPlan> = {}): OverviewPlan => ({
  id,
  date,
  sport: "running",
  title: id,
  planned_duration_s: 3600,
  planned_distance_m: 10000,
  status: "planned",
  ...o,
});

describe("buildOverview", () => {
  const today = "2026-12-02"; // Wednesday
  const o = buildOverview(
    [
      act("a1", "2026-11-30T16:00:00Z", { planned_workout_id: "p1" }),
      act("a2", "2026-12-01T16:00:00Z", { sport: "training", activity_type: "karate", hr_tss: null, time_in_zones: null }),
      act("old", "2026-11-20T16:00:00Z"),
    ],
    [plan("p1", "2026-11-30"), plan("p2", "2026-12-01"), plan("p3", "2026-12-05")],
    today,
  );

  it("summarises this week against the plan", () => {
    expect(o.week.start).toBe("2026-11-30");
    expect(o.week.planned).toEqual({ count: 3, seconds: 10800, meters: 30000 });
    expect(o.week.actual.count).toBe(2);
    expect(o.week.plans.map((p) => p.status)).toEqual(["done", "skipped", "planned"]);
  });
  it("builds 181 days of fitness with load on activity days", () => {
    expect(o.fitness).toHaveLength(181);
    expect(o.fitness.find((d) => d.day === "2026-11-30")?.load).toBe(60);
    expect(o.missingLoad).toBe(1);
  });
  it("groups volume by week and category, intensity over 4 weeks", () => {
    const last = o.volumes[o.volumes.length - 1];
    expect(last.byCategory).toEqual({ running: 3600, karate: 3600 });
    expect(o.intensity.low).toBeCloseTo(3000 / 3600);
    expect(o.efTrend.map((e) => e.day)).toEqual(["2026-11-20", "2026-11-30"]);
  });
});
