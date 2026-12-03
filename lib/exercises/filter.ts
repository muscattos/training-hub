import type { ExerciseRow } from "./types";
import { EQUIPMENT, MUSCLES, PATTERNS } from "./vocab";

export type ExerciseFilter = {
  q: string;
  pattern: string;
  muscle: string;
  equipment: string;
  source: "" | "builtin" | "mine";
};

export const EMPTY_FILTER: ExerciseFilter = { q: "", pattern: "", muscle: "", equipment: "", source: "" };

/** Lower-case and strip Czech diacritics, so "drep" finds "Dřep". */
export function fold(s: string) {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** Everything the search box looks at, including Czech labels of muscles and equipment. */
function haystack(e: ExerciseRow) {
  return fold(
    [
      e.name,
      e.name_en ?? "",
      PATTERNS[e.pattern] ?? "",
      ...e.primary_muscles.map((m) => MUSCLES[m] ?? m),
      ...e.secondary_muscles.map((m) => MUSCLES[m] ?? m),
      ...e.equipment.map((q) => EQUIPMENT[q] ?? q),
    ].join(" "),
  );
}

/**
 * Filters and sorts the library. Every search word must match (AND), muscle matches primary
 * or secondary, and results with the query in the name come first, then alphabetically.
 */
export function filterExercises(list: ExerciseRow[], f: ExerciseFilter, userId: string | null): ExerciseRow[] {
  const words = fold(f.q).split(/\s+/).filter(Boolean);
  const out = list.filter(
    (e) =>
      (!f.pattern || e.pattern === f.pattern) &&
      (!f.muscle || e.primary_muscles.includes(f.muscle as never) || e.secondary_muscles.includes(f.muscle as never)) &&
      (!f.equipment || e.equipment.includes(f.equipment as never)) &&
      (f.source !== "builtin" || e.owner_id === null) &&
      (f.source !== "mine" || (userId !== null && e.owner_id === userId)) &&
      words.every((w) => haystack(e).includes(w)),
  );
  const inName = (e: ExerciseRow) => words.length > 0 && words.every((w) => fold(e.name).includes(w));
  return out.sort((a, b) => Number(inName(b)) - Number(inName(a)) || a.name.localeCompare(b.name, "cs"));
}
