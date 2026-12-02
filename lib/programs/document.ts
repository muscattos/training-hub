import type { ProgramDocument } from "./document-db";
import { CATEGORIES } from "./schema";
import type { Alternative, Exercise, ProgramData, Session } from "./types";
import type { WorkoutItem } from "./workout";

export const CATEGORY_LABELS: Record<string, string> = {
  squat: "Dřepy",
  hinge: "Hinge (kyčelní záklon)",
  pull: "Tahy",
  push: "Tlaky",
  carry: "Nošení",
  core: "Trup",
  plyo: "Plyometrie",
  mobility: "Mobilita",
  locomotion: "Lokomoce",
  prehab: "Prehab",
  test: "Testy",
};

export const WEEK_TYPE_LABELS: Record<string, string> = { build: "Budování", deload: "Odlehčení", test: "Testování", taper: "Ladění" };

/** Same document from parsed workbook data (used by tests and previews without a database). */
export function documentFromData(d: ProgramData, versionNo = 1): ProgramDocument {
  const { program_id, ...meta } = d.meta;
  return {
    programId: program_id,
    versionNo,
    meta,
    phases: d.phases,
    weeks: d.weeks,
    sessions: d.sessions,
    items: d.items.map(({ order, ...i }) => ({ item_order: order, ...i })),
    exercises: d.exercises,
    alternatives: d.alternatives,
    tests: d.tests,
    gates: d.gates,
    sources: d.sources,
  };
}

export type DocWeek = ProgramDocument["weeks"][number] & {
  sessions: (Session & { items: (WorkoutItem & { session_id: string })[] })[];
};
export type DocPhase = ProgramDocument["phases"][number] & { weeks: DocWeek[] };

/** Index the flat tables for rendering: phases → weeks → sessions → items, library by category. */
export function structureDocument(doc: ProgramDocument) {
  const itemsBySession = new Map<string, (WorkoutItem & { session_id: string })[]>();
  for (const it of doc.items) (itemsBySession.get(it.session_id) ?? itemsBySession.set(it.session_id, []).get(it.session_id)!).push(it);
  for (const list of itemsBySession.values()) list.sort((a, b) => a.item_order - b.item_order);

  const weeks: DocWeek[] = [...doc.weeks]
    .sort((a, b) => a.week_no - b.week_no)
    .map((w) => ({
      ...w,
      sessions: doc.sessions
        .filter((s) => s.week_no === w.week_no)
        .sort((a, b) => a.date.localeCompare(b.date) || a.session_id.localeCompare(b.session_id))
        .map((s) => ({ ...s, items: itemsBySession.get(s.session_id) ?? [] })),
    }));

  const phases: DocPhase[] = [...doc.phases]
    .sort((a, b) => a.week_from - b.week_from)
    .map((p) => ({ ...p, weeks: weeks.filter((w) => w.phase_id === p.phase_id) }));
  const orphanWeeks = weeks.filter((w) => !doc.phases.some((p) => p.phase_id === w.phase_id));

  const exercises = new Map<string, Exercise>(doc.exercises.map((e) => [e.exercise_id, e]));
  const alternatives = new Map<string, Alternative[]>();
  for (const a of [...doc.alternatives].sort((x, y) => x.rank - y.rank))
    (alternatives.get(a.exercise_id) ?? alternatives.set(a.exercise_id, []).get(a.exercise_id)!).push(a);

  const order = (c: string) => {
    const i = (CATEGORIES as readonly string[]).indexOf(c);
    return i < 0 ? 99 : i;
  };
  const library = [...new Set(doc.exercises.map((e) => e.category))]
    .sort((a, b) => order(a) - order(b))
    .map((category) => ({
      category,
      exercises: doc.exercises.filter((e) => e.category === category).sort((a, b) => a.name_cs.localeCompare(b.name_cs, "cs")),
    }));

  return { phases, orphanWeeks, weeks, exercises, alternatives, library };
}
