import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseProgramWorkbook } from "@/lib/programs/parse";
import { holdSteps, parseHold, perSide, stepLabel, stepsTotal } from "./hold";

describe("parseHold", () => {
  it("reads seconds and minutes", () => {
    expect(parseHold("60s")).toBe(60);
    expect(parseHold("90 s")).toBe(90);
    expect(parseHold("2 min/strana")).toBe(120);
    expect(parseHold("1,5 min")).toBe(90);
    expect(parseHold("30 sec")).toBe(30);
  });
  it("ignores repetitions and distances", () => {
    expect(parseHold("8")).toBeNull();
    expect(parseHold("6/strana")).toBeNull();
    expect(parseHold("10 m")).toBeNull();
    expect(parseHold("3/strana")).toBeNull();
    expect(parseHold("max")).toBeNull();
    expect(parseHold(null)).toBeNull();
  });
});

describe("perSide", () => {
  it("uses the side column or the reps text", () => {
    expect(perSide("each", "60s")).toBe(true);
    expect(perSide("both", "2 min/strana")).toBe(true);
    expect(perSide("both", "60s")).toBe(false);
    expect(perSide(null, "30 s")).toBe(false);
  });
});

describe("holdSteps", () => {
  it("is one hold without sides", () => {
    expect(holdSteps(60, false)).toEqual([{ kind: "hold", seconds: 60, side: null }]);
  });
  it("goes left, switch, right", () => {
    const steps = holdSteps(60, true);
    expect(steps.map((s) => [s.kind, s.side])).toEqual([
      ["hold", "L"],
      ["switch", "R"],
      ["hold", "R"],
    ]);
    expect(stepsTotal(steps)).toBe(125);
    expect(steps.map(stepLabel)).toEqual(["Levá strana", "Přepni na pravou stranu", "Pravá strana"]);
  });
});

const REAL = join(__dirname, "../../fixtures/program-102-v2.1.xlsx");
describe.runIf(existsSync(REAL))("holds in the real program", () => {
  // describe.runIf still runs this body when the file is missing, so read it only if it exists.
  const items = existsSync(REAL) ? parseProgramWorkbook(new Uint8Array(readFileSync(REAL))).data!.items : [];
  const holds = items.filter((i) => parseHold(i.reps) !== null);

  it("finds the timed lines of the mobility blocks", () => {
    expect(holds.length).toBeGreaterThan(300);
    const micro = items.filter((i) => i.session_id === "w03-mm-1");
    expect(micro.map((i) => parseHold(i.reps))).toEqual([null, null, 90, 60]);
    expect(perSide(micro[3].side, micro[3].reps)).toBe(true); // couch stretch 60 s per side
  });

  it("never reads a repetition line as a hold", () => {
    for (const i of holds) expect(i.reps).toMatch(/s\b|min/i);
  });
});
