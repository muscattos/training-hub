import { describe, expect, it } from "vitest";
import { formToRaw, lines, validateExercise } from "./validate";

const base = { name: "Dřep", pattern: "squat", primary_muscles: ["quads"] };

describe("validateExercise", () => {
  it("accepts a minimal exercise and fills defaults", () => {
    const r = validateExercise(base);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value).toMatchObject({ name: "Dřep", level: "beginner", visibility: "private", unilateral: false, steps: [], video_url: null });
    }
  });

  it("reports missing name, pattern and primary muscle in Czech", () => {
    const r = validateExercise({ name: "  ", pattern: "dance", primary_muscles: [] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["name", "pattern", "primary_muscles"]);
  });

  it("drops unknown keys and duplicates, and removes primary muscles from secondary", () => {
    const r = validateExercise({ ...base, primary_muscles: ["quads", "quads", "wings"], secondary_muscles: ["quads", "glutes"], equipment: ["barbell", "rocket"] });
    expect(r.ok && r.value.primary_muscles).toEqual(["quads"]);
    expect(r.ok && r.value.secondary_muscles).toEqual(["glutes"]);
    expect(r.ok && r.value.equipment).toEqual(["barbell"]);
  });

  it("only allows https video links", () => {
    expect(validateExercise({ ...base, video_url: "http://x.cz" }).ok).toBe(false);
    expect(validateExercise({ ...base, video_url: "javascript:alert(1)" }).ok).toBe(false);
    expect(validateExercise({ ...base, video_url: "https://youtu.be/abc" }).ok).toBe(true);
  });

  it("limits list length", () => {
    const r = validateExercise({ ...base, steps: Array.from({ length: 16 }, (_, i) => `krok ${i}`).join("\n") });
    expect(r.ok).toBe(false);
  });
});

describe("lines", () => {
  it("splits a textarea into items and strips bullets and numbering", () => {
    expect(lines("1. Nadechni se\n\n- Klesni\n• Vstaň\n2) Vydechni  ")).toEqual(["Nadechni se", "Klesni", "Vstaň", "Vydechni"]);
  });
});

describe("formToRaw", () => {
  it("turns repeated checkbox fields into arrays", () => {
    const f = new FormData();
    f.append("name", "Výpad");
    f.append("primary_muscles", "quads");
    f.append("primary_muscles", "glutes");
    f.append("unilateral", "on");
    const raw = formToRaw(f);
    expect(raw.primary_muscles).toEqual(["quads", "glutes"]);
    expect(raw.equipment).toEqual([]);
    expect(validateExercise({ ...raw, pattern: "lunge" }).ok && raw.unilateral).toBe("on");
  });
});
