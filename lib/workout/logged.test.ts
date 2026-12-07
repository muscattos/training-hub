import { describe, expect, it } from "vitest";
import { formatSets, groupLoggedSets, tonnage, type LoggedSet } from "./logged";

const set = (item_order: number, set_no: number, reps: number | null, load_kg: number | null, load_text: string | null = null): LoggedSet => ({
  item_order, set_no, exercise_id_actual: `EX${item_order}`, reps, load_kg, load_text,
});

describe("groupLoggedSets", () => {
  it("groups sets per line in plan order and names them", () => {
    const lines = groupLoggedSets([set(1, 2, 8, 60), set(0, 1, 5, 100), set(1, 1, 8, 60)], (o, id) => `${o}:${id}`);
    expect(lines.map((l) => [l.name, l.sets.length])).toEqual([
      ["0:EX0", 1],
      ["1:EX1", 2],
    ]);
  });
});

describe("formatSets", () => {
  it("merges equal consecutive sets", () => {
    expect(formatSets([set(0, 1, 8, 60), set(0, 2, 8, 60), set(0, 3, 6, 62.5)])).toBe("2× 8 @ 60 kg, 6 @ 62,5 kg");
  });
  it("uses the text load or reps only", () => {
    expect(formatSets([set(0, 1, 10, null, "BW"), set(0, 2, 30, null)])).toBe("10 @ BW, 30");
  });
});

describe("tonnage", () => {
  it("sums kg × reps of sets with both numbers", () => {
    expect(tonnage([set(0, 1, 8, 60), set(0, 2, null, 60), set(0, 3, 10, null), set(0, 4, 5, -10)])).toBe(480);
  });
});
