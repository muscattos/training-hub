import { addDays } from "@/lib/calendar/dates";

/**
 * Weekly stretching counter on "Dnes". Projekt 102 rule (sheet _Rules, "Statický strečink"):
 * 5–10 min of static stretching at least 5 days a week in the micro-blocks (R164, Thomas et al. 2018).
 */
export const STRETCH_DAYS_TARGET = 5;

/** Session kinds that count as mobility: program kinds and the "mobility" kind of own sessions. */
export const MOBILITY_KINDS = new Set(["mobility", "mobility-micro"]);

export type MobilityDay = { date: string; planned: boolean; done: boolean };
export type MobilityWeek = { days: MobilityDay[]; done: number; planned: number; target: number };

/** Monday of the week that holds `day` (ISO date). */
export function mondayOf(day: string): string {
  const dow = new Date(`${day}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(day, -((dow + 6) % 7));
}

/** Mon–Sun of the week with the days that had mobility planned and the days it was done (finished log). */
export function mobilityWeek(today: string, plannedDates: string[], doneDates: string[]): MobilityWeek {
  const monday = mondayOf(today);
  const planned = new Set(plannedDates);
  const done = new Set(doneDates);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    return { date, planned: planned.has(date), done: done.has(date) };
  });
  return {
    days,
    done: days.filter((d) => d.done).length,
    planned: days.filter((d) => d.planned).length,
    target: STRETCH_DAYS_TARGET,
  };
}
