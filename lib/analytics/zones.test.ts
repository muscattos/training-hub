import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseFit } from "@/lib/fit/parse";
import { missingForModel, timeInZones, zoneIndex, zoneLowerBounds } from "./zones";

describe("zoneLowerBounds", () => {
  it("%HRmax", () => {
    expect(zoneLowerBounds("hrmax", { hrMax: 200, hrRest: null, lthr: null })).toEqual([100, 120, 140, 160, 180]);
  });
  it("%HRR (Karvonen)", () => {
    expect(zoneLowerBounds("hrr", { hrMax: 200, hrRest: 50, lthr: null })).toEqual([125, 140, 155, 170, 185]);
  });
  it("%LTHR (Friel)", () => {
    expect(zoneLowerBounds("lthr", { hrMax: null, hrRest: null, lthr: 180 })).toEqual([0, 153, 162, 171, 180]);
  });
  it("returns null and lists what is missing", () => {
    const p = { hrMax: 200, hrRest: null, lthr: null };
    expect(zoneLowerBounds("hrr", p)).toBeNull();
    expect(missingForModel("hrr", p)).toEqual(["klidový tep"]);
  });
});

describe("zoneIndex", () => {
  it("puts the boundary value into the upper zone", () => {
    const b = [100, 120, 140, 160, 180];
    expect(zoneIndex(99, b)).toBe(0);
    expect(zoneIndex(100, b)).toBe(1);
    expect(zoneIndex(179, b)).toBe(4);
    expect(zoneIndex(180, b)).toBe(5);
  });
});

describe("timeInZones", () => {
  it("splits each interval between its endpoints and skips pauses", () => {
    const z = timeInZones([0, 4, 8, 108], [110, 130, 130, 130], [100, 120, 140, 160, 180]);
    expect(z).toEqual([0, 2, 6, 0, 0, 0]);
  });
  it("ignores missing heart rate", () => {
    expect(timeInZones([0, 1], [null, 150], [100, 120, 140, 160, 180])).toEqual([0, 0, 0, 0, 0, 0]);
  });
});

// Real data: compare with the time in zones Garmin wrote into each FIT file.
const FIXTURES = ["10570347867", "10615531709", "11471492417", "11552800628", "11666814459", "19053078494"];
describe("timeInZones vs Garmin (real FIT files)", () => {
  for (const id of FIXTURES) {
    const file = `fixtures/${id}_ACTIVITY.fit`;
    it.runIf(existsSync(file))(`${id}: every zone within 60 s of Garmin`, () => {
      const a = parseFit(readFileSync(file));
      const g = a.garminTimeInZone!;
      // Garmin stores the upper bound of Z0..Z5; the first five are our Z1..Z5 lower bounds
      const ours = timeInZones(a.streams.t, a.streams.hr, g.zoneHighBoundaries.slice(0, 5));
      ours.forEach((sec, i) => expect(Math.abs(sec - (g.secondsPerZone[i] ?? 0))).toBeLessThanOrEqual(60));
    });
  }
});
