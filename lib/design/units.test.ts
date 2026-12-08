import { describe, expect, it } from "vitest";
import { splitUnit } from "./units";

describe("splitUnit", () => {
  it("splits number and unit", () => {
    expect(splitUnit("12,4 km")).toEqual({ number: "12,4", unit: "km" });
    expect(splitUnit("142 bpm")).toEqual({ number: "142", unit: "bpm" });
    expect(splitUnit("4:35 /km")).toEqual({ number: "4:35", unit: "/km" });
    expect(splitUnit("1 250 m")).toEqual({ number: "1 250", unit: "m" });
    expect(splitUnit("-12")).toEqual({ number: "-12", unit: "" });
  });

  it("keeps durations whole", () => {
    expect(splitUnit("1:19:26")).toEqual({ number: "1:19:26", unit: "" });
  });

  it("keeps a value that is not a number", () => {
    expect(splitUnit("–")).toEqual({ number: "–", unit: "" });
    expect(splitUnit("Z3")).toEqual({ number: "Z3", unit: "" });
    expect(splitUnit("2 h 15 min")).toEqual({ number: "2 h 15 min", unit: "" });
  });
});
