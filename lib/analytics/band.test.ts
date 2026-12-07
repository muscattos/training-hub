import { describe, expect, it } from "vitest";
import { bandStats, formatBandValue, makeBand, outsideBand, parseBandValue, zoneBand } from "./band";

describe("parseBandValue / formatBandValue", () => {
  it("reads pace as m:ss or minutes, other values as numbers with a decimal comma", () => {
    expect(parseBandValue("5:30", "pace")).toBe(330);
    expect(parseBandValue("5", "pace")).toBe(300);
    expect(parseBandValue("5:75", "pace")).toBeNull();
    expect(parseBandValue("62,5", "dec1")).toBe(62.5);
    expect(parseBandValue("", "int")).toBeNull();
    expect(parseBandValue("abc", "int")).toBeNull();
  });
  it("writes values back the same way", () => {
    expect(formatBandValue(330, "pace")).toBe("5:30");
    expect(formatBandValue(119.6, "int")).toBe("120");
  });
});

describe("makeBand", () => {
  it("needs both ends and sorts them", () => {
    expect(makeBand(120, 110)).toEqual({ lo: 110, hi: 120 });
    expect(makeBand(null, 110)).toBeNull();
  });
});

describe("bandStats", () => {
  const t = [0, 1, 2, 3, 4, 5, 100, 101];
  const hr = [100, 115, 118, 125, null, 112, 112, 112];
  it("weights samples by time, caps pauses and skips gaps", () => {
    const s = bandStats(t, hr, { lo: 110, hi: 120 });
    // 0:100 below 1 s, 1–2 inside 2 s, 3:125 above 1 s, 4 gap, 5: pause capped at 10 s, 100: 1 s, 101: last 1 s
    expect(s).toEqual({ totalS: 16, belowS: 1, inS: 14, aboveS: 1 });
  });
  it("counts only the selected stretch", () => {
    expect(bandStats(t, hr, { lo: 110, hi: 120 }, 1, 3)).toEqual({ totalS: 3, belowS: 0, inS: 2, aboveS: 1 });
  });
});

describe("outsideBand", () => {
  it("keeps outside points and their neighbours", () => {
    expect(outsideBand([115, 115, 130, 115, 115], { lo: 110, hi: 120 })).toEqual([null, 115, 130, 115, null]);
  });
});

describe("zoneBand", () => {
  const bounds = [128, 143, 158, 173, 188];
  it("spans the chosen zones", () => {
    expect(zoneBand(bounds, 2, 2, 190)).toEqual({ lo: 143, hi: 157 });
    expect(zoneBand(bounds, 3, 1, 190)).toEqual({ lo: 128, hi: 172 });
  });
  it("ends Z5 at the highest heart rate", () => {
    expect(zoneBand(bounds, 5, 5, 195)).toEqual({ lo: 188, hi: 195 });
    expect(zoneBand(bounds, 5, 5, null)).toEqual({ lo: 188, hi: 208 });
  });
  it("refuses zones that do not exist", () => {
    expect(zoneBand(bounds, 0, 2, 190)).toBeNull();
    expect(zoneBand(bounds, 1, 6, 190)).toBeNull();
  });
});
