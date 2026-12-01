import type { Streams } from "@/lib/fit/types";

/** Streams the interactive explorer needs on the client (no coordinates, safe for the shared view). */
export type SelectionStreams = Pick<Streams, "t" | "dist" | "hr" | "alt" | "cad" | "speed">;

export type SelectionStats = {
  durationS: number;
  distanceM: number | null;
  /** m/s, from distance over time when distance is known, otherwise mean of the speed samples. */
  avgSpeed: number | null;
  avgHr: number | null;
  maxHr: number | null;
  avgCad: number | null;
  /** Sum of positive altitude changes, m. */
  ascentM: number | null;
};

/** First index with t[i] >= value (t sorted ascending). */
export function lowerIndex(t: number[], value: number): number {
  let lo = 0;
  let hi = t.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (t[mid] < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Inclusive index range of samples inside [fromS, toS]; null when no sample falls inside. */
export function indexRange(t: number[], fromS: number, toS: number): [number, number] | null {
  const i0 = lowerIndex(t, fromS);
  let i1 = lowerIndex(t, toS);
  if (i1 >= t.length || t[i1] > toS) i1--;
  return i0 <= i1 && i0 < t.length ? [i0, i1] : null;
}

function nums(values: (number | null)[] | undefined, i0: number, i1: number): number[] {
  if (!values) return [];
  const out: number[] = [];
  for (let i = i0; i <= i1; i++) {
    const v = values[i];
    if (v !== null && v !== undefined && Number.isFinite(v)) out.push(v);
  }
  return out;
}

const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);

/** Summary of a selected stretch of an activity (from a chart selection or a lap). */
export function selectionStats(s: SelectionStreams, fromS: number, toS: number): SelectionStats | null {
  const r = indexRange(s.t, fromS, toS);
  if (!r) return null;
  const [i0, i1] = r;
  const durationS = s.t[i1] - s.t[i0];

  const d = nums(s.dist, i0, i1);
  const distanceM = d.length >= 2 ? d[d.length - 1] - d[0] : null;
  const avgSpeed =
    distanceM !== null && durationS > 0 ? distanceM / durationS : mean(nums(s.speed, i0, i1));

  const hr = nums(s.hr, i0, i1);
  const alt = nums(s.alt, i0, i1);
  let ascentM: number | null = null;
  if (alt.length >= 2) {
    ascentM = 0;
    for (let i = 1; i < alt.length; i++) if (alt[i] > alt[i - 1]) ascentM += alt[i] - alt[i - 1];
  }

  return {
    durationS,
    distanceM,
    avgSpeed,
    avgHr: mean(hr),
    maxHr: hr.length ? Math.max(...hr) : null,
    avgCad: mean(nums(s.cad, i0, i1)),
    ascentM,
  };
}

/**
 * Zone index 0..5 for a heart rate, given the lower bounds of Z1..Z5.
 * Matches ZoneBars: below the Z1 bound is Z0.
 */
export function zoneIndex(hr: number, lowerBounds: number[]): number {
  let z = 0;
  for (const b of lowerBounds) if (hr >= b) z++;
  return z;
}
