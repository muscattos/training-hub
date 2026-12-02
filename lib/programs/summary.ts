import type { ProgramData } from "./types";

export type ProgramSummary = {
  title: string;
  programId: string;
  startDate: string;
  targetDate: string | null;
  versionNote: string | null;
  counts: { weeks: number; sessions: number; items: number; exercises: number; tests: number; gates: number; sources: number };
  phases: { id: string; name: string; weeks: string; sessions: number }[];
  /** Sessions per kind, most frequent first. */
  kinds: { kind: string; count: number }[];
  firstDate: string | null;
  lastDate: string | null;
};

export const KIND_LABELS: Record<string, string> = {
  strength: "Síla",
  mobility: "Mobilita",
  "mobility-micro": "Mobilní mikroblok",
  gpp: "Všeobecná příprava",
  ruck: "Ruck",
  test: "Test",
};

/** Calendar sport key (ACTIVITY_TYPES) for a session kind, so pairing with Garmin works as for other plans. */
export function sportForKind(kind: string): "rucking" | "strength" {
  return kind === "ruck" ? "rucking" : "strength";
}

/** Short overview of a parsed program for the import preview. */
export function summarizeProgram(d: ProgramData): ProgramSummary {
  const weekPhase = new Map(d.weeks.map((w) => [w.week_no, w.phase_id]));
  const perPhase = new Map<string, number>();
  const perKind = new Map<string, number>();
  for (const s of d.sessions) {
    const p = weekPhase.get(s.week_no);
    if (p) perPhase.set(p, (perPhase.get(p) ?? 0) + 1);
    perKind.set(s.kind, (perKind.get(s.kind) ?? 0) + 1);
  }
  const dates = d.sessions.map((s) => s.date).sort();
  return {
    title: d.meta.title,
    programId: d.meta.program_id,
    startDate: d.meta.start_date,
    targetDate: d.meta.target_date,
    versionNote: d.meta.version_note,
    counts: {
      weeks: d.weeks.length,
      sessions: d.sessions.length,
      items: d.items.length,
      exercises: d.exercises.length,
      tests: d.tests.length,
      gates: d.gates.length,
      sources: d.sources.length,
    },
    phases: [...d.phases]
      .sort((a, b) => a.week_from - b.week_from)
      .map((p) => ({
        id: p.phase_id,
        name: p.name,
        weeks: p.week_from === p.week_to ? `${p.week_from}` : `${p.week_from}–${p.week_to}`,
        sessions: perPhase.get(p.phase_id) ?? 0,
      })),
    kinds: [...perKind].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count),
    firstDate: dates[0] ?? null,
    lastDate: dates.at(-1) ?? null,
  };
}
