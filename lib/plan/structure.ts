/**
 * Workout structure: a simple text syntax from the Excel template, parsed into steps.
 *
 *   WU 15' Z1-2; 6×(800m Z4 / 2' Z1); CD 10'
 *
 * - Steps are separated by `;`. `WU` = warm-up, `CD` = cool-down, otherwise a steady step.
 * - `N×( … / … )` (or `Nx`) repeats the inner steps; inside, the first step is the work
 *   interval and the following ones are recovery.
 * - Amount: `15'` or `15 min` (minutes), `30"` or `30 s` (seconds), `800m`, `2km` / `2,5 km`.
 * - Target: `Z2`, `Z1-2`. Anything else is kept as a note.
 * When the text cannot be parsed, `steps` is null and only the text is kept.
 */

export type StepKind = "warmup" | "cooldown" | "steady" | "interval" | "recovery";

export type SimpleStep = {
  type: StepKind;
  duration_s?: number;
  distance_m?: number;
  zone?: string;
  note?: string;
};

export type RepeatStep = { type: "repeat"; count: number; steps: SimpleStep[] };
export type Step = SimpleStep | RepeatStep;
export type WorkoutStructure = { text: string; steps: Step[] | null };

const AMOUNT_RE =
  /(\d+(?:[.,]\d+)?)\s*(km|m|min|'|s|sec|")(?![a-z])/i;
const ZONE_RE = /\bZ\s?([1-5])(?:\s?[-–]\s?Z?([1-5]))?\b/i;

function num(s: string) {
  return Number(s.replace(",", "."));
}

function parseSimple(raw: string, fallback: StepKind): SimpleStep | null {
  let text = raw.trim();
  if (!text) return null;
  let type: StepKind = fallback;
  const prefix = text.match(/^(WU|CD|R|REC)\b\s*/i);
  if (prefix) {
    const p = prefix[1].toUpperCase();
    type = p === "WU" ? "warmup" : p === "CD" ? "cooldown" : "recovery";
    text = text.slice(prefix[0].length);
  }
  const step: SimpleStep = { type };
  const amount = text.match(AMOUNT_RE);
  if (amount) {
    const v = num(amount[1]);
    const unit = amount[2].toLowerCase();
    if (unit === "km") step.distance_m = Math.round(v * 1000);
    else if (unit === "m") step.distance_m = Math.round(v);
    else if (unit === "min" || unit === "'") step.duration_s = Math.round(v * 60);
    else step.duration_s = Math.round(v);
    text = text.replace(amount[0], " ");
  }
  const zone = text.match(ZONE_RE);
  if (zone) {
    step.zone = zone[2] && zone[2] !== zone[1] ? `Z${zone[1]}-${zone[2]}` : `Z${zone[1]}`;
    text = text.replace(zone[0], " ");
  }
  const note = text.replace(/\s+/g, " ").trim();
  if (note) step.note = note;
  if (step.duration_s === undefined && step.distance_m === undefined && !step.zone) return null;
  return step;
}

function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of text) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === ";" && depth === 0) {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

export function parseStructure(input: string | null | undefined): WorkoutStructure | null {
  const text = (input ?? "").trim();
  if (!text) return null;
  const steps: Step[] = [];
  for (const part of splitTopLevel(text)) {
    const rep = part.match(/^(\d+)\s*[×xX*]\s*\((.*)\)$/);
    if (rep) {
      const count = Number(rep[1]);
      const inner = rep[2].split("/").map((s, i) => parseSimple(s, i === 0 ? "interval" : "recovery"));
      if (count < 1 || count > 100 || inner.some((s) => !s)) return { text, steps: null };
      steps.push({ type: "repeat", count, steps: inner as SimpleStep[] });
      continue;
    }
    const s = parseSimple(part, "steady");
    if (!s) return { text, steps: null };
    steps.push(s);
  }
  return { text, steps };
}

const KIND_LABEL: Record<StepKind, string> = {
  warmup: "Rozcvičení",
  cooldown: "Výklus",
  steady: "Úsek",
  interval: "Interval",
  recovery: "Pauza",
};

function amountText(s: SimpleStep): string {
  if (s.distance_m !== undefined) return s.distance_m >= 1000 ? `${(s.distance_m / 1000).toLocaleString("cs-CZ")} km` : `${s.distance_m} m`;
  if (s.duration_s !== undefined) {
    if (s.duration_s % 60 === 0) return `${s.duration_s / 60} min`;
    return s.duration_s < 60 ? `${s.duration_s} s` : `${Math.floor(s.duration_s / 60)} min ${s.duration_s % 60} s`;
  }
  return "";
}

/** Human-readable Czech line for one simple step, e.g. "Interval 800 m · Z4". */
export function describeStep(s: SimpleStep): string {
  return [KIND_LABEL[s.type], amountText(s), s.zone, s.note].filter(Boolean).join(" · ").replace(/^(\S+) · /, "$1 ");
}

/** Planned totals implied by the steps (duration and distance only where every step defines them). */
export function structureTotals(steps: Step[]): { duration_s: number; distance_m: number } {
  let duration_s = 0;
  let distance_m = 0;
  const add = (s: SimpleStep, n: number) => {
    duration_s += (s.duration_s ?? 0) * n;
    distance_m += (s.distance_m ?? 0) * n;
  };
  for (const s of steps) {
    if (s.type === "repeat") s.steps.forEach((x) => add(x, s.count));
    else add(s, 1);
  }
  return { duration_s, distance_m };
}
