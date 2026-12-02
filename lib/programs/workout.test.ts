import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseProgramWorkbook } from "./parse";
import { formatClock, gateBlocked, groupItems, nudgeRest, planDefaults, stopNote, type WorkoutItem } from "./workout";

const item = (order: number, block: string, superset: string | null = null): WorkoutItem => ({
  item_order: order,
  block,
  superset,
  exercise_id: `ex-${order}`,
  sets: 3,
  reps: "8",
  load: null,
  tempo: null,
  rest_s: 60,
  side: "both",
  evidence: null,
  note: null,
});

describe("groupItems", () => {
  it("groups blocks in order and joins consecutive supersets", () => {
    const blocks = groupItems([item(4, "main", "A"), item(1, "warmup"), item(2, "main"), item(3, "main", "A"), item(5, "main", "B")]);
    expect(blocks.map((b) => b.block)).toEqual(["warmup", "main"]);
    expect(blocks[1].groups.map((g) => [g.superset, g.items.map((i) => i.item_order)])).toEqual([
      [null, [2]],
      ["A", [3, 4]],
      ["B", [5]],
    ]);
  });

  it("works on the real template session", () => {
    const bytes = new Uint8Array(readFileSync(join(__dirname, "../../fixtures/program-template.xlsx")));
    const d = parseProgramWorkbook(bytes).data!;
    const blocks = groupItems(d.items.map(({ order, ...i }) => ({ item_order: order, ...i })));
    expect(blocks.map((b) => b.block)).toEqual(["knee-prep", "main"]);
  });
});

describe("planDefaults", () => {
  it("reads kg, reps and RIR from the plan text", () => {
    expect(planDefaults({ reps: "6-8", load: "RIR 2" })).toEqual({ loadKg: null, reps: 6, rir: 2 });
    expect(planDefaults({ reps: "5", load: "+20 kg" })).toEqual({ loadKg: 20, reps: 5, rir: null });
    expect(planDefaults({ reps: "45s", load: "14 kg vesta" })).toEqual({ loadKg: 14, reps: null, rir: null });
    expect(planDefaults({ reps: "max", load: "BW" })).toEqual({ loadKg: null, reps: null, rir: null });
    expect(planDefaults({ reps: "3x/strana", load: "12,5 kg" })).toEqual({ loadKg: 12.5, reps: null, rir: null });
  });
});

describe("gateBlocked", () => {
  it("treats G0 as reached and higher gates as needing a record", () => {
    expect(gateBlocked("G0", [])).toBe(false);
    expect(gateBlocked(null, [])).toBe(false);
    expect(gateBlocked("G1", [])).toBe(true);
    expect(gateBlocked("G1", ["G1"])).toBe(false);
    expect(gateBlocked("G3", ["G1", "G2"])).toBe(true);
  });
});

describe("helpers", () => {
  it("formats the stop note, rest and clock", () => {
    expect(stopNote(["swelling", "locking"], " po dřepu ")).toBe(
      "Zastaveno – varovné signály kolene: otok kolene, blokáda (koleno se zasekne). po dřepu",
    );
    expect(nudgeRest(10, -15)).toBe(0);
    expect(formatClock(150)).toBe("2:30");
    expect(formatClock(5)).toBe("0:05");
  });
});
