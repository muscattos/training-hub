import { describe, expect, it } from "vitest";
import { downsampleStreams } from "./downsample";

describe("downsampleStreams", () => {
  it("returns the input when already small", () => {
    const s = { t: [0, 1, 2], hr: [100, 110, 120] };
    expect(downsampleStreams(s, 10)).toBe(s);
  });

  it("averages values and keeps the first timestamp of each bucket", () => {
    const s = { t: [0, 1, 2, 3, 4, 5], hr: [100, 110, 120, 130, null, 150] };
    const d = downsampleStreams(s, 3);
    expect(d.t).toEqual([0, 2, 4]);
    expect(d.hr).toEqual([105, 125, 150]);
  });

  it("samples coordinates instead of averaging them", () => {
    const s = { t: [0, 1, 2, 3], lat: [50, 50.1, 50.2, null] };
    const d = downsampleStreams(s, 2);
    expect(d.lat).toEqual([50.1, 50.2]);
  });

  it("never exceeds maxPoints", () => {
    const n = 6315;
    const s = { t: Array.from({ length: n }, (_, i) => i), hr: Array.from({ length: n }, () => 120) };
    expect(downsampleStreams(s, 2000).t.length).toBeLessThanOrEqual(2000);
  });
});
