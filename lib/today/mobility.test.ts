import { describe, expect, it } from "vitest";
import { mobilityWeek, mondayOf } from "./mobility";

describe("mondayOf", () => {
  it("finds the Monday of the week", () => {
    expect(mondayOf("2026-12-04")).toBe("2026-11-30"); // Friday
    expect(mondayOf("2026-11-30")).toBe("2026-11-30"); // Monday
    expect(mondayOf("2026-12-06")).toBe("2026-11-30"); // Sunday
  });
});

describe("mobilityWeek", () => {
  it("counts each day once and only inside the week", () => {
    const w = mobilityWeek(
      "2026-12-16",
      ["2026-12-14", "2026-12-15", "2026-12-17", "2026-12-21"],
      ["2026-12-14", "2026-12-14", "2026-12-15", "2026-12-13"],
    );
    expect(w.days.map((d) => d.date)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
    expect(w.done).toBe(2);
    expect(w.planned).toBe(3);
    expect(w.target).toBe(5);
    expect(w.days[3]).toEqual({ date: "2026-12-17", planned: true, done: false });
  });
});
