import { describe, expect, it } from "vitest";
import { parsePace, parseSettingsForm, settingsForDate, type AthleteSettingsRow } from "./athlete";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("parseSettingsForm", () => {
  it("snapshots %HRR zones", () => {
    const r = parseSettingsForm(form({ valid_from: "2026-11-01", hr_max: "200", hr_rest: "50", zone_model: "hrr", threshold_pace: "4:30" }));
    expect(r.errors).toEqual([]);
    expect(r.value?.zones.map((z) => z.min)).toEqual([125, 140, 155, 170, 185]);
    expect(r.value?.threshold_pace_s_per_km).toBe(270);
  });
  it("explains what a model needs", () => {
    const r = parseSettingsForm(form({ valid_from: "2026-11-01", hr_max: "200", zone_model: "lthr" }));
    expect(r.errors).toEqual(["Model %LTHR potřebuje LTHR."]);
  });
  it("rejects nonsense values", () => {
    const r = parseSettingsForm(form({ valid_from: "", hr_max: "300", hr_rest: "40", zone_model: "hrmax", threshold_pace: "abc" }));
    expect(r.errors.length).toBe(3);
  });
});

describe("parsePace", () => {
  it("parses m:ss", () => {
    expect(parsePace("4:05")).toBe(245);
    expect(parsePace("4:5")).toBeNull();
  });
});

describe("settingsForDate", () => {
  const v = (valid_from: string) => ({ valid_from }) as AthleteSettingsRow;
  it("picks the latest version that started on or before the day", () => {
    const versions = [v("2026-01-01"), v("2026-06-01"), v("2025-01-01")];
    expect(settingsForDate(versions, "2026-05-31")?.valid_from).toBe("2026-01-01");
    expect(settingsForDate(versions, "2026-06-01")?.valid_from).toBe("2026-06-01");
    expect(settingsForDate(versions, "2024-12-31")).toBeNull();
  });
});
