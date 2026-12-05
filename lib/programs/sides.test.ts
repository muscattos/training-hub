import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseProgramWorkbook } from "./parse";
import { asymmetry, asymmetryLimit, isBilateral, overLimit, pairBySide } from "./sides";

const KTW = "Klek ve výpadu, max. vzdálenost palce od zdi s patou na zemi, L/P. M0 v t. 2, pak t. 6/10/14/18. Úroveň 1: udržet/zlepšit proti M0, asymetrie ≤1 cm (Praxe).";
const ASLR = "Vleže na zádech, goniometr/aplikace, L/P. M0 v t. 2, pak t. 6/10/14/18. Úroveň 1 (do výběru): zlepšení proti M0 a asymetrie L/P ≤10 % (Praxe).";

describe("isBilateral", () => {
  it("finds L/P in the protocol", () => {
    expect(isBilateral(KTW)).toBe(true);
    expect(isBilateral("Po mikrobloku, L/P vpředu.")).toBe(true);
  });
  it("ignores tests without sides", () => {
    expect(isBilateral("Hrudník na podložku, plné propnutí.")).toBe(false);
    expect(isBilateral("Stejné podmínky. M0 v t. 2.")).toBe(false);
    expect(isBilateral(null)).toBe(false);
    expect(isBilateral("HL/PX")).toBe(false);
  });
});

describe("asymmetryLimit", () => {
  it("reads a percent limit", () => expect(asymmetryLimit(ASLR)).toEqual({ value: 10, kind: "percent", unit: "%" }));
  it("reads an absolute limit with its unit", () => expect(asymmetryLimit(KTW)).toEqual({ value: 1, kind: "absolute", unit: "cm" }));
  it("is null without a limit", () => {
    expect(asymmetryLimit("Úhel stehna vůči horizontále, L/P.")).toBeNull();
    expect(asymmetryLimit(null)).toBeNull();
  });
});

describe("asymmetry", () => {
  it("is relative to the larger side", () => {
    expect(asymmetry(90, 81)).toEqual({ absolute: 9, percent: 10 });
    expect(asymmetry(81, 90).percent).toBe(10);
  });
  it("handles zero", () => expect(asymmetry(0, 0)).toEqual({ absolute: 0, percent: 0 }));
});

describe("pairBySide", () => {
  it("joins the sides per date, sorted, latest entry wins", () => {
    const pairs = pairBySide([
      { date: "2026-12-11", value: 10, side: "L" },
      { date: "2026-12-11", value: 12, side: "R" },
      { date: "2026-01-08", value: 11, side: "L" },
      { date: "2026-12-11", value: 13, side: "R" },
      { date: "2026-12-11", value: 99, side: null },
    ]);
    expect(pairs).toEqual([
      { date: "2026-01-08", L: 11, R: null },
      { date: "2026-12-11", L: 10, R: 13 },
    ]);
  });
});

describe("overLimit", () => {
  it("compares with the program's limit", () => {
    expect(overLimit({ L: 10, R: 11.5 }, asymmetryLimit(KTW))).toBe(true);
    expect(overLimit({ L: 10, R: 10.5 }, asymmetryLimit(KTW))).toBe(false);
    expect(overLimit({ L: 90, R: 85 }, asymmetryLimit(ASLR))).toBe(false);
    expect(overLimit({ L: 90, R: 75 }, asymmetryLimit(ASLR))).toBe(true);
  });
  it("is null without both sides or a limit", () => {
    expect(overLimit({ L: 10, R: null }, asymmetryLimit(KTW))).toBeNull();
    expect(overLimit({ L: 10, R: 20 }, null)).toBeNull();
  });
});

const REAL = join(__dirname, "../../fixtures/program-102-v2.1.xlsx");
describe.runIf(existsSync(REAL))("mobility tests of the real program", () => {
  // describe.runIf still runs this body when the file is missing, so read it only if it exists.
  const tests = existsSync(REAL) ? parseProgramWorkbook(new Uint8Array(readFileSync(REAL))).data!.tests : [];
  const bilateral = tests.filter((t) => isBilateral(t.protocol)).map((t) => t.test_id);

  it("marks the side-by-side mobility tests and nothing else", () => {
    expect(bilateral.sort()).toEqual(["m-aslr", "m-hip-er", "m-hip-ir", "m-ktw", "m-shoulder-flex", "m-split-front", "m-thomas"]);
  });

  it("reads a limit for every test that sets one", () => {
    const limits = Object.fromEntries(tests.filter((t) => asymmetryLimit(t.protocol)).map((t) => [t.test_id, asymmetryLimit(t.protocol)!.kind]));
    expect(limits).toEqual({
      "m-ktw": "absolute",
      "m-aslr": "percent",
      "m-hip-ir": "percent",
      "m-hip-er": "percent",
      "m-shoulder-flex": "percent",
    });
  });
});
