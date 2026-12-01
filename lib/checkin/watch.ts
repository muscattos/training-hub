import type { DailyHealth } from "@/lib/garmin/health";

/** A daily_health row as read from the database (older rows may lack the newer columns). */
export type WatchDay = Partial<DailyHealth> & { date: string };

/**
 * Suggested sleep-quality answer (1–5) from Garmin's sleep score (0–100).
 * Bands follow Garmin's own wording: 90+ excellent, 80+ good, 60+ fair, 40+ poor.
 */
export function sleepQualityFromScore(score: number | null | undefined): number | null {
  if (score == null || !Number.isFinite(score) || score <= 0) return null;
  if (score >= 90) return 5;
  if (score >= 80) return 4;
  if (score >= 60) return 3;
  if (score >= 40) return 2;
  return 1;
}

/** Seconds as "7:32" (h:mm), the format the sleep field accepts. */
export function secondsToHm(s: number | null | undefined): string {
  if (s == null || !Number.isFinite(s) || s <= 0) return "";
  const min = Math.round(s / 60);
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
}

export type WatchPrefill = {
  sleep_hours: string;
  resting_hr: string;
  weight_kg: string;
  sleep_quality: number | null;
};

/** Values a new check-in starts with when the watch has data for that day. */
export function watchPrefill(w: WatchDay | null | undefined): WatchPrefill {
  return {
    sleep_hours: secondsToHm(w?.sleep_s),
    resting_hr: w?.resting_hr ? String(Math.round(w.resting_hr)) : "",
    weight_kg: w?.weight_kg ? String(w.weight_kg).replace(".", ",") : "",
    sleep_quality: sleepQualityFromScore(w?.sleep_score),
  };
}

const HRV_STATUS: Record<string, string> = {
  BALANCED: "vyrovnané",
  UNBALANCED: "nevyrovnané",
  LOW: "nízké",
  POOR: "slabé",
};

export function hrvStatusLabel(s: string | null | undefined): string | null {
  return s ? (HRV_STATUS[s] ?? s.toLowerCase()) : null;
}

/** True when the row has anything worth showing. */
export function hasWatchData(w: Partial<DailyHealth> | null | undefined): w is Partial<DailyHealth> {
  return !!w && Object.entries(w).some(([k, v]) => !["date", "updated_at"].includes(k) && v != null);
}
