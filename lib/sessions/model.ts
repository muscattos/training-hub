import type { Visibility } from "@/lib/exercises/vocab";

export const SESSION_KINDS = {
  strength: "Síla",
  power: "Výbušnost",
  conditioning: "Kondice",
  mobility: "Mobilita",
  mixed: "Kombinovaná",
} as const;
export type SessionKind = keyof typeof SESSION_KINDS;

/** One exercise line of a session. `superset: true` joins it with the line above (A1, A2…). */
export type SessionItem = {
  exercise_id: string | null;
  name: string; // copied from the exercise, so the session reads well even if it is deleted
  superset: boolean;
  sets: number;
  reps: string; // text: "8", "8-10", "30 s", "max"
  load: string | null; // text: "60 kg", "RPE 8", "BW"
  rest_s: number | null;
  tempo: string | null;
  note: string | null;
};

/** Key under which a line's sets are stored: the exercise uuid, or the name for free-text lines. */
export const itemKey = (it: Pick<SessionItem, "exercise_id" | "name">) => it.exercise_id ?? `text:${it.name}`;

export type SessionInput = {
  title: string;
  kind: SessionKind;
  description: string | null;
  duration_min: number | null;
  items: SessionItem[];
  visibility: Visibility;
};

export type SessionRow = SessionInput & {
  id: string;
  owner_id: string;
  forked_from: string | null;
  created_at: string;
  updated_at: string;
};

export const EMPTY_SESSION: SessionInput = { title: "", kind: "strength", description: null, duration_min: null, items: [], visibility: "private" };

export const newItem = (exercise: { id: string; name: string }): SessionItem => ({
  exercise_id: exercise.id, name: exercise.name, superset: false, sets: 3, reps: "8", load: null, rest_s: 90, tempo: null, note: null,
});

export type LabeledItem = SessionItem & { label: string; index: number };

/**
 * Block labels like in a coach's notebook: each standalone line or superset gets a letter,
 * lines inside a superset get numbers (A, B1, B2, C). The first line can't be a superset member.
 */
export function labelItems(items: SessionItem[]): LabeledItem[] {
  const groups: number[][] = [];
  items.forEach((it, i) => {
    if (it.superset && groups.length > 0) groups[groups.length - 1].push(i);
    else groups.push([i]);
  });
  const out: LabeledItem[] = [];
  groups.forEach((g, gi) => {
    const letter = gi < 26 ? String.fromCharCode(65 + gi) : `#${gi + 1}`;
    g.forEach((i, k) => out.push({ ...items[i], label: g.length > 1 ? `${letter}${k + 1}` : letter, index: i }));
  });
  return out;
}

/** Total sets and a rough duration estimate (work ~40 s per set + rest), in minutes. */
export function sessionStats(items: SessionItem[]) {
  const sets = items.reduce((n, it) => n + it.sets, 0);
  const seconds = items.reduce((s, it) => s + it.sets * (40 + (it.superset ? 0 : (it.rest_s ?? 60))), 0);
  return { exercises: items.length, sets, estMin: Math.round(seconds / 60) };
}

/** Moves an item up (-1) or down (+1); returns a new array. */
export function moveItem<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const j = index + dir;
  if (j < 0 || j >= list.length) return list;
  const next = list.slice();
  [next[index], next[j]] = [next[j], next[index]];
  return next;
}
