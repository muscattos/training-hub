import { addDays } from "@/lib/calendar/dates";

/**
 * Training load model (Banister impulse-response, as popularised by TrainingPeaks' PMC):
 * CTL ("fitness") = 42-day exponentially weighted average of daily load,
 * ATL ("fatigue") = 7-day average, TSB ("form") = yesterday's CTL − ATL.
 * Daily load = sum of hrTSS of that day's activities.
 */
export type LoadDay = { day: string; load: number; ctl: number; atl: number; tsb: number };

export function fitnessSeries(dailyLoad: Map<string, number>, from: string, to: string, ctlDays = 42, atlDays = 7): LoadDay[] {
  const out: LoadDay[] = [];
  const kc = 1 - Math.exp(-1 / ctlDays);
  const ka = 1 - Math.exp(-1 / atlDays);
  let ctl = 0;
  let atl = 0;
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const load = dailyLoad.get(day) ?? 0;
    const tsb = ctl - atl;
    ctl += (load - ctl) * kc;
    atl += (load - atl) * ka;
    out.push({ day, load, ctl, atl, tsb });
  }
  return out;
}

/** Monday of the week containing `day` (YYYY-MM-DD). */
export function weekStart(day: string): string {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(day, -((dow + 6) % 7));
}

/** Seconds per week (Monday keys) and category, for the last `weeks` weeks ending with the week of `today`. */
export function weeklyVolumes(
  items: { day: string; category: string; seconds: number }[],
  today: string,
  weeks: number,
): { week: string; byCategory: Record<string, number>; total: number }[] {
  const last = weekStart(today);
  const rows = Array.from({ length: weeks }, (_, i) => ({ week: addDays(last, -7 * (weeks - 1 - i)), byCategory: {} as Record<string, number>, total: 0 }));
  const index = new Map(rows.map((r, i) => [r.week, i]));
  for (const it of items) {
    const i = index.get(weekStart(it.day));
    if (i === undefined) continue;
    rows[i].byCategory[it.category] = (rows[i].byCategory[it.category] ?? 0) + it.seconds;
    rows[i].total += it.seconds;
  }
  return rows;
}

/**
 * Intensity distribution from per-activity time in zones (index 0 = below Z1, 1..5 = Z1..Z5):
 * low = below Z1 + Z1 + Z2, moderate = Z3, high = Z4 + Z5. Shares of the total.
 */
export function intensityDistribution(zoneSeconds: number[][]): { low: number; moderate: number; high: number; total: number } {
  let low = 0;
  let moderate = 0;
  let high = 0;
  for (const z of zoneSeconds) {
    low += (z[0] ?? 0) + (z[1] ?? 0) + (z[2] ?? 0);
    moderate += z[3] ?? 0;
    high += (z[4] ?? 0) + (z[5] ?? 0);
  }
  const total = low + moderate + high;
  if (total === 0) return { low: 0, moderate: 0, high: 0, total: 0 };
  return { low: low / total, moderate: moderate / total, high: high / total, total };
}
