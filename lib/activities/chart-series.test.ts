import { describe, expect, it } from "vitest";
import { buildChartSeries, robustRange, trackPoints } from "./chart-series";

describe("buildChartSeries", () => {
  it("returns only heart rate for an activity without GPS", () => {
    const s = buildChartSeries({ t: [0, 1], hr: [100, 110], speed: [null, null] }, "training");
    expect(s.map((x) => x.key)).toEqual(["hr"]);
  });

  it("converts running speed to pace in s/km and hides standing still", () => {
    const [pace] = buildChartSeries({ t: [0, 1, 2], speed: [4, 0.2, null] }, "running");
    expect(pace.key).toBe("pace");
    expect(pace.invert).toBe(true);
    expect(pace.values).toEqual([250, null, null]);
  });

  it("uses km/h for cycling", () => {
    const [speed] = buildChartSeries({ t: [0], speed: [10] }, "cycling");
    expect(speed.key).toBe("speed");
    expect(speed.values).toEqual([36]);
  });

  it("adds running dynamics with display units", () => {
    const s = buildChartSeries({ t: [0], gct: [250], vo: [85], stepLen: [1200] }, "running");
    expect(s.map((x) => x.key)).toEqual(["gct", "vo", "stepLen"]);
    expect(s[1].values).toEqual([8.5]);
    expect(s[2].values).toEqual([1.2]);
  });
});

describe("trackPoints", () => {
  it("skips samples without coordinates and keeps the stream index", () => {
    const pts = trackPoints({ t: [0, 1, 2], lat: [50, null, 50.1], lon: [14, null, 14.1], hr: [120, 125, 130] });
    expect(pts).toEqual([
      { idx: 0, lat: 50, lon: 14, hr: 120 },
      { idx: 2, lat: 50.1, lon: 14.1, hr: 130 },
    ]);
  });
});

describe("robustRange", () => {
  it("ignores extreme outliers and pads the range", () => {
    const values = [...Array.from({ length: 98 }, () => 300), 1000, null];
    expect(robustRange(values, 30)).toEqual([270, 330]);
  });
  it("returns undefined for an empty series", () => {
    expect(robustRange([null], 30)).toBeUndefined();
  });
});

describe("GAP series", () => {
  it("is added for runs with altitude and distance", () => {
    const t = Array.from({ length: 20 }, (_, i) => i * 5);
    const s = buildChartSeries(
      { t, speed: t.map(() => 3), dist: t.map((x) => x * 3), alt: t.map((x) => x * 0.3) },
      "running",
    );
    const gap = s.find((x) => x.key === "gap")!;
    // 10 % uphill at 3 m/s is worth a faster flat pace than 333 s/km
    expect(gap.values[10]!).toBeLessThan(1000 / 3);
  });
});
