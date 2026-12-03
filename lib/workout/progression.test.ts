import { describe, expect, it } from "vitest";
import { lastPerformance, lastTimeText, suggestLoad, topReps, type PastSet } from "./progression";

const row = (exercise_id: string, date: string, log_id: string, load_kg: number | null, reps: number | null): PastSet => ({ exercise_id, date, log_id, load_kg, reps });

describe("lastPerformance", () => {
  const rows = [
    row("squat", "2026-11-20", "a", 75, 5),
    row("squat", "2026-11-27", "b", 80, 5),
    row("squat", "2026-11-27", "b", 80, 4),
    row("pull", "2026-11-20", "a", null, 8),
    row("squat", "2026-12-03", "now", 82.5, 5),
  ];

  it("takes all sets of the most recent workout per exercise and skips the current one", () => {
    const l = lastPerformance(rows, "now");
    expect(l.squat).toEqual({ date: "2026-11-27", sets: [{ load_kg: 80, reps: 5 }, { load_kg: 80, reps: 4 }] });
    expect(l.pull.date).toBe("2026-11-20");
  });

  it("formats a short summary", () => {
    expect(lastTimeText(lastPerformance(rows, "now").squat)).toBe("80 kg × 5, 4");
    expect(lastTimeText(lastPerformance(rows, "now").pull)).toBe("8");
  });
});

describe("topReps", () => {
  it("reads the upper end of a rep target", () => {
    expect(topReps("8")).toBe(8);
    expect(topReps("8-10")).toBe(10);
    expect(topReps("6 – 8")).toBe(8);
    expect(topReps("30 s")).toBeNull();
    expect(topReps("max")).toBeNull();
  });
});

describe("suggestLoad", () => {
  const last = (sets: [number | null, number | null][]) => ({ date: "2026-11-27", sets: sets.map(([load_kg, reps]) => ({ load_kg, reps })) });

  it("adds 2.5 kg when every set hit the top of the range", () => {
    expect(suggestLoad("8-10", last([[60, 10], [60, 10], [60, 11]]))).toEqual({ load_kg: 62.5, up: true });
  });

  it("repeats the load when a set fell short", () => {
    expect(suggestLoad("8-10", last([[60, 10], [60, 9]]))).toEqual({ load_kg: 60, up: false });
  });

  it("returns nothing without history or a load", () => {
    expect(suggestLoad("8", undefined)).toBeNull();
    expect(suggestLoad("8", last([[null, 8]]))).toBeNull();
  });

  it("does not progress time-based targets", () => {
    expect(suggestLoad("30 s", last([[20, 30]]))).toEqual({ load_kg: 20, up: false });
  });
});
