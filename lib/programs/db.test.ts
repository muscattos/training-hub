import { describe, expect, it } from "vitest";
import { sportForKind } from "./summary";

describe("sportForKind", () => {
  it("maps ruck sessions to rucking and the rest to strength", () => {
    expect(sportForKind("ruck")).toBe("rucking");
    for (const k of ["strength", "gpp", "mobility", "mobility-micro", "test"]) expect(sportForKind(k)).toBe("strength");
  });
});
