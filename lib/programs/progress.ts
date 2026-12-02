/** Training-log analytics for the Programs module (each function has a unit test). */

export type LoggedSet = {
  date: string; // workout day, YYYY-MM-DD
  exercise_id: string; // actual exercise
  reps: number | null;
  load_kg: number | null;
};

/**
 * Estimated 1RM by Epley: load × (1 + reps / 30). One rep returns the load itself.
 * Only for 1–12 reps and a positive load; above 12 reps the estimate is unreliable.
 */
export function e1rm(loadKg: number | null, reps: number | null): number | null {
  if (loadKg === null || reps === null || loadKg <= 0 || reps < 1 || reps > 12) return null;
  return reps === 1 ? loadKg : loadKg * (1 + reps / 30);
}

export type ProgressPoint = { date: string; e1rm: number | null; volume: number; sets: number; bestLoad: number | null };

/** Per-day progress of one exercise: best e1RM, volume (Σ kg × reps), number of sets, heaviest load. */
export function exerciseProgress(sets: LoggedSet[], exerciseId: string): ProgressPoint[] {
  const byDay = new Map<string, ProgressPoint>();
  for (const s of sets) {
    if (s.exercise_id !== exerciseId) continue;
    const p = byDay.get(s.date) ?? { date: s.date, e1rm: null, volume: 0, sets: 0, bestLoad: null };
    p.sets += 1;
    if (s.load_kg !== null && s.reps !== null && s.load_kg > 0) p.volume += s.load_kg * s.reps;
    const est = e1rm(s.load_kg, s.reps);
    if (est !== null && (p.e1rm === null || est > p.e1rm)) p.e1rm = est;
    if (s.load_kg !== null && (p.bestLoad === null || s.load_kg > p.bestLoad)) p.bestLoad = s.load_kg;
    byDay.set(s.date, p);
  }
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export type WeekCompliance = {
  sessionsPlanned: number;
  sessionsDone: number; // finished logs (stopped ones count as done: the session happened)
  setsPlanned: number;
  setsDone: number;
};

/** How much of a week's plan was done. Mobility micro-blocks are left out unless `includeMicro`. */
export function weekCompliance(
  sessions: { session_id: string; kind: string }[],
  plannedSets: Map<string, number>,
  logs: { session_id: string; finished: boolean; sets: number }[],
  includeMicro = false,
): WeekCompliance {
  const counted = sessions.filter((s) => includeMicro || s.kind !== "mobility-micro");
  const ids = new Set(counted.map((s) => s.session_id));
  const done = new Set<string>();
  let setsDone = 0;
  for (const l of logs) {
    if (!ids.has(l.session_id)) continue;
    if (l.finished) done.add(l.session_id);
    setsDone += l.sets;
  }
  return {
    sessionsPlanned: counted.length,
    sessionsDone: done.size,
    setsPlanned: counted.reduce((n, s) => n + (plannedSets.get(s.session_id) ?? 0), 0),
    setsDone,
  };
}

/** Which target (C1…C4) a test result reaches, given the direction; 0 when none. */
export function targetReached(
  value: number,
  better: string,
  targets: (number | null)[],
): number {
  let reached = 0;
  targets.forEach((t, i) => {
    if (t === null) return;
    if (better === "lower" ? value <= t : value >= t) reached = Math.max(reached, i + 1);
  });
  return reached;
}

export type WeekRow = WeekCompliance & { week_no: number; start_date: string };

/** Compliance for every week that has already started (newest first). */
export function complianceByWeek(
  weeks: { week_no: number; start_date: string }[],
  sessions: { session_id: string; week_no: number; kind: string }[],
  plannedSets: Map<string, number>,
  logs: { session_id: string; finished: boolean; sets: number }[],
  today: string,
): WeekRow[] {
  return weeks
    .filter((w) => w.start_date <= today)
    .sort((a, b) => b.week_no - a.week_no)
    .map((w) => ({
      week_no: w.week_no,
      start_date: w.start_date,
      ...weekCompliance(
        sessions.filter((s) => s.week_no === w.week_no),
        plannedSets,
        logs,
      ),
    }));
}
