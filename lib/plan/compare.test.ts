import { describe, expect, it } from "vitest";
import { secondsInTarget } from "./compare";

describe("secondsInTarget", () => {
  const zones = [30, 100, 600, 200, 50, 0]; // below Z1, Z1..Z5
  it("sums one zone or a range", () => {
    expect(secondsInTarget("Z2", zones)).toEqual({ seconds: 600, total: 980 });
    expect(secondsInTarget("Z1-2", zones)).toEqual({ seconds: 700, total: 980 });
    expect(secondsInTarget("z3–4", zones)).toEqual({ seconds: 250, total: 980 });
  });
  it("ignores unknown targets", () => {
    expect(secondsInTarget("tempo", zones)).toBeNull();
    expect(secondsInTarget("Z2", null)).toBeNull();
  });
});
