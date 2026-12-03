/** Pure helpers shared by both workout modes (program session and own session): "last time" and the next-load suggestion. */

export type PastSet = { exercise_id: string; date: string; log_id: string; reps: number | null; load_kg: number | null };
export type LastTime = { date: string; sets: { reps: number | null; load_kg: number | null }[] };

/**
 * Most recent workout per exercise (all its sets from that one workout), ignoring the current log.
 * Rows may come in any order.
 */
export function lastPerformance(rows: PastSet[], currentLogId: string | null): Record<string, LastTime> {
  const latest: Record<string, { date: string; log: string }> = {};
  for (const r of rows) {
    if (r.log_id === currentLogId) continue;
    const cur = latest[r.exercise_id];
    if (!cur || r.date > cur.date || (r.date === cur.date && r.log_id > cur.log)) latest[r.exercise_id] = { date: r.date, log: r.log_id };
  }
  const out: Record<string, LastTime> = {};
  for (const r of rows) {
    const l = latest[r.exercise_id];
    if (!l || r.log_id !== l.log) continue;
    (out[r.exercise_id] ??= { date: l.date, sets: [] }).sets.push({ reps: r.reps, load_kg: r.load_kg });
  }
  return out;
}

/** Upper end of a rep target: "8" → 8, "8-10" → 10, "30 s" / "max" → null (not a rep count). */
export function topReps(reps: string): number | null {
  const m = reps.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
  return m ? Number(m[2] ?? m[1]) : null;
}

/** "80 kg × 5, 5, 4" */
export function lastTimeText(l: LastTime): string {
  const loads = [...new Set(l.sets.map((s) => s.load_kg).filter((x): x is number => x !== null))];
  const reps = l.sets.map((s) => (s.reps === null ? "–" : String(s.reps))).join(", ");
  const load = loads.length === 1 ? `${String(loads[0]).replace(".", ",")} kg × ` : loads.length > 1 ? `${loads.map((x) => String(x).replace(".", ",")).join("/")} kg × ` : "";
  return `${load}${reps}`;
}

/**
 * Double progression: when every set last time reached the top of the rep target with the same
 * load, suggest +2.5 kg; otherwise repeat the heaviest load. Null without a usable load.
 */
export function suggestLoad(targetReps: string, last: LastTime | undefined, step = 2.5): { load_kg: number; up: boolean } | null {
  if (!last) return null;
  const loads = last.sets.map((s) => s.load_kg).filter((x): x is number => x !== null && x > 0);
  if (!loads.length) return null;
  const heaviest = Math.max(...loads);
  const top = topReps(targetReps);
  const allHit = top !== null && last.sets.length > 0 && last.sets.every((s) => s.load_kg === heaviest && s.reps !== null && s.reps >= top);
  return allHit ? { load_kg: heaviest + step, up: true } : { load_kg: heaviest, up: false };
}
