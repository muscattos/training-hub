import { isIsoDay } from "@/lib/calendar/dates";
import { weekStart } from "@/lib/analytics/fitness";
import { previousWeekStart } from "./build";

/** Monday of the week to summarise: `?week=` (any day of it) or, by default, last week. */
export function summaryWeek(param: string | null | undefined, today: string): string {
  return param && isIsoDay(param) ? weekStart(param) : previousWeekStart(today);
}

type Env = Record<string, string | undefined>;

/** Links in the e-mail point to production; locally and in previews to the current origin. */
export function appUrlFromEnv(fallbackOrigin: string, env: Env = process.env): string {
  if (env.VERCEL_ENV === "production" && env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return fallbackOrigin;
}
