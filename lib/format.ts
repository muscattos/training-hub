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

/**
 * Format an activity start in the athlete's local time at that moment.
 * `utcOffset` is "+01:00"-style (from the FIT file); falls back to Europe/Prague.
 */
export function formatLocalDateTime(
  isoUtc: string,
  utcOffset: string | null,
  opts: { withTime?: boolean } = {},
): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return "–";
  const withTime = opts.withTime ?? true;
  const base: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  };
  const match = utcOffset?.match(/^([+-])(\d{2}):(\d{2})$/);
  if (match) {
    const minutes = (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3]));
    const shifted = new Date(date.getTime() + minutes * 60_000);
    return shifted.toLocaleString("cs-CZ", { ...base, timeZone: "UTC" });
  }
  return date.toLocaleString("cs-CZ", { ...base, timeZone: "Europe/Prague" });
}
