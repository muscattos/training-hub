/** Pure helpers for the session (workout) mode. */

export type WorkoutItem = {
  item_order: number;
  block: string;
  superset: string | null;
  exercise_id: string;
  sets: number;
  reps: string;
  load: string | null;
  tempo: string | null;
  rest_s: number | null;
  side: string | null;
  evidence: string | null;
  note: string | null;
};

export const BLOCK_LABELS: Record<string, string> = {
  warmup: "Rozcvičení",
  "knee-prep": "Příprava kolene",
  main: "Hlavní část",
  accessory: "Doplňky",
  gpp: "Všeobecná příprava",
  mobility: "Mobilita",
  cooldown: "Zklidnění",
};

/** A run of items done together: one exercise, or a superset (same letter, consecutive, same block). */
export type ItemGroup<T extends WorkoutItem = WorkoutItem> = { superset: string | null; items: T[] };
export type BlockGroup<T extends WorkoutItem = WorkoutItem> = { block: string; groups: ItemGroup<T>[] };

/** Group items (in plan order) into consecutive blocks, and inside them into supersets. */
export function groupItems<T extends WorkoutItem>(items: T[]): BlockGroup<T>[] {
  const sorted = [...items].sort((a, b) => a.item_order - b.item_order);
  const blocks: BlockGroup<T>[] = [];
  for (const it of sorted) {
    let block = blocks.at(-1);
    if (!block || block.block !== it.block) {
      block = { block: it.block, groups: [] };
      blocks.push(block);
    }
    const last = block.groups.at(-1);
    if (it.superset && last?.superset === it.superset) last.items.push(it);
    else block.groups.push({ superset: it.superset, items: [it] });
  }
  return blocks;
}

/** Defaults for the set inputs taken from the plan text ("+20 kg", "14 kg vesta", "RIR 2", "8-10", "5"). */
export function planDefaults(item: Pick<WorkoutItem, "reps" | "load">): {
  loadKg: number | null;
  reps: number | null;
  rir: number | null;
} {
  const load = item.load ?? "";
  const kg = load.match(/(\d+(?:[.,]\d+)?)\s*kg/i);
  const rir = load.match(/RIR\s*(\d+(?:[.,]\d+)?)/i);
  const reps = item.reps.trim().match(/^(\d+)(?:\s*[-–]\s*\d+)?$/);
  return {
    loadKg: kg ? Number(kg[1].replace(",", ".")) : null,
    reps: reps ? Number(reps[1]) : null,
    rir: rir ? Number(rir[1].replace(",", ".")) : null,
  };
}

/** Numeric rank of a gate id (G0 → 0); null for anything else. */
export function gateRank(gate: string | null | undefined): number | null {
  const m = gate?.match(/^G([0-3])$/);
  return m ? Number(m[1]) : null;
}

/**
 * Whether the session needs a gate that is not reached yet.
 * G0 ("platí teď") counts as reached even without a record; higher gates need a gate_status row.
 */
export function gateBlocked(required: string | null, achieved: string[]): boolean {
  const need = gateRank(required);
  if (need === null || need === 0) return false;
  const best = Math.max(0, ...achieved.map((g) => gateRank(g) ?? 0));
  return need > best;
}

/** Knee warning signals that stop the session (program: "Stop při varovných signálech"). */
export const KNEE_STOP_SIGNALS = [
  { id: "swelling", label: "Otok kolene" },
  { id: "giving-way", label: "Povolení nebo nestabilita" },
  { id: "locking", label: "Blokáda (koleno se zasekne)" },
  { id: "sharp-pain", label: "Ostrá bolest" },
  { id: "extension-loss", label: "Ztráta plné extenze" },
  { id: "pain-over-2", label: "Bolest při cvičení nad 2/10" },
] as const;

/** Note stored on a workout stopped for knee signals. */
export function stopNote(signalIds: string[], extra?: string | null): string {
  const labels = KNEE_STOP_SIGNALS.filter((s) => signalIds.includes(s.id)).map((s) => s.label.toLowerCase());
  const base = `Zastaveno – varovné signály kolene: ${labels.join(", ")}.`;
  return extra?.trim() ? `${base} ${extra.trim()}` : base;
}

/** Rest after a set: the plan's rest_s, otherwise 0 (no timer). Clamped by ±15 s nudges to ≥ 0. */
export function nudgeRest(seconds: number, delta: number): number {
  return Math.max(0, seconds + delta);
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
