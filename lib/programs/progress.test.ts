import { describe, expect, it } from "vitest";
import { complianceByWeek, e1rm, exerciseProgress, targetReached, weekCompliance } from "./progress";

describe("e1rm", () => {
  it("uses Epley within 1–12 reps", () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(100, 5)).toBeCloseTo(116.67, 2);
    expect(e1rm(80, 10)).toBeCloseTo(106.67, 2);
    expect(e1rm(100, 13)).toBeNull();
    expect(e1rm(null, 5)).toBeNull();
    expect(e1rm(0, 5)).toBeNull();
  });
});

describe("exerciseProgress", () => {
  it("groups by day with best e1RM, volume and heaviest load", () => {
    const sets = [
      { date: "2026-12-15", exercise_id: "front-squat", reps: 6, load_kg: 80 },
      { date: "2026-12-15", exercise_id: "front-squat", reps: 5, load_kg: 85 },
      { date: "2026-12-15", exercise_id: "goblet-squat", reps: 10, load_kg: 24 },
      { date: "2026-12-08", exercise_id: "front-squat", reps: null, load_kg: null },
    ];
    expect(exerciseProgress(sets, "front-squat")).toEqual([
      { date: "2026-12-08", e1rm: null, volume: 0, sets: 1, bestLoad: null },
      { date: "2026-12-15", e1rm: 85 * (1 + 5 / 30), volume: 80 * 6 + 85 * 5, sets: 2, bestLoad: 85 },
    ]);
  });
});

describe("weekCompliance", () => {
  it("counts finished sessions and logged sets, without micro-blocks by default", () => {
    const sessions = [
      { session_id: "s1", kind: "strength" },
      { session_id: "s2", kind: "strength" },
      { session_id: "m1", kind: "mobility-micro" },
    ];
    const planned = new Map([["s1", 20], ["s2", 18], ["m1", 4]]);
    const logs = [
      { session_id: "s1", finished: true, sets: 19 },
      { session_id: "s2", finished: false, sets: 5 },
      { session_id: "m1", finished: true, sets: 4 },
    ];
    expect(weekCompliance(sessions, planned, logs)).toEqual({ sessionsPlanned: 2, sessionsDone: 1, setsPlanned: 38, setsDone: 24 });
    expect(weekCompliance(sessions, planned, logs, true).sessionsDone).toBe(2);
  });
});

describe("targetReached", () => {
  it("respects the direction", () => {
    expect(targetReached(36, "higher", [32, 35, 38, 40])).toBe(2);
    expect(targetReached(10, "higher", [15, 17, null, 20])).toBe(0);
    expect(targetReached(118, "lower", [125, 120, 115, 110])).toBe(2);
  });
});

describe("complianceByWeek", () => {
  it("lists started weeks newest first with their own sessions", () => {
    const weeks = [
      { week_no: 1, start_date: "2026-11-30" },
      { week_no: 2, start_date: "2026-12-07" },
      { week_no: 3, start_date: "2026-12-14" },
    ];
    const sessions = [
      { session_id: "w01-s1", week_no: 1, kind: "strength" },
      { session_id: "w01-m1", week_no: 1, kind: "mobility-micro" },
      { session_id: "w02-s1", week_no: 2, kind: "strength" },
      { session_id: "w03-s1", week_no: 3, kind: "strength" },
    ];
    const planned = new Map([["w01-s1", 10], ["w02-s1", 12], ["w03-s1", 12]]);
    const logs = [{ session_id: "w01-s1", finished: true, sets: 9 }];
    const rows = complianceByWeek(weeks, sessions, planned, logs, "2026-12-08");
    expect(rows.map((r) => r.week_no)).toEqual([2, 1]);
    expect(rows[1]).toMatchObject({ sessionsPlanned: 1, sessionsDone: 1, setsPlanned: 10, setsDone: 9 });
    expect(rows[0]).toMatchObject({ sessionsPlanned: 1, sessionsDone: 0, setsPlanned: 12, setsDone: 0 });
  });
});
