import { describe, expect, it } from "vitest";
import { categoryLabel } from "./category";

describe("categoryLabel", () => {
  it("names activity types and program kinds in Czech", () => {
    expect(categoryLabel("running")).toBe("Běh");
    expect(categoryLabel("mobility")).toBe("Mobilita");
    expect(categoryLabel("mobility-micro")).toBe("Mobilita");
  });
  it("falls back to the key for anything unknown", () => {
    expect(categoryLabel("paddle")).toBe("paddle");
  });
});
