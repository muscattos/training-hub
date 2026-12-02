/** Filtering for the exercise library (pure, unit tested). */

export type FilterableExercise = {
  exercise_id: string;
  name_cs: string;
  name_en: string | null;
  category: string;
  equipment: string | null;
  what: string | null;
  purpose: string | null;
  evidence: string[];
};

export type LibraryFilter = { q: string; category: string; equipment: string; evidence: string };

/** Lowercase without diacritics, so "drep" finds "Dřep". */
export function fold(s: string): string {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** Equipment tokens ("olympijská osa, stojan" → ["olympijská osa", "stojan"]). */
export function equipmentTokens(equipment: string | null): string[] {
  return (equipment ?? "")
    .split(/[,;/+]| nebo /)
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t && t !== "—" && t !== "-");
}

/** Distinct equipment tokens with counts, most common first. */
export function equipmentOptions(list: FilterableExercise[]): { value: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const e of list) for (const t of new Set(equipmentTokens(e.equipment))) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, "cs"));
}

export function filterExercises<T extends FilterableExercise>(list: T[], f: LibraryFilter): T[] {
  const words = fold(f.q).split(/\s+/).filter(Boolean);
  return list.filter((e) => {
    if (f.category && e.category !== f.category) return false;
    if (f.equipment && !equipmentTokens(e.equipment).includes(f.equipment)) return false;
    if (f.evidence && !e.evidence.includes(f.evidence)) return false;
    if (!words.length) return true;
    const hay = fold([e.name_cs, e.name_en, e.exercise_id, e.equipment, e.what, e.purpose].filter(Boolean).join(" "));
    return words.every((w) => hay.includes(w));
  });
}
