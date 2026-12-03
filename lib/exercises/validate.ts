import type { ExerciseInput } from "./types";
import { EQUIPMENT, LEVELS, MUSCLES, PATTERNS, VISIBILITY } from "./vocab";

/** Starting values of the "new exercise" form. Lives here, not in the client component, so server pages can import it. */
export const EMPTY_EXERCISE: ExerciseInput = {
  name: "", name_en: null, pattern: "squat", primary_muscles: [], secondary_muscles: [], equipment: [], level: "beginner",
  unilateral: false, description: null, setup: null, steps: [], cues: [], common_errors: [], video_url: null, visibility: "private",
};

/** Limits shared with the database checks in supabase/migrations/20261203000000_exercises.sql. */
export const LIMITS = { name: 120, text: 2000, listItem: 300, listItems: 15 } as const;

export type ValidationResult = { ok: true; value: ExerciseInput } | { ok: false; errors: Record<string, string> };

const clean = (s: unknown) => (typeof s === "string" ? s.trim() : "");
const nullable = (s: unknown) => clean(s) || null;
/** Textarea → list: one item per line, empty lines dropped. */
export const lines = (s: unknown) =>
  clean(s)
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);

function pickKeys<T extends Record<string, string>>(values: unknown, map: T): (keyof T & string)[] {
  const arr = Array.isArray(values) ? values : [];
  return [...new Set(arr.filter((v): v is keyof T & string => typeof v === "string" && v in map))];
}

/**
 * Turns raw editor values into a clean ExerciseInput, or a map of Czech error messages per field.
 * Pure function so it is unit-tested and reused by the server action.
 */
export function validateExercise(raw: Record<string, unknown>): ValidationResult {
  const errors: Record<string, string> = {};
  const name = clean(raw.name);
  if (!name) errors.name = "Vyplň název.";
  else if (name.length > LIMITS.name) errors.name = `Název může mít nejvýš ${LIMITS.name} znaků.`;

  const pattern = clean(raw.pattern);
  if (!(pattern in PATTERNS)) errors.pattern = "Vyber pohybový vzor.";

  const primary = pickKeys(raw.primary_muscles, MUSCLES);
  if (primary.length === 0) errors.primary_muscles = "Vyber aspoň jeden hlavní sval.";
  const secondary = pickKeys(raw.secondary_muscles, MUSCLES).filter((m) => !primary.includes(m));

  const level = clean(raw.level) || "beginner";
  if (!(level in LEVELS)) errors.level = "Neznámá úroveň.";
  const visibility = clean(raw.visibility) || "private";
  if (!(visibility in VISIBILITY)) errors.visibility = "Neznámá viditelnost.";

  const video = nullable(raw.video_url);
  if (video && !/^https:\/\/\S+$/.test(video)) errors.video_url = "Odkaz musí začínat https://";

  const text = { description: nullable(raw.description), setup: nullable(raw.setup) };
  for (const [k, v] of Object.entries(text)) if (v && v.length > LIMITS.text) errors[k] = `Nejvýš ${LIMITS.text} znaků.`;

  const lists = { steps: lines(raw.steps), cues: lines(raw.cues), common_errors: lines(raw.common_errors) };
  for (const [k, v] of Object.entries(lists)) {
    if (v.length > LIMITS.listItems) errors[k] = `Nejvýš ${LIMITS.listItems} řádků.`;
    else if (v.some((l) => l.length > LIMITS.listItem)) errors[k] = `Řádek může mít nejvýš ${LIMITS.listItem} znaků.`;
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      name,
      name_en: nullable(raw.name_en),
      pattern: pattern as ExerciseInput["pattern"],
      primary_muscles: primary,
      secondary_muscles: secondary,
      equipment: pickKeys(raw.equipment, EQUIPMENT),
      level: level as ExerciseInput["level"],
      unilateral: raw.unilateral === true || raw.unilateral === "on" || raw.unilateral === "true",
      ...text,
      ...lists,
      video_url: video,
      visibility: visibility as ExerciseInput["visibility"],
    },
  };
}

/** FormData → plain object for validateExercise (multi-value fields become arrays). */
export function formToRaw(form: FormData): Record<string, unknown> {
  const multi = ["primary_muscles", "secondary_muscles", "equipment"];
  const raw: Record<string, unknown> = {};
  for (const key of new Set(form.keys())) raw[key] = multi.includes(key) ? form.getAll(key) : form.get(key);
  for (const key of multi) raw[key] ??= [];
  return raw;
}
