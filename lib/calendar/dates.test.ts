import { describe, expect, it } from "vitest";
import { addDays, isIsoDay, localDay } from "./dates";

describe("localDay", () => {
  it("uses the activity's own UTC offset", () => {
    expect(localDay("2026-11-30T23:30:00Z", "+01:00")).toBe("2026-12-01");
    expect(localDay("2026-11-30T03:00:00Z", "-05:00")).toBe("2026-11-29");
  });
  it("falls back to Prague time", () => {
    expect(localDay("2026-07-31T22:30:00Z", null)).toBe("2026-08-01");
  });
});

describe("isIsoDay / addDays", () => {
  it("validates calendar days", () => {
    expect(isIsoDay("2026-02-28")).toBe(true);
    expect(isIsoDay("2026-02-30")).toBe(false);
    expect(isIsoDay("1.2.2026")).toBe(false);
  });
  it("adds days across months", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});
