import type { WorkoutItem } from "@/lib/programs/workout";
import type { SessionItem, SessionKind } from "./model";

/**
 * Sessions of a training program shown next to the user's own sessions, so a program session can be
 * done again or put into the calendar without rebuilding it. A program repeats the same session many
 * times (e.g. "Mobilní mikroblok A" 48×); each title is listed once.
 */

export type ProgramSessionRow = {
  session_id: string;
  date: string;
  kind: string;
  title: string;
  duration_min: number | null;
};

export type UniqueProgramSession = ProgramSessionRow & {
  /** How many times the title appears in the program. */
  count: number;
};

/** Deload variants ("… (deload −40 % sérií)") are their own title and stay separate on purpose. */
const titleKey = (t: string) => t.trim().replace(/\s+/g, " ").toLocaleLowerCase("cs");

/**
 * One entry per title. The representative is the occurrence closest to today: the latest one that is
 * already due (its loads match the current week), otherwise the first upcoming one.
 */
export function uniqueProgramSessions(rows: ProgramSessionRow[], today: string): UniqueProgramSession[] {
  const groups = new Map<string, ProgramSessionRow[]>();
  for (const r of rows) {
    const k = titleKey(r.title);
    const g = groups.get(k);
    if (g) g.push(r);
    else groups.set(k, [r]);
  }
  const out: UniqueProgramSession[] = [];
  for (const g of groups.values()) {
    const sorted = [...g].sort((a, b) => a.date.localeCompare(b.date) || a.session_id.localeCompare(b.session_id));
    const past = sorted.filter((r) => r.date <= today);
    const pick = past.length ? past[past.length - 1] : sorted[0];
    out.push({ ...pick, count: g.length });
  }
  return out.sort((a, b) => a.title.localeCompare(b.title, "cs"));
}

/** Program session kinds mapped to the kinds of the session editor. */
export function sessionKindFor(programKind: string): SessionKind {
  if (programKind === "mobility" || programKind === "mobility-micro") return "mobility";
  if (programKind === "gpp" || programKind === "ruck") return "conditioning";
  if (programKind === "test") return "mixed";
  return "strength";
}

/**
 * Program items as editor items. Program exercises live in the program's own library, so the line
 * keeps the name only (exercise_id null); a superset letter shared with the line above joins them.
 */
export function programItemsToSession(items: WorkoutItem[], names: Record<string, string>): SessionItem[] {
  const sorted = [...items].sort((a, b) => a.item_order - b.item_order);
  return sorted.map((it, i) => {
    const prev = sorted[i - 1];
    const notes = [it.side ? `strana: ${it.side}` : null, it.note].filter(Boolean).join(" · ");
    return {
      exercise_id: null,
      name: (names[it.exercise_id] ?? it.exercise_id).slice(0, 120),
      superset: !!it.superset && !!prev && prev.superset === it.superset && prev.block === it.block,
      sets: Math.max(1, Math.min(20, it.sets)),
      reps: it.reps.slice(0, 40),
      load: it.load?.slice(0, 40) || null,
      rest_s: it.rest_s == null ? null : Math.min(900, it.rest_s),
      tempo: it.tempo?.slice(0, 40) || null,
      note: notes ? notes.slice(0, 300) : null,
    };
  });
}
