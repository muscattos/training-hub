import { describe, expect, it } from "vitest";
import { equipmentOptions, equipmentTokens, filterExercises, fold } from "./library";

const ex = (id: string, name: string, category: string, equipment: string | null, evidence: string[] = []) => ({
  exercise_id: id,
  name_cs: name,
  name_en: null,
  category,
  equipment,
  what: null,
  purpose: null,
  evidence,
});

const list = [
  ex("front-squat", "Přední dřep", "squat", "olympijská osa, stojan", ["Silné"]),
  ex("goblet-squat", "Goblet dřep", "squat", "jednoručka nebo kettlebell", ["Praxe"]),
  ex("pull-up", "Shyb", "pull", "hrazda", ["Silné", "Praxe"]),
];

describe("library filter", () => {
  it("folds diacritics", () => expect(fold("Přední DŘEP")).toBe("predni drep"));
  it("splits equipment", () => {
    expect(equipmentTokens("jednoručka nebo kettlebell")).toEqual(["jednoručka", "kettlebell"]);
    expect(equipmentTokens("—")).toEqual([]);
  });
  it("lists equipment by frequency", () => {
    expect(equipmentOptions([...list, ex("x", "X", "pull", "hrazda, guma")]).slice(0, 1)).toEqual([{ value: "hrazda", count: 2 }]);
  });
  it("filters by text, category, equipment and evidence", () => {
    const f = { q: "", category: "", equipment: "", evidence: "" };
    expect(filterExercises(list, { ...f, q: "drep" }).map((e) => e.exercise_id)).toEqual(["front-squat", "goblet-squat"]);
    expect(filterExercises(list, { ...f, category: "pull" }).map((e) => e.exercise_id)).toEqual(["pull-up"]);
    expect(filterExercises(list, { ...f, equipment: "kettlebell" }).map((e) => e.exercise_id)).toEqual(["goblet-squat"]);
    expect(filterExercises(list, { ...f, evidence: "Silné", q: "shyb" }).map((e) => e.exercise_id)).toEqual(["pull-up"]);
  });
});
