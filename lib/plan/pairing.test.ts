import { describe, expect, it } from "vitest";
import { autoPair, planStatus, sportMatch, type PairActivity, type PairPlan } from "./pairing";

const act = (id: string, o: Partial<PairActivity> = {}): PairActivity => ({
  id,
  sport: "running",
  sub_sport: null,
  activity_type: null,
  start_time: "2026-12-07T16:00:00Z",
  timezone: "+01:00",
  elapsed_s: 3600,
  distance_m: 10000,
  planned_workout_id: null,
  ...o,
});
const plan = (id: string, o: Partial<PairPlan> = {}): PairPlan => ({
  id,
  date: "2026-12-07",
  sport: "running",
  planned_duration_s: 3600,
  planned_distance_m: null,
  status: "planned",
  ...o,
});

describe("sportMatch", () => {
  it("matches exact and related sports", () => {
    expect(sportMatch("running", "running")).toBe(2);
    expect(sportMatch("running", "trail_running")).toBe(1);
    expect(sportMatch("rucking", "hiking")).toBe(1);
    expect(sportMatch("karate", "running")).toBe(0);
  });
});

describe("autoPair", () => {
  it("pairs a fresh activity with the plan on its local day", () => {
    expect(autoPair([plan("p1")], [act("a1")], { activityIds: ["a1"] })).toEqual([{ activityId: "a1", planId: "p1" }]);
  });
  it("uses the local day, not UTC", () => {
    const late = act("a1", { start_time: "2026-12-06T23:30:00Z" }); // 00:30 on 7 Dec in Prague
    expect(autoPair([plan("p1")], [late], { activityIds: ["a1"] })).toHaveLength(1);
  });
  it("prefers the same sport, then the longer activity", () => {
    const links = autoPair(
      [plan("run"), plan("kar", { sport: "karate" })],
      [act("trail", { sub_sport: "trail", elapsed_s: 7200 }), act("road", { elapsed_s: 1800 }), act("k", { activity_type: "karate" })],
      { activityIds: ["trail", "road", "k"] },
    );
    expect(links).toEqual(
      expect.arrayContaining([
        { activityId: "road", planId: "run" },
        { activityId: "k", planId: "kar" },
      ]),
    );
    expect(links).toHaveLength(2);
  });
  it("never reuses linked items and only pairs fresh ones", () => {
    const linked = act("a0", { planned_workout_id: "p1" });
    expect(autoPair([plan("p1")], [linked, act("a1")], { activityIds: ["a1"] })).toEqual([]);
    expect(autoPair([plan("p2")], [act("a1")], {})).toEqual([]);
    expect(autoPair([plan("p2")], [act("a1")], { planIds: ["p2"] })).toEqual([{ activityId: "a1", planId: "p2" }]);
  });
});

describe("planStatus", () => {
  const today = "2026-12-08";
  it("derives done / partial from distance, else duration", () => {
    expect(planStatus(plan("p", { planned_distance_m: 10000 }), [{ elapsed_s: 100, distance_m: 8500 }], today)).toBe("done");
    expect(planStatus(plan("p", { planned_distance_m: 10000 }), [{ elapsed_s: 9999, distance_m: 5000 }], today)).toBe("partial");
    expect(planStatus(plan("p"), [{ elapsed_s: 2000, distance_m: null }], today)).toBe("partial");
    expect(planStatus(plan("p", { planned_duration_s: null }), [{ elapsed_s: 10, distance_m: null }], today)).toBe("done");
  });
  it("marks past plans without activity as skipped", () => {
    expect(planStatus(plan("p"), [], today)).toBe("skipped");
    expect(planStatus(plan("p", { date: today }), [], today)).toBe("planned");
  });
  it("keeps a manual status", () => {
    expect(planStatus(plan("p", { status: "done" }), [], today)).toBe("done");
  });
});
