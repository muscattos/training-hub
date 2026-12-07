import { describe, expect, it } from "vitest";
import type { TodayPlan } from "./plan";
import { buildTodayWeek, type WeekActivity } from "./week";

// Wednesday; the week is Mon 2026-12-07 … Sun 2026-12-13
const TODAY = "2026-12-09";

const plan = (o: Partial<TodayPlan>): TodayPlan => ({
  id: "p",
  date: TODAY,
  sport: "running",
  title: "Běh",
  description: null,
  planned_duration_s: null,
  planned_distance_m: null,
  status: "planned",
  source: "excel",
  program_id: null,
  program_session_id: null,
  workout: "none",
  ...o,
});

const act = (o: Partial<WeekActivity>): WeekActivity => ({
  id: "a",
  sport: "running",
  sub_sport: null,
  activity_type: null,
  name: "Běh",
  start_time: `${TODAY}T07:00:00Z`,
  timezone: "+01:00",
  elapsed_s: 3600,
  distance_m: 10000,
  ascent_m: 50,
  load_kg: null,
  planned_workout_id: null,
  ...o,
});

describe("buildTodayWeek", () => {
  it("lays out Monday to Sunday", () => {
    const w = buildTodayWeek(TODAY, [], []);
    expect(w.start).toBe("2026-12-07");
    expect(w.end).toBe("2026-12-13");
    expect(w.days.map((d) => d.date)).toEqual(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
  });

  it("puts plans on their day and counts statuses", () => {
    const w = buildTodayWeek(
      TODAY,
      [
        plan({ id: "mon", date: "2026-12-07", status: "done" }),
        plan({ id: "tue", date: "2026-12-08", status: "skipped" }),
        plan({ id: "wed", status: "partial" }),
        plan({ id: "thu", date: "2026-12-10", sport: "strength", workout: "started" }),
      ],
      [],
    );
    expect(w.plans).toEqual({ total: 4, done: 1, partial: 1, skipped: 1 });
    expect(w.days[3].dots).toEqual([{ kind: "plan", id: "thu", title: "Běh", sport: "strength", status: "planned", started: true }]);
  });

  it("ignores plans outside the week (next Monday for the tomorrow peek)", () => {
    const w = buildTodayWeek("2026-12-13", [plan({ id: "next", date: "2026-12-14" })], []);
    expect(w.plans.total).toBe(0);
  });

  it("shows unpaired recordings as extras and paired ones only through their plan", () => {
    const w = buildTodayWeek(
      TODAY,
      [plan({ id: "p1", status: "done" })],
      [act({ id: "paired", planned_workout_id: "p1" }), act({ id: "walk", sport: "walking", name: "Procházka" })],
    );
    const dots = w.days[2].dots;
    expect(dots.map((d) => `${d.kind}:${d.id}`)).toEqual(["plan:p1", "extra:walk"]);
    expect(dots[1]).toMatchObject({ sport: "walking", title: "Procházka" });
  });

  it("uses the local day of the recording", () => {
    // 23:30 UTC on Sunday 6 Dec = 00:30 on Monday 7 Dec in Prague
    const w = buildTodayWeek(TODAY, [], [act({ id: "late", start_time: "2026-12-06T23:30:00Z" })]);
    expect(w.days[0].dots).toHaveLength(1);
    expect(w.totals.workouts).toBe(1);
  });

  it("sums running and rucking volume against the planned running distance", () => {
    const w = buildTodayWeek(
      TODAY,
      [plan({ id: "r1", planned_distance_m: 8000 }), plan({ id: "r2", sport: "trail_running", planned_distance_m: 12000 }), plan({ id: "s", sport: "strength", planned_distance_m: 5000 })],
      [act({ id: "run", distance_m: 9000 }), act({ id: "ruck", activity_type: "rucking", distance_m: 6000, load_kg: 20 })],
    );
    expect(w.plannedRunKm).toBe(20);
    expect(w.totals.runKm).toBe(9);
    expect(w.totals.ruckKm).toBe(6);
    expect(w.totals.ruckKgKm).toBe(120);
    expect(w.totals.seconds).toBe(7200);
  });
});
