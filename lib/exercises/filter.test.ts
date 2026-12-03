import { describe, expect, it } from "vitest";
import { EMPTY_FILTER, filterExercises, fold } from "./filter";
import type { ExerciseRow } from "./types";

const ex = (over: Partial<ExerciseRow>): ExerciseRow => ({
  id: over.name ?? "x", owner_id: null, slug: null, forked_from: null, created_at: "", updated_at: "",
  name: "Cvik", name_en: null, pattern: "squat", primary_muscles: ["quads"], secondary_muscles: [], equipment: ["bodyweight"],
  level: "beginner", unilateral: false, description: null, setup: null, steps: [], cues: [], common_errors: [], video_url: null,
  visibility: "public", ...over,
});

const list = [
  ex({ name: "Dřep s činkou", equipment: ["barbell"] }),
  ex({ name: "Goblet dřep", equipment: ["kettlebell"], secondary_muscles: ["glutes"] }),
  ex({ name: "Hip thrust", pattern: "hinge", primary_muscles: ["glutes"], owner_id: "me" }),
  ex({ name: "Shyb", name_en: "Pull-up", pattern: "pull_v", primary_muscles: ["lats"], equipment: ["pullup_bar"] }),
];

describe("filterExercises", () => {
  it("ignores diacritics and case", () => {
    expect(fold("DŘEP")).toBe("drep");
    expect(filterExercises(list, { ...EMPTY_FILTER, q: "drep" }, null).map((e) => e.name)).toEqual(["Dřep s činkou", "Goblet dřep"]);
  });

  it("searches English names and Czech labels of muscles and equipment", () => {
    expect(filterExercises(list, { ...EMPTY_FILTER, q: "pull" }, null).map((e) => e.name)).toEqual(["Shyb"]);
    expect(filterExercises(list, { ...EMPTY_FILTER, q: "hrazda" }, null).map((e) => e.name)).toEqual(["Shyb"]);
    expect(filterExercises(list, { ...EMPTY_FILTER, q: "drep kettlebell" }, null).map((e) => e.name)).toEqual(["Goblet dřep"]);
  });

  it("matches a muscle as primary or secondary", () => {
    expect(filterExercises(list, { ...EMPTY_FILTER, muscle: "glutes" }, null).map((e) => e.name)).toEqual(["Goblet dřep", "Hip thrust"]);
  });

  it("filters by pattern, equipment and source", () => {
    expect(filterExercises(list, { ...EMPTY_FILTER, pattern: "hinge" }, null)).toHaveLength(1);
    expect(filterExercises(list, { ...EMPTY_FILTER, equipment: "barbell" }, null)).toHaveLength(1);
    expect(filterExercises(list, { ...EMPTY_FILTER, source: "mine" }, "me").map((e) => e.name)).toEqual(["Hip thrust"]);
    expect(filterExercises(list, { ...EMPTY_FILTER, source: "builtin" }, "me")).toHaveLength(3);
  });

  it("puts name matches first", () => {
    const l = [ex({ name: "Výpad", description: null, secondary_muscles: ["glutes"] }), ex({ name: "Hýžďový most", primary_muscles: ["glutes"] })];
    expect(filterExercises(l, { ...EMPTY_FILTER, q: "hyzd" }, null).map((e) => e.name)).toEqual(["Hýžďový most", "Výpad"]);
  });
});
