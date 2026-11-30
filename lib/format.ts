/**
 * Display helpers shared across the app. All UI is Czech and metric.
 */

/** Format seconds as h:mm:ss (or m:ss when under an hour). */
export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "–";
  const s = Math.round(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/** Convert speed in m/s to pace "m:ss /km". Returns "–" when not moving. */
export function formatPace(speedMetersPerSecond: number): string {
  if (!Number.isFinite(speedMetersPerSecond) || speedMetersPerSecond <= 0) return "–";
  const secondsPerKm = Math.round(1000 / speedMetersPerSecond);
  const m = Math.floor(secondsPerKm / 60);
  const s = secondsPerKm % 60;
  return `${m}:${s.toString().padStart(2, "0")} /km`;
}

/** Format meters as kilometres with Czech decimal comma, e.g. "10,52 km". */
export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "–";
  return `${(meters / 1000).toLocaleString("cs-CZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} km`;
}
