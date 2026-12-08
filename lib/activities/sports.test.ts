import { describe, expect, it } from "vitest";
import { sportLabel } from "./sports";

describe("sportLabel", () => {
  it("prefers the sub-sport label", () => {
    expect(sportLabel("training", "strengthTraining")).toBe("Posilovna");
  });

  it("labels cross-country skiing in Czech", () => {
    expect(sportLabel("crossCountrySkiing")).toBe("Běžky");
    expect(sportLabel("crossCountrySkiing", "skateSkiing")).toBe("Běžky bruslení");
  });

  it("falls back to the sport when the sub-sport is unknown", () => {
    expect(sportLabel("running", "generic")).toBe("Běh");
  });

  it("splits an unknown camelCase value into words instead of showing the raw key", () => {
    expect(sportLabel("standUpPaddleboarding")).toBe("Stand up paddleboarding");
  });
});
