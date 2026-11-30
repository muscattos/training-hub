/** Below this speed (m/s) the athlete counts as standing still (~0.5 km/h walking is ~0.14). */
export const MOVING_SPEED_THRESHOLD = 0.3;
/** Gaps longer than this (s) are pauses: the watch was stopped or lost signal. */
export const MAX_SAMPLE_GAP_S = 10;

/**
 * Moving time: sum of sample intervals where the athlete was moving.
 * Each interval [t[i-1], t[i]] counts when the speed at t[i] is above the threshold
 * and the gap is not a pause.
 */
export function movingTimeSeconds(t: number[], speed: (number | null)[]): number {
  let total = 0;
  for (let i = 1; i < t.length; i++) {
    const dt = t[i] - t[i - 1];
    const v = speed[i];
    if (dt > 0 && dt <= MAX_SAMPLE_GAP_S && v !== null && v > MOVING_SPEED_THRESHOLD) total += dt;
  }
  return total;
}
