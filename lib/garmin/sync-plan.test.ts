import { describe, expect, it } from "vitest";
import { backfillDateError, isSyncRunning, newActivityIds, syncStartDate } from "./sync-plan";

const now = new Date("2026-11-30T20:00:00Z");

describe("syncStartDate", () => {
  it("overlaps a few days with the newest activity", () => {
    expect(syncStartDate("2026-11-28T06:00:00Z", now)).toBe("2026-11-25");
  });
  it("goes 30 days back on an empty database", () => {
    expect(syncStartDate(null, now)).toBe("2026-10-31");
  });
});

describe("newActivityIds", () => {
  it("skips known and repeated ids", () => {
    expect(newActivityIds([5, 6, 7, 6], [5])).toEqual([6, 7]);
  });
});

describe("isSyncRunning", () => {
  it("treats a fresh running row as running and an old one as stale", () => {
    expect(isSyncRunning({ status: "running", started_at: "2026-11-30T19:55:00Z" }, now)).toBe(true);
    expect(isSyncRunning({ status: "running", started_at: "2026-11-30T19:00:00Z" }, now)).toBe(false);
    expect(isSyncRunning({ status: "ok", started_at: "2026-11-30T19:59:00Z" }, now)).toBe(false);
    expect(isSyncRunning(null, now)).toBe(false);
  });
});

describe("backfillDateError", () => {
  const now = new Date("2026-11-30T12:00:00Z");
  it("accepts a past calendar date", () => {
    expect(backfillDateError("2025-01-15", now)).toBeNull();
  });
  it("rejects bad format, impossible, too old and future dates", () => {
    expect(backfillDateError("15.1.2025", now)).toMatch(/RRRR/);
    expect(backfillDateError("2025-02-30", now)).toMatch(/Neplatné/);
    expect(backfillDateError("2005-01-01", now)).toMatch(/2010/);
    expect(backfillDateError("2026-12-05", now)).toMatch(/budoucnosti/);
  });
});
