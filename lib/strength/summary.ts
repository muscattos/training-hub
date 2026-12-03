import { e1rm, type LoggedSet } from "@/lib/programs/progress";
import { addDays } from "@/lib/calendar/dates";

/**
 * Strength overview across every logged set (program sessions and own sessions alike).
 * Each function has a unit test in summary.test.ts.
 */

export type ExerciseSummary = {
  exercise_id: string;
  /** Days the exercise was trained. */
  days: number;
  lastDate: string;
  /** Best e1RM ever and on the last day it could be estimated. */
  bestE1rm: number | null;
  lastE1rm: number | null;
  /** Change of the best e1RM in the last 28 days vs. the 28 days before, in %. */
  trendPct: number | null;
};

function bestE1rmBetween(sets: LoggedSet[], from: string, to: string): number | null {
  let best: number | null = null;
  for (const s of sets) {
    if (s.date < from || s.date > to) continue;
    const v = e1rm(s.load_kg, s.reps);
    if (v !== null && (best === null || v > best)) best = v;
  }
  return best;
}

/** One row per exercise, most recently trained first. */
export function exerciseSummaries(sets: LoggedSet[], today: string): ExerciseSummary[] {
  const byExercise = new Map<string, LoggedSet[]>();
  for (const s of sets) byExercise.set(s.exercise_id, [...(byExercise.get(s.exercise_id) ?? []), s]);

  const rows: ExerciseSummary[] = [];
  for (const [exercise_id, list] of byExercise) {
    const days = new Set(list.map((s) => s.date));
    const lastDate = [...days].sort().at(-1)!;
    const estimated = list.filter((s) => e1rm(s.load_kg, s.reps) !== null).map((s) => s.date).sort();
    const lastEstDay = estimated.at(-1);
    const recent = bestE1rmBetween(list, addDays(today, -27), today);
    const before = bestE1rmBetween(list, addDays(today, -55), addDays(today, -28));
    rows.push({
      exercise_id,
      days: days.size,
      lastDate,
      bestE1rm: bestE1rmBetween(list, "0000-00-00", "9999-99-99"),
      lastE1rm: lastEstDay ? bestE1rmBetween(list, lastEstDay, lastEstDay) : null,
      trendPct: recent !== null && before !== null ? ((recent - before) / before) * 100 : null,
    });
  }
  return rows.sort((a, b) => b.lastDate.localeCompare(a.lastDate) || a.exercise_id.localeCompare(b.exercise_id));
}

export type StrengthWeek = { week: string; sets: number; tonnage: number; workouts: number };

/** Monday of the week of a YYYY-MM-DD day. */
export function weekStart(day: string): string {
  const dow = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  return addDays(day, -dow);
}

/** Sets, tonnage (Σ kg × reps) and number of workout days per week for the last `weeks` weeks, oldest first. */
export function weeklyStrength(sets: (LoggedSet & { log_id: string })[], today: string, weeks = 12): StrengthWeek[] {
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  const rows = new Map<string, StrengthWeek & { logs: Set<string> }>();
  for (let i = 0; i < weeks; i++) {
    const w = addDays(first, 7 * i);
    rows.set(w, { week: w, sets: 0, tonnage: 0, workouts: 0, logs: new Set() });
  }
  for (const s of sets) {
    const row = rows.get(weekStart(s.date));
    if (!row) continue;
    row.sets += 1;
    if (s.load_kg !== null && s.reps !== null && s.load_kg > 0) row.tonnage += s.load_kg * s.reps;
    row.logs.add(s.log_id);
  }
  return [...rows.values()].map(({ logs, ...r }) => ({ ...r, workouts: logs.size }));
}
