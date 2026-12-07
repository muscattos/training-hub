/**
 * What was actually lifted in a workout log, grouped per exercise line, for the plan page and the
 * activity detail ("Odcvičeno"). Pure helpers; the database part is in logged-db.ts.
 */

export type LoggedSet = { item_order: number; set_no: number; exercise_id_actual: string; reps: number | null; load_kg: number | null; load_text: string | null };

export type LoggedLine = { name: string; sets: { reps: number | null; load_kg: number | null; load_text: string | null }[] };

export type LoggedWorkout = {
  id: string;
  date: string;
  title: string;
  finished: boolean;
  note: string | null;
  lines: LoggedLine[];
  /** Total of kg × reps over sets with both numbers. */
  tonnageKg: number;
};

/** Sets grouped by line in plan order; the line name comes from `nameFor` (item order, exercise id). */
export function groupLoggedSets(sets: LoggedSet[], nameFor: (itemOrder: number, exerciseId: string) => string): LoggedLine[] {
  const byLine = new Map<number, LoggedSet[]>();
  for (const s of [...sets].sort((a, b) => a.item_order - b.item_order || a.set_no - b.set_no)) {
    const l = byLine.get(s.item_order);
    if (l) l.push(s);
    else byLine.set(s.item_order, [s]);
  }
  return [...byLine.entries()].map(([order, list]) => ({
    name: nameFor(order, list[0].exercise_id_actual),
    sets: list.map(({ reps, load_kg, load_text }) => ({ reps, load_kg, load_text })),
  }));
}

export function tonnage(sets: Pick<LoggedSet, "reps" | "load_kg">[]): number {
  return sets.reduce((sum, s) => sum + (s.reps != null && s.load_kg != null && s.load_kg > 0 ? s.reps * s.load_kg : 0), 0);
}

const num = (n: number) => n.toLocaleString("cs-CZ", { maximumFractionDigits: 1 });

/**
 * One line of sets in a compact form: equal consecutive sets are merged ("3× 8 @ 60 kg"),
 * different ones are listed ("8 @ 60 kg, 6 @ 65 kg").
 */
export function formatSets(sets: LoggedLine["sets"]): string {
  const one = (s: LoggedLine["sets"][number]) => {
    const load = s.load_kg != null ? `${num(s.load_kg)} kg` : s.load_text;
    const reps = s.reps != null ? num(s.reps) : "–";
    return load ? `${reps} @ ${load}` : reps;
  };
  const parts: { text: string; n: number }[] = [];
  for (const s of sets) {
    const t = one(s);
    const last = parts[parts.length - 1];
    if (last && last.text === t) last.n++;
    else parts.push({ text: t, n: 1 });
  }
  return parts.map((p) => (p.n > 1 ? `${p.n}× ${p.text}` : p.text)).join(", ");
}
