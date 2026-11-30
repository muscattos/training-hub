/**
 * Rucking metrics. Energy uses the Pandolf equation (Pandolf, Givoni & Goldman 1977):
 *   M = 1.5·W + 2.0·(W+L)·(L/W)² + η·(W+L)·(1.5·V² + 0.35·V·G)
 * M in watts, W body mass kg, L load kg, V speed m/s, G grade %, η terrain factor.
 * The original equation is not valid downhill, so negative grades count as flat
 * (the estimate is conservative on descents).
 */

export function pandolfWatts(bodyKg: number, loadKg: number, speed: number, gradePct: number, terrain: number): number {
  const W = bodyKg;
  const L = loadKg;
  const V = Math.max(0, speed);
  const G = Math.max(0, gradePct);
  return 1.5 * W + 2.0 * (W + L) * (L / W) ** 2 + terrain * (W + L) * (1.5 * V * V + 0.35 * V * G);
}

/** Load carried over the distance, kg·km. */
export function loadDistance(loadKg: number, distanceM: number): number {
  return loadKg * (distanceM / 1000);
}

/** Load as percent of body mass. */
export function loadPercent(loadKg: number, bodyKg: number): number {
  return (loadKg / bodyKg) * 100;
}

const MAX_GAP_S = 30;
/** Grade is measured over at least this horizontal distance to tame GPS/barometer noise. */
const GRADE_WINDOW_M = 30;
const MAX_GRADE_PCT = 45;

/**
 * Grade in % for each sample, from altitude change over a window of ≥ 30 m
 * (centred where possible). Null where distance or altitude is missing.
 */
export function gradeSeries(dist: (number | null)[], alt: (number | null)[]): (number | null)[] {
  const n = dist.length;
  const out: (number | null)[] = new Array(n).fill(null);
  for (let i = 0; i < n; i++) {
    if (dist[i] == null || alt[i] == null) continue;
    let a = i;
    let b = i;
    while ((dist[b]! - dist[a]!) < GRADE_WINDOW_M) {
      const canBack = a > 0 && dist[a - 1] != null && alt[a - 1] != null;
      const canFwd = b < n - 1 && dist[b + 1] != null && alt[b + 1] != null;
      if (!canBack && !canFwd) break;
      if (canFwd) b++;
      if (canBack && dist[b]! - dist[a]! < GRADE_WINDOW_M) a--;
    }
    const dx = dist[b]! - dist[a]!;
    if (dx < GRADE_WINDOW_M / 2) continue;
    const g = ((alt[b]! - alt[a]!) / dx) * 100;
    out[i] = Math.max(-MAX_GRADE_PCT, Math.min(MAX_GRADE_PCT, g));
  }
  return out;
}

export type RuckEnergyInput = {
  t: number[];
  speed?: (number | null)[];
  dist?: (number | null)[];
  alt?: (number | null)[];
};

/** Total energy in kcal over the recorded time (pauses > 30 s excluded). */
export function pandolfEnergyKcal(s: RuckEnergyInput, bodyKg: number, loadKg: number, terrain: number): number {
  const grade = s.dist && s.alt ? gradeSeries(s.dist, s.alt) : null;
  let joules = 0;
  for (let i = 1; i < s.t.length; i++) {
    const dt = s.t[i] - s.t[i - 1];
    if (dt <= 0 || dt > MAX_GAP_S) continue;
    let v = s.speed?.[i] ?? null;
    if (v == null && s.dist?.[i] != null && s.dist?.[i - 1] != null) v = (s.dist[i]! - s.dist[i - 1]!) / dt;
    joules += pandolfWatts(bodyKg, loadKg, v ?? 0, grade?.[i] ?? 0, terrain) * dt;
  }
  return joules / 4184;
}
