import { describe, expect, it } from "vitest";
import type { AthleteSettingsRow } from "@/lib/settings/athlete";
import { computeActivityMetrics } from "./metrics";

const t = Array.from({ length: 3601 }, (_, i) => i);
const hr = t.map((i) => (i < 1800 ? 140 : 150));
const speed = t.map(() => 3);
const v1: AthleteSettingsRow = {
  id: "s1",
  valid_from: "2026-01-01",
  hr_max: 195,
  hr_rest: 50,
  lthr: 170,
  threshold_pace_s_per_km: null,
  zone_model: "hrr",
  zones: [100, 130, 145, 160, 175].map((min, i) => ({ name: `Z${i + 1}`, min })),
};

describe("computeActivityMetrics", () => {
  it("uses the settings version valid that day", () => {
    const m = computeActivityMetrics(
      { localDay: "2026-06-01", avg_speed: 3, avg_hr: 145, file: { streams: { t, hr, speed } as never, garminTimeInZone: null } },
      [v1],
    );
    expect(m.settings_id).toBe("s1");
    expect(m.zone_source).toBe("settings");
    expect(m.time_in_zones?.[2]).toBeCloseTo(1800, -1); // 140 bpm → Z2 (index 0 = below Z1)
    expect(m.time_in_zones?.[3]).toBeCloseTo(1800, -1); // 150 bpm → Z3
    expect(m.trimp).toBeGreaterThan(0);
    expect(m.hr_tss).toBeGreaterThan(0);
    expect(m.cardiac_drift_pct).toBeGreaterThan(0);
  });
  it("returns empty metrics without heart rate or settings", () => {
    const m = computeActivityMetrics({ localDay: "2025-06-01", avg_speed: null, avg_hr: null, file: null }, [v1]);
    expect(m).toMatchObject({ time_in_zones: null, trimp: null, hr_tss: null, settings_id: null, zone_source: null });
  });
});
