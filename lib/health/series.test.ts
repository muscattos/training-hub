import { describe, expect, it } from "vitest";
import { healthMetrics, trendTone, type HealthRow } from "./series";

const row = (date: string, v: Partial<HealthRow>): HealthRow => ({
  date,
  resting_hr: null,
  hrv_ms: null,
  sleep_s: null,
  sleep_score: null,
  body_battery: null,
  weight_kg: null,
  ...v,
});

describe("healthMetrics", () => {
  const rows = [
    row("2026-12-03", { hrv_ms: 60, sleep_s: 7.5 * 3600, weight_kg: 80 }),
    row("2026-11-01", { hrv_ms: 50 }),
    row("2026-11-20", { hrv_ms: 40 }),
  ];

  it("keeps only metrics with data, sorted by date, sleep in hours", () => {
    const m = healthMetrics(rows, [], "2026-12-03");
    expect(m.map((x) => x.key)).toEqual(["hrv", "sleep", "weight"]);
    expect(m[0].points.map((p) => p.date)).toEqual(["2026-11-01", "2026-11-20", "2026-12-03"]);
    expect(m[1].points[0].value).toBe(7.5);
  });

  it("averages the last 7 and 28 days", () => {
    const hrv = healthMetrics(rows, [], "2026-12-03")[0];
    expect(hrv.avg7).toBe(60);
    expect(hrv.avg28).toBe(50); // 40 and 60; 1 Nov is older than 28 days
  });

  it("puts readiness first and can hide weight for the coach", () => {
    const m = healthMetrics(rows, [{ date: "2026-12-03", score: 70 }], "2026-12-03", { includeWeight: false });
    expect(m.map((x) => x.key)).toEqual(["readiness", "hrv", "sleep"]);
  });
});

describe("trendTone", () => {
  const base = { key: "hrv" as const, label: "", unit: "", points: [] };
  it("reads direction by metric", () => {
    expect(trendTone({ ...base, better: "higher", avg7: 60, avg28: 50 })).toBe("good");
    expect(trendTone({ ...base, better: "lower", avg7: 60, avg28: 50 })).toBe("bad");
    expect(trendTone({ ...base, better: "higher", avg7: 50.5, avg28: 50 })).toBe("flat");
    expect(trendTone({ ...base, better: null, avg7: 90, avg28: 50 })).toBe("flat");
  });
});
