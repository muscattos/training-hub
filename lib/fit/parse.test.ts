import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseFit, FitParseError } from "./parse";

// Real exports from Jakub's Fenix 6X Pro. They contain GPS tracks, so they are
// git-ignored; these tests run wherever the fixtures are present.
const FIXTURES = path.join(__dirname, "../../fixtures");
const load = (name: string) => fs.readFileSync(path.join(FIXTURES, name));
const has = (name: string) => fs.existsSync(path.join(FIXTURES, name));

const TRAIL_RUN = "10570347867_ACTIVITY.fit";
const CARDIO = "11552800628_ACTIVITY.fit";
const STRENGTH = "19053078494_ACTIVITY.fit";
const MANUAL_HIKE = "8031351718_ACTIVITY.fit";
const MTB = "11666814459_ACTIVITY.fit";

describe("parseFit", () => {
  it("rejects files that are not FIT", () => {
    expect(() => parseFit(new TextEncoder().encode("hello world, not a fit file"))).toThrow(FitParseError);
  });

  it.runIf(has(TRAIL_RUN))("parses a trail run with HRM-Pro Plus running dynamics", () => {
    const a = parseFit(load(TRAIL_RUN));
    expect(a.sport).toBe("running");
    expect(a.subSport).toBe("trail");
    expect(a.startTime.toISOString()).toBe("2023-02-23T16:55:40.000Z");
    expect(a.timezone).toBe("+01:00");
    expect(a.distanceM).toBeCloseTo(10338.79, 1);
    expect(a.avgHr).toBe(166);
    expect(a.maxHr).toBe(180);
    expect(a.hasGps).toBe(true);
    expect(a.hasRunningDynamics).toBe(true);
    expect(a.hasPower).toBe(false);
    expect(a.isManual).toBe(false);
    expect(a.laps).toHaveLength(13);
    expect(a.laps[0]).toMatchObject({ idx: 0, startOffsetS: 0, trigger: "manual", avgHr: 131 });
    // Garmin stores 84 strides/min + fraction; we show steps/min.
    expect(a.avgCadence).toBe(170);
    expect(a.devices).toContain("hrmProPlus");

    const s = a.streams;
    expect(s.t).toHaveLength(923);
    for (const key of ["hr", "speed", "alt", "lat", "lon", "cad", "gct", "gctBal", "vo", "vr", "stepLen"] as const) {
      expect(s[key], key).toHaveLength(923);
    }
    // Coordinates are converted from semicircles to degrees (Central Europe).
    const lat = s.lat!.find((v) => v !== null)!;
    const lon = s.lon!.find((v) => v !== null)!;
    expect(lat).toBeGreaterThan(48);
    expect(lat).toBeLessThan(51.5);
    expect(lon).toBeGreaterThan(12);
    expect(lon).toBeLessThan(19);
    // Moving time cannot exceed timer time.
    expect(a.movingS!).toBeLessThanOrEqual(a.timerS!);
    expect(a.garminTimeInZone?.secondsPerZone.length).toBeGreaterThan(0);
  });

  it.runIf(has(CARDIO))("parses an indoor session without GPS (karate / cardio)", () => {
    const a = parseFit(load(CARDIO));
    expect(a.sport).toBe("training");
    expect(a.hasGps).toBe(false);
    expect(a.distanceM).toBeNull();
    expect(a.streams.hr?.length).toBe(a.streams.t.length);
    expect(a.streams.lat).toBeUndefined();
    expect(a.avgHr).toBe(120);
  });

  it.runIf(has(STRENGTH))("parses a strength session with sets", () => {
    const a = parseFit(load(STRENGTH));
    expect(a.subSport).toBe("strengthTraining");
    expect(a.sets.length).toBeGreaterThan(0);
    expect(a.sets[0].category).toBe("curl");
  });

  it.runIf(has(MANUAL_HIKE))("parses a manual Garmin Connect entry with no time series", () => {
    const a = parseFit(load(MANUAL_HIKE));
    expect(a.isManual).toBe(true);
    expect(a.sport).toBe("hiking");
    expect(a.distanceM).toBe(25500);
    expect(a.ascentM).toBe(2463);
    expect(a.streams.t).toHaveLength(0);
    expect(a.hasGps).toBe(false);
  });

  it.runIf(has(MTB))("keeps cycling cadence absent and speed present for MTB", () => {
    const a = parseFit(load(MTB));
    expect(a.sport).toBe("cycling");
    expect(a.hasGps).toBe(true);
    expect(a.streams.speed?.length).toBe(a.streams.t.length);
  });
});
