import { describe, expect, it } from "vitest";
import { indexRange, lowerIndex, selectionStats, zoneIndex } from "./selection";

const t = [0, 10, 20, 30, 40, 50];

describe("indexRange", () => {
  it("finds the inclusive sample range", () => {
    expect(lowerIndex(t, 15)).toBe(2);
    expect(indexRange(t, 10, 30)).toEqual([1, 3]);
    expect(indexRange(t, 5, 35)).toEqual([1, 3]);
    expect(indexRange(t, -5, 100)).toEqual([0, 5]);
  });
  it("returns null when nothing is inside", () => {
    expect(indexRange(t, 11, 19)).toBeNull();
    expect(indexRange(t, 60, 70)).toBeNull();
  });
});

describe("selectionStats", () => {
  const s = {
    t,
    dist: [0, 30, 60, 90, 120, 150],
    hr: [100, 120, null, 140, 160, 150],
    alt: [200, 202, 201, 205, 205, 204],
    cad: [170, 172, 174, 176, 178, 180],
  };
  it("summarises a stretch", () => {
    const r = selectionStats(s, 10, 40)!;
    expect(r.durationS).toBe(30);
    expect(r.distanceM).toBe(90);
    expect(r.avgSpeed).toBe(3);
    expect(r.avgHr).toBe(140); // nulls skipped: (120+140+160)/3
    expect(r.maxHr).toBe(160);
    expect(r.avgCad).toBe(175);
    expect(r.ascentM).toBe(4); // 201→205
  });
  it("falls back to mean speed without distance", () => {
    const r = selectionStats({ t, speed: [2, 2, 4, 4, 4, 4] }, 0, 20)!;
    expect(r.distanceM).toBeNull();
    expect(r.avgSpeed).toBeCloseTo(8 / 3);
    expect(r.avgHr).toBeNull();
  });
});

describe("zoneIndex", () => {
  const bounds = [120, 140, 155, 168, 180];
  it("maps heart rate to Z0..Z5", () => {
    expect(zoneIndex(100, bounds)).toBe(0);
    expect(zoneIndex(120, bounds)).toBe(1);
    expect(zoneIndex(150, bounds)).toBe(2);
    expect(zoneIndex(170, bounds)).toBe(4);
    expect(zoneIndex(190, bounds)).toBe(5);
  });
  it("LTHR zones starting at 0 never give Z0", () => {
    expect(zoneIndex(50, [0, 140, 155, 168, 180])).toBe(1);
  });
});
