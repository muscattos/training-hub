import { describe, expect, it } from "vitest";
import { describeStep, parseStructure, structureTotals } from "./structure";

describe("parseStructure", () => {
  it("parses the template example", () => {
    const r = parseStructure("WU 15' Z1-2; 6×(800m Z4 / 2' Z1); CD 10'");
    expect(r?.steps).toEqual([
      { type: "warmup", duration_s: 900, zone: "Z1-2" },
      {
        type: "repeat",
        count: 6,
        steps: [
          { type: "interval", distance_m: 800, zone: "Z4" },
          { type: "recovery", duration_s: 120, zone: "Z1" },
        ],
      },
      { type: "cooldown", duration_s: 600 },
    ]);
  });
  it("accepts x, km, min, seconds and notes", () => {
    const r = parseStructure("2 km Z2; 4x(30\" Z5 rovinka / 90 s); 5 min chůze");
    expect(r?.steps).toEqual([
      { type: "steady", distance_m: 2000, zone: "Z2" },
      {
        type: "repeat",
        count: 4,
        steps: [
          { type: "interval", duration_s: 30, zone: "Z5", note: "rovinka" },
          { type: "recovery", duration_s: 90 },
        ],
      },
      { type: "steady", duration_s: 300, note: "chůze" },
    ]);
  });
  it("keeps unparseable text without steps", () => {
    expect(parseStructure("lehce podle pocitu")).toEqual({ text: "lehce podle pocitu", steps: null });
    expect(parseStructure("")).toBeNull();
  });
});

describe("describeStep / structureTotals", () => {
  it("describes steps in Czech", () => {
    expect(describeStep({ type: "interval", distance_m: 800, zone: "Z4" })).toBe("Interval 800 m · Z4");
    expect(describeStep({ type: "warmup", duration_s: 900 })).toBe("Rozcvičení 15 min");
  });
  it("sums repeats", () => {
    const r = parseStructure("WU 15'; 6×(800m / 2'); CD 10'");
    expect(structureTotals(r!.steps!)).toEqual({ duration_s: 900 + 720 + 600, distance_m: 4800 });
  });
});
