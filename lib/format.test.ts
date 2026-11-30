import { describe, expect, it } from "vitest";
import { formatDistance, formatDuration, formatPace } from "./format";

describe("formatDuration", () => {
  it("formats under an hour as m:ss", () => {
    expect(formatDuration(65)).toBe("1:05");
  });
  it("formats over an hour as h:mm:ss", () => {
    expect(formatDuration(3725)).toBe("1:02:05");
  });
  it("returns a dash for invalid input", () => {
    expect(formatDuration(-1)).toBe("–");
    expect(formatDuration(Number.NaN)).toBe("–");
  });
});

describe("formatPace", () => {
  it("converts m/s to min/km", () => {
    // 1000 m / 300 s = 3.333 m/s -> 5:00 /km
    expect(formatPace(1000 / 300)).toBe("5:00 /km");
    expect(formatPace(1000 / 272)).toBe("4:32 /km");
  });
  it("returns a dash when standing still", () => {
    expect(formatPace(0)).toBe("–");
  });
});

describe("formatDistance", () => {
  it("uses Czech decimal comma", () => {
    expect(formatDistance(10520).replace(/\s/g, " ")).toBe("10,52 km");
  });
});
