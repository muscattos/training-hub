import { addDays } from "@/lib/calendar/dates";

/** One day of watch data (daily_health) as needed for the trends. */
export type HealthRow = {
  date: string;
  resting_hr: number | null;
  hrv_ms: number | null;
  sleep_s: number | null;
  sleep_score: number | null;
  body_battery: number | null;
  weight_kg: number | null;
};

export type MetricKey = "readiness" | "hrv" | "rhr" | "sleep" | "sleep_score" | "body_battery" | "weight";

export type HealthMetric = {
  key: MetricKey;
  label: string;
  unit: string;
  /** Up is good (HRV, sleep…) or bad (resting HR). Weight has no direction. */
  better: "higher" | "lower" | null;
  points: { date: string; value: number }[];
  avg7: number | null;
  avg28: number | null;
};

type Def = { key: MetricKey; label: string; unit: string; better: HealthMetric["better"]; value: (r: HealthRow) => number | null };

const DEFS: Def[] = [
  { key: "hrv", label: "HRV (noc)", unit: "ms", better: "higher", value: (r) => r.hrv_ms },
  { key: "rhr", label: "Klidový tep", unit: "bpm", better: "lower", value: (r) => r.resting_hr },
  { key: "sleep", label: "Spánek", unit: "h", better: "higher", value: (r) => (r.sleep_s ? r.sleep_s / 3600 : null) },
  { key: "sleep_score", label: "Skóre spánku", unit: "", better: "higher", value: (r) => r.sleep_score },
  { key: "body_battery", label: "Body Battery (max. dne)", unit: "", better: "higher", value: (r) => r.body_battery },
  { key: "weight", label: "Váha", unit: "kg", better: null, value: (r) => r.weight_kg },
];

function mean(values: number[]): number | null {
  return values.length ? values.reduce((s, v) => s + v, 0) / values.length : null;
}

function metric(key: MetricKey, label: string, unit: string, better: HealthMetric["better"], points: HealthMetric["points"], today: string): HealthMetric {
  const since = (days: number) => points.filter((p) => p.date > addDays(today, -days) && p.date <= today).map((p) => p.value);
  return { key, label, unit, better, points, avg7: mean(since(7)), avg28: mean(since(28)) };
}

/**
 * Trends for the "Zdraví" page: readiness from the check-in plus watch data. Metrics without any data are
 * left out. `includeWeight` is false in the coach's shared view (weight stays private, as in the check-in).
 */
export function healthMetrics(
  rows: HealthRow[],
  readiness: { date: string; score: number }[],
  today: string,
  { includeWeight = true }: { includeWeight?: boolean } = {},
): HealthMetric[] {
  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
  const out: HealthMetric[] = [];
  if (readiness.length) {
    out.push(metric("readiness", "Připravenost (check-in)", "", "higher", readiness.map((d) => ({ date: d.date, value: d.score })), today));
  }
  for (const d of DEFS) {
    if (d.key === "weight" && !includeWeight) continue;
    const points = sorted.flatMap((r) => {
      const v = d.value(r);
      return v === null || Number.isNaN(v) ? [] : [{ date: r.date, value: v }];
    });
    if (points.length) out.push(metric(d.key, d.label, d.unit, d.better, points, today));
  }
  return out;
}

/** "Good", "bad" or neutral change of the 7-day vs. 28-day average (beyond ±2 %). */
export function trendTone(m: HealthMetric): "good" | "bad" | "flat" {
  if (m.avg7 === null || m.avg28 === null || m.avg28 === 0 || !m.better) return "flat";
  const change = (m.avg7 - m.avg28) / Math.abs(m.avg28);
  if (Math.abs(change) < 0.02) return "flat";
  return (change > 0) === (m.better === "higher") ? "good" : "bad";
}
