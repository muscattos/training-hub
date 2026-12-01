import { describe, expect, it } from "vitest";
import { dateParam } from "./date-param";

describe("dateParam", () => {
  it("accepts YYYY-MM-DD", () => {
    expect(dateParam("2026-11-30")).toBe("2026-11-30");
    expect(dateParam(["2026-11-30", "x"])).toBe("2026-11-30");
  });
  it("rejects anything else", () => {
    expect(dateParam(undefined)).toBeUndefined();
    expect(dateParam("2026-13-45")).toBeUndefined();
    expect(dateParam("30.11.2026")).toBeUndefined();
    expect(dateParam("2026-11-30<script>")).toBeUndefined();
  });
});
