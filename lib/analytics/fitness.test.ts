import { describe, expect, it } from "vitest";
import { fitnessSeries, intensityDistribution, weekStart, weeklyVolumes } from "./fitness";

describe("fitnessSeries", () => {
  it("rises towards a constant load, ATL faster than CTL", () => {
    const loads = new Map<string, number>();
    for (let d = 1; d <= 28; d++) loads.set(`2026-11-${String(d).padStart(2, "0")}`, 100);
    const s = fitnessSeries(loads, "2026-11-01", "2026-11-28");
    const last = s[s.length - 1];
    expect(s).toHaveLength(28);
    expect(last.atl).toBeGreaterThan(95); // 7-day average is almost there after 4 weeks
    expect(last.ctl).toBeGreaterThan(40);
    expect(last.ctl).toBeLessThan(60);
    expect(last.tsb).toBeLessThan(0); // fatigue above fitness while building
  });
  it("uses yesterday's values for form", () => {
    const s = fitnessSeries(new Map([["2026-11-02", 100]]), "2026-11-01", "2026-11-03");
    expect(s[1].tsb).toBe(0); // load of the day itself does not count yet
    expect(s[2].tsb).toBeLessThan(0);
  });
});

describe("weekStart / weeklyVolumes", () => {
  it("finds Monday", () => {
    expect(weekStart("2026-11-30")).toBe("2026-11-30"); // Monday
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // Sunday
  });
  it("groups seconds by week and category", () => {
    const rows = weeklyVolumes(
      [
        { day: "2026-11-30", category: "running", seconds: 3600 },
        { day: "2026-12-02", category: "karate", seconds: 5400 },
        { day: "2026-11-25", category: "running", seconds: 1800 },
        { day: "2026-01-01", category: "running", seconds: 999 },
      ],
      "2026-12-03",
      2,
    );
    expect(rows).toEqual([
      { week: "2026-11-23", byCategory: { running: 1800 }, total: 1800 },
      { week: "2026-11-30", byCategory: { running: 3600, karate: 5400 }, total: 9000 },
    ]);
  });
});

describe("intensityDistribution", () => {
  it("groups zones into low / moderate / high", () => {
    const d = intensityDistribution([
      [100, 200, 500, 100, 50, 50],
      [0, 0, 0, 0, 0, 0],
    ]);
    expect(d.total).toBe(1000);
    expect(d.low).toBeCloseTo(0.8);
    expect(d.moderate).toBeCloseTo(0.1);
    expect(d.high).toBeCloseTo(0.1);
  });
});
