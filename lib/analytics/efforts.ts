/**
 * Best efforts, heart-rate recovery and grade-adjusted pace.
 */

/** Fastest time (s) to cover `meters`, using the cumulative distance stream. Two-pointer, O(n). */
export function bestTimeForDistance(t: number[], dist: (number | null)[] | undefined, meters: number): { seconds: number; startIdx: number } | null {
  if (!dist) return null;
  const idx: number[] = [];
  for (let i = 0; i < t.length; i++) if (dist[i] != null) idx.push(i);
  if (idx.length < 2 || dist[idx.at(-1)!]! - dist[idx[0]]! < meters) return null;
  let best: { seconds: number; startIdx: number } | null = null;
  let j = 0;
  for (let k = 0; k < idx.length; k++) {
    const end = idx[k];
    // advance the start while the window is still at least `meters` long
    while (j + 1 < k && dist[end]! - dist[idx[j + 1]]! >= meters) j++;
    const start = idx[j];
    const covered = dist[end]! - dist[start]!;
    if (covered < meters) continue;
    // interpolate the exact finish inside the last interval
    const prev = idx[k - 1];
    const over = covered - meters;
    const segD = dist[end]! - dist[prev]!;
    const segT = t[end] - t[prev];
    const finish = segD > 0 ? t[end] - (over / segD) * segT : t[end];
    const seconds = Math.max(finish, t[prev]) - t[start];
    if (seconds > 0 && (!best || seconds < best.seconds)) best = { seconds, startIdx: start };
  }
  return best;
}

/**
 * Highest time-weighted average of a stream over a window of `seconds`
 * (e.g. best 20-min heart rate). Pauses > 30 s break the window.
 */
export function bestAverageOver(t: number[], values: (number | null)[] | undefined, seconds: number): number | null {
  if (!values) return null;
  let best: number | null = null;
  let start = 0;
  let sum = 0;
  let span = 0;
  for (let i = 1; i < t.length; i++) {
    const dt = t[i] - t[i - 1];
    const v = values[i];
    if (dt <= 0 || dt > 30 || v == null) {
      start = i;
      sum = 0;
      span = 0;
      continue;
    }
    sum += v * dt;
    span += dt;
    while (start + 1 <= i && span - (t[start + 1] - t[start]) >= seconds) {
      const dt0 = t[start + 1] - t[start];
      sum -= (values[start + 1] ?? 0) * dt0;
      span -= dt0;
      start++;
    }
    if (span >= seconds) {
      const avg = sum / span;
      if (best === null || avg > best) best = avg;
    }
  }
  return best;
}

/**
 * Heart-rate recovery: drop in bpm during the `window` seconds after time `atS`
 * (end of an interval). Null when there is no heart rate around that time.
 */
export function hrRecovery(t: number[], hr: (number | null)[] | undefined, atS: number, window = 60): number | null {
  if (!hr) return null;
  const at = valueAt(t, hr, atS);
  const after = valueAt(t, hr, atS + window);
  if (at == null || after == null) return null;
  return at - after;
}

function valueAt(t: number[], v: (number | null)[], s: number): number | null {
  // nearest sample within 5 s
  let lo = 0;
  let hi = t.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (t[mid] < s) lo = mid + 1;
    else hi = mid;
  }
  const cands = [lo - 1, lo].filter((i) => i >= 0 && i < t.length && v[i] != null && Math.abs(t[i] - s) <= 5);
  if (cands.length === 0) return null;
  cands.sort((a, b) => Math.abs(t[a] - s) - Math.abs(t[b] - s));
  return v[cands[0]];
}

/**
 * Energy cost of running on a slope, J/kg/m (Minetti et al. 2002), i = grade as a fraction.
 * Valid for −0.45…+0.45.
 */
export function minettiCost(i: number): number {
  const g = Math.max(-0.45, Math.min(0.45, i));
  return 155.4 * g ** 5 - 30.4 * g ** 4 - 43.3 * g ** 3 + 46.3 * g ** 2 + 19.5 * g + 3.6;
}

/** Grade-adjusted speed: the flat speed with the same energy cost. */
export function gradeAdjustedSpeed(speed: number, gradePct: number): number {
  return speed * (minettiCost(gradePct / 100) / minettiCost(0));
}

/** GAP stream (m/s) from speed and grade streams. */
export function gapSeries(speed: (number | null)[], grade: (number | null)[]): (number | null)[] {
  return speed.map((v, i) => (v == null ? null : gradeAdjustedSpeed(v, grade[i] ?? 0)));
}
