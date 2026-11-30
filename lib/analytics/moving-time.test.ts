import { describe, expect, it } from "vitest";
import { movingTimeSeconds } from "./moving-time";

describe("movingTimeSeconds", () => {
  it("sums intervals while moving", () => {
    expect(movingTimeSeconds([0, 1, 2, 3], [3, 3, 3, 3])).toBe(3);
  });
  it("skips standing still", () => {
    expect(movingTimeSeconds([0, 1, 2, 3, 4], [3, 3, 0, 0, 3])).toBe(2);
  });
  it("skips long gaps (paused watch)", () => {
    expect(movingTimeSeconds([0, 1, 100, 101], [3, 3, 3, 3])).toBe(2);
  });
  it("treats missing speed as not moving", () => {
    expect(movingTimeSeconds([0, 1, 2], [null, null, 3])).toBe(1);
  });
});
