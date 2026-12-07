/**
 * Unsaved workout input (kg, reps, RIR typed before the set is ticked, and the note) kept in the
 * browser, so leaving the page (exercise description, phone locks, tab reload) never loses it.
 * Ticked sets are saved to the database right away; the draft only fills what is not ticked.
 */

export type DraftSet = { loadKg: string; reps: string; rir?: string };
export type WorkoutDraft = { v: 1; savedAt: number; sets: Record<string, DraftSet>; note: string };

/** Drafts older than this are ignored (a workout from two days ago is not "in progress"). */
export const DRAFT_MAX_AGE_MS = 36 * 3600 * 1000;

export function parseDraft(raw: string | null, now: number): WorkoutDraft | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<WorkoutDraft>;
    if (d?.v !== 1 || typeof d.savedAt !== "number" || now - d.savedAt > DRAFT_MAX_AGE_MS) return null;
    if (!d.sets || typeof d.sets !== "object") return null;
    return { v: 1, savedAt: d.savedAt, sets: d.sets as Record<string, DraftSet>, note: typeof d.note === "string" ? d.note : "" };
  } catch {
    return null;
  }
}

/** Put draft values into sets that are not ticked; ticked sets keep what the database has. */
export function applyDraft<S extends { done: boolean; loadKg: string; reps: string; rir?: string }>(
  sets: Record<string, S>,
  draft: WorkoutDraft | null,
): Record<string, S> {
  if (!draft) return sets;
  const out: Record<string, S> = { ...sets };
  for (const [k, d] of Object.entries(draft.sets)) {
    const s = out[k];
    if (!s || s.done) continue;
    out[k] = { ...s, loadKg: d.loadKg ?? s.loadKg, reps: d.reps ?? s.reps, ...(s.rir !== undefined && d.rir !== undefined ? { rir: d.rir } : {}) };
  }
  return out;
}

export function makeDraft(sets: Record<string, { loadKg: string; reps: string; rir?: string }>, note: string, now: number): WorkoutDraft {
  const out: Record<string, DraftSet> = {};
  for (const [k, s] of Object.entries(sets)) out[k] = s.rir !== undefined ? { loadKg: s.loadKg, reps: s.reps, rir: s.rir } : { loadKg: s.loadKg, reps: s.reps };
  return { v: 1, savedAt: now, sets: out, note };
}
