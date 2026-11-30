/** Sports where pace (min/km) reads better than speed (km/h). */
const PACE_SPORTS = new Set(["running", "walking", "hiking", "training", "generic"]);

export function usesPace(sport: string): boolean {
  return PACE_SPORTS.has(sport);
}

export function formatSpeedKmh(speedMetersPerSecond: number): string {
  if (!Number.isFinite(speedMetersPerSecond) || speedMetersPerSecond <= 0) return "–";
  return `${(speedMetersPerSecond * 3.6).toLocaleString("cs-CZ", { maximumFractionDigits: 1 })} km/h`;
}
