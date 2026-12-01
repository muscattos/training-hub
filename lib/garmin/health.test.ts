import { describe, expect, it } from "vitest";
import { HEALTH_ENDPOINTS, healthRangePaths, parseHealthRange, probeHealth, shapeTree, weightKg } from "./health";

describe("shapeTree", () => {
  it("lists field names and types, never values", () => {
    const lines = shapeTree({ a: 1, b: "secret", c: null, d: [{ x: true }, { x: false }], e: [] });
    expect(lines).toEqual(["{", "  a: number", "  b: string", "  c: null", "  d: array[2]", "    [0]: {", "      x: boolean", "  e: array[0]"]);
    expect(lines.join("\n")).not.toContain("secret");
  });

  it("stops at max depth", () => {
    expect(shapeTree({ a: { b: { c: 1 } } }, 0, 1)).toEqual(["{", "  a: {…1 polí}"]);
  });
});

describe("health endpoints", () => {
  it("paths as in Garmin's official client", () => {
    const paths = Object.fromEntries(HEALTH_ENDPOINTS.map((e) => [e.key, e.path("2026-12-01")]));
    expect(paths.sleep).toBe("/sleep-service/sleep/dailySleep?date=2026-12-01");
    expect(paths.hrv).toBe("/hrv-service/hrv/2026-12-01");
    expect(paths.daily_summaries).toBe("/usersummary-service/v2/dailysummaries?startDate=2026-12-01&endDate=2026-12-01");
    expect(paths.weight).toBe("/weight-service/weight/range/2026-11-25/2026-12-01?includeAll=true");
  });

  it("probe reports status and shape per endpoint, errors do not stop the rest", async () => {
    const f = (async (url: string) => {
      if (url.includes("hrv-service/hrv/2026")) return new Response(null, { status: 204 });
      if (url.includes("stress")) return new Response("nope", { status: 403 });
      return new Response(JSON.stringify({ restingHeartRate: 48 }), { status: 200 });
    }) as typeof fetch;
    const r = await probeHealth("t", "2026-12-01", f);
    const by = Object.fromEntries(r.map((x) => [x.key, x]));
    expect(by.sleep.shape).toEqual(["{", "  restingHeartRate: number"]);
    expect(by.hrv.shape).toEqual(["null"]);
    expect(by.stress.status).toBe(403);
  });
});

describe("parseHealthRange", () => {
  // Shapes as logged from real responses (values made up).
  const sleep = [
    {
      id: 1,
      calendarDate: "2026-11-30",
      sleepTimeSeconds: 27120,
      deepSleepSeconds: 5400,
      lightSleepSeconds: 15000,
      remSleepSeconds: 6720,
      awakeSleepSeconds: 600,
      sleepStartTimestampGMT: Date.UTC(2026, 10, 29, 21, 50),
      sleepEndTimestampGMT: Date.UTC(2026, 10, 30, 5, 42),
      averageRespirationValue: 14.5,
      sleepScores: { overall: { value: 82, qualifierKey: "GOOD" } },
    },
    { calendarDate: "2026-12-01", sleepTimeSeconds: 0, sleepScores: {} },
    { calendarDate: "2026-11-01", sleepTimeSeconds: 30000 }, // outside the range
  ];
  const hrv = {
    hrvSummaries: [{ calendarDate: "2026-11-30", weeklyAvg: 58, lastNightAvg: 54, status: "BALANCED", baseline: null }],
    userProfilePk: 1,
  };
  const summaries = {
    data: [
      {
        calendarDate: "2026-11-30",
        heartRate: { minValue: 45, maxValue: 160, restingValue: 47 },
        bodyBattery: { minValue: 20, maxValue: 88, chargedValue: 61, drainedValue: 70 },
        stress: { avgLevel: 27, maxLevel: 90 },
      },
      { calendarDate: "2026-12-01", heartRate: { restingValue: 0 }, stress: { avgLevel: -1 } },
    ],
  };
  const weight = { dailyWeightSummaries: [], previousDateWeight: { calendarDate: "2026-11-29", weight: 78240 } };

  it("merges the four sources into one row per day", () => {
    const rows = parseHealthRange("2026-11-29", "2026-12-01", { sleep, hrv, summaries, weight });
    expect(rows.map((r) => r.date)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01"]);
    expect(rows[1]).toMatchObject({
      sleep_s: 27120,
      sleep_score: 82,
      sleep_deep_s: 5400,
      sleep_rem_s: 6720,
      sleep_start: "2026-11-29T21:50:00.000Z",
      sleep_end: "2026-11-30T05:42:00.000Z",
      respiration_avg: 14.5,
      hrv_ms: 54,
      hrv_weekly_ms: 58,
      hrv_status: "BALANCED",
      resting_hr: 47,
      body_battery: 88,
      body_battery_charged: 61,
      stress: 27,
      weight_kg: null,
    });
    expect(rows[0].weight_kg).toBe(78.2);
  });

  it("turns zeros and Garmin's negative 'no data' into null", () => {
    const today = parseHealthRange("2026-11-29", "2026-12-01", { sleep, summaries }).find((r) => r.date === "2026-12-01")!;
    expect(today.sleep_s).toBeNull();
    expect(today.sleep_score).toBeNull();
    expect(today.resting_hr).toBeNull();
    expect(today.stress).toBeNull();
  });

  it("survives missing or broken sources", () => {
    expect(parseHealthRange("2026-11-29", "2026-12-01", { sleep: null, hrv: "x", summaries: { data: [null, 3] } })).toEqual([]);
  });

  it("range paths match the endpoints that answered in the probe", () => {
    const p = healthRangePaths("2026-11-25", "2026-12-01");
    expect(p.sleep).toBe("/sleep-service/sleep/dailySleepSummariesByDate?startDate=2026-11-25&endDate=2026-12-01");
    expect(p.hrv).toBe("/hrv-service/hrv/daily/2026-11-25/2026-12-01");
    expect(p.summaries).toBe("/usersummary-service/v2/dailysummaries?startDate=2026-11-25&endDate=2026-12-01");
    expect(p.weight).toBe("/weight-service/weight/range/2026-11-25/2026-12-01?includeAll=true");
  });
});

describe("weightKg", () => {
  it("reads grams or kilograms and rejects nonsense", () => {
    expect(weightKg(78240)).toBe(78.2);
    expect(weightKg(78.26)).toBe(78.3);
    expect(weightKg(0)).toBeNull();
    expect(weightKg(5000)).toBeNull();
    expect(weightKg("78")).toBeNull();
  });
});
