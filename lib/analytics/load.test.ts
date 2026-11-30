import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseFit } from "@/lib/fit/parse";
import {
  aerobicDecoupling,
  banisterTrimp,
  cardiacDrift,
  efficiencyFactor,
  halves,
  hrTss,
  trimpOneHourAtThreshold,
} from "./load";

const seconds = (n: number, step = 1) => Array.from({ length: n / step + 1 }, (_, i) => i * step);

describe("banisterTrimp", () => {
  it("matches the formula for a constant heart rate", () => {
    const t = seconds(3600);
    const hr = t.map(() => 150);
    const r = (150 - 50) / (200 - 50);
    expect(banisterTrimp(t, hr, 50, 200)).toBeCloseTo(60 * r * 0.64 * Math.exp(1.92 * r), 6);
  });
  it("uses the female coefficients", () => {
    const t = seconds(600);
    const hr = t.map(() => 150);
    const r = (150 - 50) / 150;
    expect(banisterTrimp(t, hr, 50, 200, "female")).toBeCloseTo(10 * r * 0.86 * Math.exp(1.67 * r), 6);
  });
  it("skips pauses and heart rate below rest", () => {
    expect(banisterTrimp([0, 100, 101], [40, 40, 40], 50, 200)).toBe(0);
  });
});

describe("hrTss", () => {
  it("is 100 for one hour at threshold", () => {
    const t = seconds(3600);
    const trimp = banisterTrimp(t, t.map(() => 175), 50, 200);
    expect(hrTss(trimp, 175, 50, 200)).toBeCloseTo(100, 6);
    expect(trimpOneHourAtThreshold(175, 50, 200)).toBeCloseTo(trimp, 6);
  });
});

describe("halves, decoupling, drift", () => {
  it("detects decoupling when HR rises at the same speed", () => {
    const t = seconds(3600, 2);
    const hr = t.map((s) => (s < 1800 ? 140 : 147));
    const speed = t.map(() => 3);
    const h = halves(t, hr, speed)!;
    expect(h[0].avgHr).toBeCloseTo(140, 0);
    expect(h[1].avgHr).toBeCloseTo(147, 0);
    expect(cardiacDrift(h)).toBeCloseTo(5, 0);
    expect(aerobicDecoupling(h)).toBeCloseTo((1 - 140 / 147) * 100, 0);
  });
  it("needs at least 20 minutes", () => {
    const t = seconds(600);
    expect(halves(t, t.map(() => 140))).toBeNull();
  });
  it("EF is metres per minute per beat", () => {
    expect(efficiencyFactor(3, 150)).toBeCloseTo(1.2);
  });
});

const run = "fixtures/10570347867_ACTIVITY.fit";
describe("real trail run", () => {
  it.runIf(existsSync(run))("gives plausible values", () => {
    const a = parseFit(readFileSync(run));
    const g = a.garminTimeInZone!;
    const trimp = banisterTrimp(a.streams.t, a.streams.hr, g.restingHr!, g.maxHr!);
    // ~57 min mostly at 160–175 bpm: TRIMP roughly 80–160
    expect(trimp).toBeGreaterThan(80);
    expect(trimp).toBeLessThan(160);
    const h = halves(a.streams.t, a.streams.hr!, a.streams.speed)!;
    expect(Math.abs(aerobicDecoupling(h)!)).toBeLessThan(25);
    expect(Math.abs(cardiacDrift(h))).toBeLessThan(15);
  });
});
