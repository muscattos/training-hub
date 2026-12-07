/**
 * A target band on an activity chart: two values (e.g. heart rate 110–120 or pace 5:00–5:30)
 * and how much of the time the athlete was below, inside or above it. Used by the athlete and the coach.
 */

export type BandFormat = "int" | "dec1" | "pace";
export type Band = { lo: number; hi: number };
export type BandStats = { totalS: number; belowS: number; inS: number; aboveS: number };

/** "5:30" → 330 s for pace; "62,5" → 62.5 otherwise. Empty or invalid → null. */
export function parseBandValue(text: string, format: BandFormat): number | null {
  const s = text.trim().replace(",", ".");
  if (!s) return null;
  if (format === "pace" && s.includes(":")) {
    const m = /^(\d{1,2}):(\d{1,2})$/.exec(s);
    if (!m || Number(m[2]) >= 60) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  // a pace typed as plain minutes ("5" or "5.5") means min/km
  return format === "pace" ? Math.round(n * 60) : n;
}

export function formatBandValue(v: number, format: BandFormat): string {
  if (format === "pace") {
    const s = Math.round(v);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  return format === "dec1" ? v.toLocaleString("cs-CZ", { maximumFractionDigits: 1 }) : String(Math.round(v));
}

/** Both ends given, in any order. */
export function makeBand(a: number | null, b: number | null): Band | null {
  if (a === null || b === null) return null;
  return a <= b ? { lo: a, hi: b } : { lo: b, hi: a };
}

/** A sample longer than this (watch paused) counts only this long. */
const MAX_STEP_S = 10;

/**
 * Time below / inside / above the band, weighted by the time each sample stands for, within
 * [from, to] when given (the selected stretch). Gaps (null) are not counted.
 */
export function bandStats(t: number[], values: (number | null)[], band: Band, from?: number, to?: number): BandStats {
  const out: BandStats = { totalS: 0, belowS: 0, inS: 0, aboveS: 0 };
  for (let i = 0; i < t.length; i++) {
    const v = values[i];
    if (v === null || v === undefined || !Number.isFinite(v)) continue;
    if ((from !== undefined && t[i] < from) || (to !== undefined && t[i] > to)) continue;
    const next = t[i + 1];
    const dt = next === undefined ? 1 : Math.min(MAX_STEP_S, Math.max(0, next - t[i]));
    out.totalS += dt;
    if (v < band.lo) out.belowS += dt;
    else if (v > band.hi) out.aboveS += dt;
    else out.inS += dt;
  }
  return out;
}

/** Values outside the band, null inside: drawn on top of the chart as the deviation. */
export function outsideBand(values: (number | null)[], band: Band): (number | null)[] {
  // keep the neighbour of an outside point so a short excursion is drawn as a line, not a dot
  const out = values.map((v) => (v !== null && (v < band.lo || v > band.hi) ? v : null));
  return values.map((v, i) => out[i] ?? (v !== null && (out[i - 1] != null || out[i + 1] != null) ? v : null));
}

/**
 * Heart-rate band of zones `from`..`to` (1–5) from the zone lower bounds [Z1, Z2, Z3, Z4, Z5].
 * The top of Z5 is the highest heart rate in the data (or the Z5 bound + 20).
 */
export function zoneBand(lowerBounds: number[], from: number, to: number, maxHr: number | null): Band | null {
  const a = Math.min(from, to);
  const b = Math.max(from, to);
  if (a < 1 || b > lowerBounds.length) return null;
  const lo = lowerBounds[a - 1];
  const top = lowerBounds[b - 1];
  const hi = b < lowerBounds.length ? lowerBounds[b] - 1 : maxHr != null && maxHr > top ? maxHr : top + 20;
  return { lo, hi };
}
