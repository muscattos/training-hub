/** Seconds spent in a target zone like "Z2" or "Z1-2", from timeInZones() output (index 0 = below Z1, index n = Zn). */
export function secondsInTarget(target: string | null, zoneSeconds: number[] | null): { seconds: number; total: number } | null {
  if (!target || !zoneSeconds) return null;
  const m = target.match(/Z\s?([1-5])(?:\s?[-–]\s?Z?([1-5]))?/i);
  if (!m) return null;
  const lo = Number(m[1]);
  const hi = Number(m[2] ?? m[1]);
  const total = zoneSeconds.reduce((s, v) => s + v, 0);
  let seconds = 0;
  for (let z = Math.min(lo, hi); z <= Math.max(lo, hi); z++) seconds += zoneSeconds[z] ?? 0;
  return { seconds, total };
}
