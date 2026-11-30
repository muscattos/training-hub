import { describe, expect, it } from "vitest";
import { secondsInTarget } from "./compare";

describe("secondsInTarget", () => {
  const zones = [100, 600, 200, 50, 0];
  it("sums one zone or a range", () => {
    expect(secondsInTarget("Z2", zones)).toEqual({ seconds: 600, total: 950 });
    expect(secondsInTarget("Z1-2", zones)).toEqual({ seconds: 700, total: 950 });
    expect(secondsInTarget("z3–4", zones)).toEqual({ seconds: 250, total: 950 });
  });
  it("ignores unknown targets", () => {
    expect(secondsInTarget("tempo", zones)).toBeNull();
    expect(secondsInTarget("Z2", null)).toBeNull();
  });
});
