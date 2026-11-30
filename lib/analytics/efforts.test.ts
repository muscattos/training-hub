import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseFit } from "@/lib/fit/parse";
import { bestAverageOver, bestTimeForDistance, gradeAdjustedSpeed, hrRecovery, minettiCost } from "./efforts";

describe("bestTimeForDistance", () => {
  it("finds the fastest stretch", () => {
    // 0–1000 m at 4 m/s, then 1000–2000 m at 5 m/s
    const t: number[] = [];
    const d: number[] = [];
    for (let s = 0; s <= 250; s++) { t.push(s); d.push(s * 4); }
    for (let s = 1; s <= 200; s++) { t.push(250 + s); d.push(1000 + s * 5); }
    expect(bestTimeForDistance(t, d, 1000)!.seconds).toBeCloseTo(200, 6);
    expect(bestTimeForDistance(t, d, 400)!.seconds).toBeCloseTo(80, 6);
  });
  it("returns null when the activity is shorter", () => {
    expect(bestTimeForDistance([0, 10], [0, 50], 400)).toBeNull();
  });
});

describe("bestAverageOver", () => {
  it("finds the hardest window", () => {
    const t = Array.from({ length: 601 }, (_, i) => i);
    const hr = t.map((s) => (s >= 300 && s < 420 ? 180 : 140));
    expect(bestAverageOver(t, hr, 120)).toBeCloseTo(180, 0);
    expect(bestAverageOver(t, hr, 1000)).toBeNull();
  });
});

describe("hrRecovery", () => {
  it("drop in bpm 60 s after the end of an interval", () => {
    const t = Array.from({ length: 200 }, (_, i) => i);
    const hr = t.map((s) => (s <= 100 ? 180 : Math.max(130, 180 - (s - 100))));
    expect(hrRecovery(t, hr, 100)).toBe(50);
    expect(hrRecovery(t, hr, 190)).toBeNull();
  });
});

describe("GAP (Minetti)", () => {
  it("flat cost is 3.6 J/kg/m and flat GAP equals speed", () => {
    expect(minettiCost(0)).toBeCloseTo(3.6);
    expect(gradeAdjustedSpeed(3, 0)).toBeCloseTo(3);
  });
  it("uphill is worth more, gentle downhill less", () => {
    expect(gradeAdjustedSpeed(3, 10)).toBeGreaterThan(4);
    expect(gradeAdjustedSpeed(3, -10)).toBeLessThan(3);
  });
});

const run = "fixtures/10570347867_ACTIVITY.fit";
describe("real trail run (10.3 km in 56:39)", () => {
  it.runIf(existsSync(run))("best 1 km and 5 km are plausible", () => {
    const a = parseFit(readFileSync(run));
    const km = bestTimeForDistance(a.streams.t, a.streams.dist, 1000)!.seconds;
    const k5 = bestTimeForDistance(a.streams.t, a.streams.dist, 5000)!.seconds;
    // average pace is ~5:29/km, so the best km is faster but not absurd
    expect(km).toBeLessThan(5.5 * 60);
    expect(km).toBeGreaterThan(3 * 60);
    expect(k5).toBeGreaterThan(5 * km);
    expect(k5).toBeLessThan(5 * 5.6 * 60);
  });
});
