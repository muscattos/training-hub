import { describe, expect, it } from "vitest";
import { applyPrivacyZone, distanceM } from "./privacy";

// ~111 m per 0.001° latitude
const line = (n: number, startLat = 49.5) => Array.from({ length: n }, (_, i) => startLat + i * 0.001);

describe("distanceM", () => {
  it("matches a known distance", () => {
    expect(distanceM(49.5, 18, 49.501, 18)).toBeCloseTo(111.2, 0);
    expect(distanceM(49.5, 18, 49.5, 18)).toBe(0);
  });
});

describe("applyPrivacyZone", () => {
  it("hides points near the start and the end, keeps the middle", () => {
    const lat = line(21); // 0 … ~2.2 km north
    const lon = lat.map(() => 18);
    const r = applyPrivacyZone(lat, lon, 300);
    // within 300 m of start: indexes 0..2 (0, 111, 222 m); index 3 is 333 m
    expect(r.lat.slice(0, 4)).toEqual([null, null, null, lat[3]]);
    expect(r.lat.slice(-4)).toEqual([lat[17], null, null, null]);
    expect(r.lat[10]).toBe(lat[10]);
    expect(r.lon[10]).toBe(18);
  });

  it("hides a loop that starts and ends at home, also when it passes home midway", () => {
    const lat = [...line(10), ...line(10).reverse()];
    const lon = lat.map(() => 18);
    const r = applyPrivacyZone(lat, lon, 300);
    expect(r.lat.filter((x) => x != null)).toHaveLength(lat.filter((x) => x - 49.5 > 0.0027).length);
    expect(r.lat[0]).toBeNull();
    expect(r.lat[19]).toBeNull();
  });

  it("keeps the length and existing gaps so chart indexes line up", () => {
    const lat = [null, ...line(10), null];
    const lon = [null, ...line(10).map(() => 18), null];
    const r = applyPrivacyZone(lat, lon, 300);
    expect(r.lat).toHaveLength(12);
    expect(r.lat[0]).toBeNull();
    expect(r.lat[11]).toBeNull();
    expect(r.lat[1]).toBeNull(); // first valid point is the anchor
  });

  it("radius 0 keeps everything, no GPS returns all null", () => {
    const lat = line(5);
    const lon = lat.map(() => 18);
    expect(applyPrivacyZone(lat, lon, 0).lat).toEqual(lat);
    expect(applyPrivacyZone([null, null], [null, null], 300).lat).toEqual([null, null]);
  });
});
