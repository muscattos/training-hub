import { describe, expect, it } from "vitest";
import { labelItems, moveItem, newItem, sessionStats, type SessionItem } from "./model";
import { validateSession } from "./validate";

const item = (name: string, over: Partial<SessionItem> = {}): SessionItem => ({ ...newItem({ id: "00000000-0000-0000-0000-000000000001", name }), ...over });

describe("labelItems", () => {
  it("gives letters to blocks and numbers inside supersets", () => {
    const l = labelItems([item("Dřep"), item("Shyb"), item("Klik", { superset: true }), item("Plank")]);
    expect(l.map((x) => `${x.label} ${x.name}`)).toEqual(["A Dřep", "B1 Shyb", "B2 Klik", "C Plank"]);
  });

  it("ignores a superset flag on the first line", () => {
    expect(labelItems([item("Dřep", { superset: true }), item("Výpad")]).map((x) => x.label)).toEqual(["A", "B"]);
  });
});

describe("sessionStats", () => {
  it("counts sets and estimates minutes; superset members add no rest of their own", () => {
    const s = sessionStats([item("A", { sets: 3, rest_s: 120 }), item("B", { sets: 3, rest_s: 120, superset: true })]);
    expect(s).toEqual({ exercises: 2, sets: 6, estMin: Math.round((3 * 160 + 3 * 40) / 60) });
  });
});

describe("moveItem", () => {
  it("swaps neighbours and ignores moves past the ends", () => {
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    expect(moveItem([1, 2, 3], 2, 1)).toEqual([1, 2, 3]);
  });
});

describe("validateSession", () => {
  it("accepts a session and cleans values", () => {
    const r = validateSession({
      title: "  Síla A ",
      duration_min: "60",
      items: [
        { exercise_id: "00000000-0000-0000-0000-000000000001", name: "Dřep", sets: "4", reps: "5", load: " 80 kg ", rest_s: "180", superset: true },
        { exercise_id: "not-a-uuid", name: "Shyb", sets: 3, reps: "max", rest_s: "", superset: true },
      ],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.title).toBe("Síla A");
    expect(r.value.duration_min).toBe(60);
    expect(r.value.items[0]).toMatchObject({ sets: 4, load: "80 kg", rest_s: 180, superset: false });
    expect(r.value.items[1]).toMatchObject({ exercise_id: null, rest_s: null, superset: true });
  });

  it("reports errors per line", () => {
    const r = validateSession({ title: "", items: [{ name: "Dřep", sets: 0, reps: "" }] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["items.0.reps", "items.0.sets", "title"]);
  });

  it("limits the number of lines and the rest", () => {
    expect(validateSession({ title: "x", items: Array.from({ length: 61 }, () => ({ name: "a", sets: 1, reps: "1" })) }).ok).toBe(false);
    expect(validateSession({ title: "x", items: [{ name: "a", sets: 1, reps: "1", rest_s: 5000 }] }).ok).toBe(false);
    expect(validateSession({ title: "x", duration_min: "hodina", items: [{ name: "a", sets: "tři", reps: "1" }] }).ok).toBe(false);
  });
});
