import { describe, expect, it } from "vitest";
import { hasWatchData, hrvStatusLabel, secondsToHm, sleepQualityFromScore, watchPrefill } from "./watch";

describe("watch prefill", () => {
  it("maps Garmin sleep score to the 1–5 answer", () => {
    expect([95, 90, 85, 80, 70, 60, 50, 40, 20].map(sleepQualityFromScore)).toEqual([5, 5, 4, 4, 3, 3, 2, 2, 1]);
    expect(sleepQualityFromScore(null)).toBeNull();
    expect(sleepQualityFromScore(0)).toBeNull();
  });

  it("formats seconds as h:mm", () => {
    expect(secondsToHm(27120)).toBe("7:32");
    expect(secondsToHm(3570)).toBe("1:00");
    expect(secondsToHm(0)).toBe("");
    expect(secondsToHm(null)).toBe("");
  });

  it("builds form values from a day", () => {
    expect(watchPrefill({ date: "2026-12-01", sleep_s: 27000, resting_hr: 47, weight_kg: 78.2, sleep_score: 83 })).toEqual({
      sleep_hours: "7:30",
      resting_hr: "47",
      weight_kg: "78,2",
      sleep_quality: 4,
    });
    expect(watchPrefill(null)).toEqual({ sleep_hours: "", resting_hr: "", weight_kg: "", sleep_quality: null });
  });

  it("knows when a row is empty", () => {
    expect(hasWatchData({ date: "2026-12-01", resting_hr: null })).toBe(false);
    expect(hasWatchData({ date: "2026-12-01", stress: 0 })).toBe(true);
    expect(hasWatchData(null)).toBe(false);
  });

  it("translates HRV status", () => {
    expect(hrvStatusLabel("BALANCED")).toBe("vyrovnané");
    expect(hrvStatusLabel("SOMETHING_NEW")).toBe("something_new");
    expect(hrvStatusLabel(null)).toBeNull();
  });
});
