import { describe, expect, it } from "vitest";
import { exerciseSummaries, weekStart, weeklyStrength } from "./summary";

const set = (date: string, exercise_id: string, load_kg: number | null, reps: number | null, log_id = date) => ({
  date,
  exercise_id,
  load_kg,
  reps,
  log_id,
});

describe("exerciseSummaries", () => {
  it("summarises each exercise and sorts by the last training day", () => {
    const rows = exerciseSummaries(
      [set("2026-11-01", "squat", 100, 5), set("2026-11-20", "squat", 110, 5), set("2026-11-25", "plank", null, 60)],
      "2026-12-03",
    );
    expect(rows.map((r) => r.exercise_id)).toEqual(["plank", "squat"]);
    const squat = rows[1];
    expect(squat.days).toBe(2);
    expect(squat.bestE1rm).toBeCloseTo(110 * (1 + 5 / 30));
    expect(squat.lastE1rm).toBeCloseTo(110 * (1 + 5 / 30));
    expect(rows[0].bestE1rm).toBeNull(); // no load, no estimate
  });

  it("compares the best e1RM of the last 4 weeks with the 4 weeks before", () => {
    const [row] = exerciseSummaries([set("2026-10-20", "dl", 100, 1), set("2026-11-20", "dl", 110, 1)], "2026-12-03");
    expect(row.trendPct).toBeCloseTo(10);
  });

  it("has no trend without data in both windows", () => {
    const [row] = exerciseSummaries([set("2026-11-20", "dl", 110, 1)], "2026-12-03");
    expect(row.trendPct).toBeNull();
  });
});

describe("weeklyStrength", () => {
  it("finds Monday", () => {
    expect(weekStart("2026-12-03")).toBe("2026-11-30"); // Thursday
    expect(weekStart("2026-11-30")).toBe("2026-11-30");
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // Sunday
  });

  it("sums sets, tonnage and workouts per week, keeping empty weeks", () => {
    const weeks = weeklyStrength(
      [set("2026-12-01", "a", 50, 10, "l1"), set("2026-12-01", "b", null, 10, "l1"), set("2026-12-03", "a", 60, 5, "l2")],
      "2026-12-03",
      3,
    );
    expect(weeks.map((w) => w.week)).toEqual(["2026-11-16", "2026-11-23", "2026-11-30"]);
    expect(weeks[2]).toEqual({ week: "2026-11-30", sets: 3, tonnage: 800, workouts: 2 });
    expect(weeks[0].sets).toBe(0);
  });
});
