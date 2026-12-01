import { describe, expect, it } from "vitest";
import { HEALTH_ENDPOINTS, probeHealth, shapeTree } from "./health";

describe("shapeTree", () => {
  it("lists field names and types, never values", () => {
    const lines = shapeTree({ a: 1, b: "secret", c: null, d: [{ x: true }, { x: false }], e: [] });
    expect(lines).toEqual(["{", "  a: number", "  b: string", "  c: null", "  d: array[2]", "    [0]: {", "      x: boolean", "  e: array[0]"]);
    expect(lines.join("\n")).not.toContain("secret");
  });

  it("stops at max depth", () => {
    expect(shapeTree({ a: { b: { c: 1 } } }, 0, 1)).toEqual(["{", "  a: {…1 polí}"]);
  });
});

describe("health endpoints", () => {
  it("paths as in Garmin's official client", () => {
    const paths = Object.fromEntries(HEALTH_ENDPOINTS.map((e) => [e.key, e.path("2026-12-01")]));
    expect(paths.sleep).toBe("/sleep-service/sleep/dailySleep?date=2026-12-01");
    expect(paths.hrv).toBe("/hrv-service/hrv/2026-12-01");
    expect(paths.daily_summaries).toBe("/usersummary-service/v2/dailysummaries?startDate=2026-12-01&endDate=2026-12-01");
    expect(paths.weight).toBe("/weight-service/weight/range/2026-11-25/2026-12-01?includeAll=true");
  });

  it("probe reports status and shape per endpoint, errors do not stop the rest", async () => {
    const f = (async (url: string) => {
      if (url.includes("hrv-service/hrv/2026")) return new Response(null, { status: 204 });
      if (url.includes("stress")) return new Response("nope", { status: 403 });
      return new Response(JSON.stringify({ restingHeartRate: 48 }), { status: 200 });
    }) as typeof fetch;
    const r = await probeHealth("t", "2026-12-01", f);
    const by = Object.fromEntries(r.map((x) => [x.key, x]));
    expect(by.sleep.shape).toEqual(["{", "  restingHeartRate: number"]);
    expect(by.hrv.shape).toEqual(["null"]);
    expect(by.stress.status).toBe(403);
  });
});
