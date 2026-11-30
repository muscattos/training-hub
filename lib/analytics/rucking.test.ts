import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseFit } from "@/lib/fit/parse";
import { gradeSeries, loadDistance, loadPercent, pandolfEnergyKcal, pandolfWatts } from "./rucking";

describe("pandolfWatts", () => {
  it("matches a hand calculation on flat asphalt", () => {
    // 1.5·70 + 2·90·(20/70)² + 1·90·(1.5·1.34²) = 105 + 14.69 + 242.41
    expect(pandolfWatts(70, 20, 1.34, 0, 1)).toBeCloseTo(362.1, 1);
  });
  it("adds the grade term uphill", () => {
    const flat = pandolfWatts(70, 20, 1.34, 0, 1);
    expect(pandolfWatts(70, 20, 1.34, 10, 1) - flat).toBeCloseTo(90 * 0.35 * 1.34 * 10, 6);
  });
  it("treats downhill as flat", () => {
    expect(pandolfWatts(70, 20, 1.34, -10, 1)).toBe(pandolfWatts(70, 20, 1.34, 0, 1));
  });
  it("scales the walking term by terrain", () => {
    const standing = pandolfWatts(70, 20, 0, 0, 1);
    expect(pandolfWatts(70, 20, 0, 0, 2.1)).toBe(standing);
    expect(pandolfWatts(70, 20, 1, 0, 2.1) - standing).toBeCloseTo(2.1 * 90 * 1.5, 6);
  });
});

describe("load metrics", () => {
  it("kg·km and % body mass", () => {
    expect(loadDistance(15, 12500)).toBeCloseTo(187.5);
    expect(loadPercent(15, 75)).toBeCloseTo(20);
  });
});

describe("gradeSeries", () => {
  it("measures grade over at least 30 m", () => {
    const dist = [0, 10, 20, 30, 40, 50, 60];
    const alt = dist.map((d) => d * 0.1);
    expect(gradeSeries(dist, alt).every((g) => g !== null && Math.abs(g - 10) < 1e-9)).toBe(true);
  });
  it("returns null where data is missing", () => {
    expect(gradeSeries([0, null, 40], [0, 1, 4])).toEqual([null, null, null]);
  });
});

describe("pandolfEnergyKcal", () => {
  it("integrates power over time and skips pauses", () => {
    const kcal = pandolfEnergyKcal({ t: [0, 3600, 3620], speed: [1.34, 1.34, 1.34] }, 70, 20, 1);
    // the 3600 s gap is a pause, the 20 s interval counts
    expect(kcal).toBeCloseTo((362.1 * 20) / 4184, 1);
  });

  const hike = "fixtures/11471492417_ACTIVITY.fit";
  it.runIf(existsSync(hike))("gives a plausible value for a real 6.8 h hike with 10 kg", () => {
    const a = parseFit(readFileSync(hike));
    const kcal = pandolfEnergyKcal(a.streams, 75, 10, 1.2);
    // walking-pace metabolic rate for ~85 kg total over ~6.8 h is roughly 1500–4000 kcal
    expect(kcal).toBeGreaterThan(1500);
    expect(kcal).toBeLessThan(4000);
  });
});
