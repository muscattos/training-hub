/**
 * Garmin health (wellness) endpoints of the Personal API.
 *
 * Paths and query parameters are taken from Garmin's official client
 * (github.com/garmin/connect-personal-api-python, src/garmin_personal_api/client.py).
 * The response FORMAT is not documented there, so for now we only fetch and
 * describe it (field names and types, never values) before mapping anything.
 */
import { addDays } from "@/lib/calendar/dates";
import { authedGet, GARMIN_BASE_URL } from "./client";
import { garminFetch } from "./relay";

type Fetch = typeof fetch;

export type HealthEndpoint = { key: string; label: string; path: (date: string) => string };

export const HEALTH_ENDPOINTS: HealthEndpoint[] = [
  { key: "sleep", label: "Spánek (den)", path: (d) => `/sleep-service/sleep/dailySleep?date=${d}` },
  {
    key: "sleep_summaries",
    label: "Spánek (souhrny)",
    path: (d) => `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${addDays(d, -1)}&endDate=${d}`,
  },
  {
    key: "daily_summaries",
    label: "Denní souhrn",
    path: (d) => `/usersummary-service/v2/dailysummaries?startDate=${d}&endDate=${d}`,
  },
  { key: "heart_rate", label: "Tep během dne", path: (d) => `/wellness-service/wellness/dailyHeartRate?date=${d}` },
  { key: "hrv", label: "HRV (den)", path: (d) => `/hrv-service/hrv/${d}` },
  { key: "hrv_summaries", label: "HRV (souhrny)", path: (d) => `/hrv-service/hrv/daily/${addDays(d, -6)}/${d}` },
  {
    key: "body_battery",
    label: "Body Battery",
    path: (d) => `/wellness-service/wellness/bodyBattery/reports/daily?startDate=${d}&endDate=${d}`,
  },
  { key: "stress", label: "Stres", path: (d) => `/usersummary-service/stats/stress/daily/${d}/${d}` },
  { key: "weight", label: "Váha", path: (d) => `/weight-service/weight/range/${addDays(d, -6)}/${d}?includeAll=true` },
];

/**
 * Field names and value types of a JSON body, as indented lines (no values).
 * Arrays show their length and the shape of the first item. Long series are cut.
 */
export function shapeTree(body: unknown, depth = 0, maxDepth = 4, name = ""): string[] {
  const pad = "  ".repeat(depth);
  const label = name ? `${name}: ` : "";
  if (body === null) return [`${pad}${label}null`];
  if (Array.isArray(body)) {
    const head = `${pad}${label}array[${body.length}]`;
    if (body.length === 0 || depth >= maxDepth) return [head];
    return [head, ...shapeTree(body[0], depth + 1, maxDepth, "[0]")];
  }
  if (typeof body === "object") {
    const keys = Object.keys(body as object);
    const head = `${pad}${label}{${keys.length === 0 ? "}" : ""}`;
    if (keys.length === 0) return [head];
    if (depth >= maxDepth) return [`${pad}${label}{…${keys.length} polí}`];
    const lines = [head];
    for (const k of keys.slice(0, 80)) lines.push(...shapeTree((body as Record<string, unknown>)[k], depth + 1, maxDepth, k));
    if (keys.length > 80) lines.push(`${pad}  …a dalších ${keys.length - 80}`);
    return lines;
  }
  return [`${pad}${label}${typeof body}`];
}

export type ProbeResult = { key: string; label: string; status: number | "error"; shape: string[] };

/** Call every health endpoint for one date and describe what came back. Never throws per endpoint. */
export async function probeHealth(token: string, date: string, f: Fetch = garminFetch): Promise<ProbeResult[]> {
  return Promise.all(
    HEALTH_ENDPOINTS.map(async (e): Promise<ProbeResult> => {
      try {
        const res = await authedGet(GARMIN_BASE_URL + e.path(date), token, f);
        const text = await res.text();
        let body: unknown = null;
        try {
          body = text ? JSON.parse(text) : null;
        } catch {
          return { key: e.key, label: e.label, status: res.status, shape: [`ne-JSON odpověď (${text.length} znaků)`] };
        }
        return { key: e.key, label: e.label, status: res.status, shape: shapeTree(body) };
      } catch (err) {
        const status = (err as { status?: number }).status;
        return { key: e.key, label: e.label, status: status ?? "error", shape: [err instanceof Error ? err.message : "chyba"] };
      }
    }),
  );
}

// ---------------------------------------------------------------------------
// Daily health rows. Field names below were read from real responses of the
// range endpoints (Settings probe, 2026-12-01). Anything missing stays null.
// ---------------------------------------------------------------------------

export type DailyHealth = {
  date: string;
  resting_hr: number | null;
  hrv_ms: number | null;
  hrv_weekly_ms: number | null;
  hrv_status: string | null;
  sleep_s: number | null;
  sleep_score: number | null;
  sleep_deep_s: number | null;
  sleep_light_s: number | null;
  sleep_rem_s: number | null;
  sleep_awake_s: number | null;
  sleep_start: string | null;
  sleep_end: string | null;
  respiration_avg: number | null;
  body_battery: number | null;
  body_battery_charged: number | null;
  stress: number | null;
  weight_kg: number | null;
};

export const HEALTH_RANGE_DAYS = 7;

export const healthRangePaths = (from: string, to: string) => ({
  sleep: `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${from}&endDate=${to}`,
  hrv: `/hrv-service/hrv/daily/${from}/${to}`,
  summaries: `/usersummary-service/v2/dailysummaries?startDate=${from}&endDate=${to}`,
  weight: `/weight-service/weight/range/${from}/${to}?includeAll=true`,
});

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
/** A finite number, or null. Garmin uses negative numbers for "no data" in levels and values. */
const num = (v: unknown, { allowNegative = false } = {}): number | null =>
  typeof v === "number" && Number.isFinite(v) && (allowNegative || v >= 0) ? v : null;
const int = (v: unknown) => {
  const n = num(v);
  return n == null ? null : Math.round(n);
};
const str = (v: unknown) => (typeof v === "string" && v ? v : null);
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const isoFromMs = (v: unknown) => {
  const n = num(v);
  return n == null || n < 1e11 ? null : new Date(n).toISOString();
};

/** Garmin stores weight in grams (e.g. 78200); accept kilograms too, just in case. */
export function weightKg(v: unknown): number | null {
  const n = num(v);
  if (n == null || n === 0) return null;
  const kg = n > 1000 ? n / 1000 : n;
  return kg >= 25 && kg <= 300 ? Math.round(kg * 10) / 10 : null;
}

function empty(date: string): DailyHealth {
  return {
    date,
    resting_hr: null,
    hrv_ms: null,
    hrv_weekly_ms: null,
    hrv_status: null,
    sleep_s: null,
    sleep_score: null,
    sleep_deep_s: null,
    sleep_light_s: null,
    sleep_rem_s: null,
    sleep_awake_s: null,
    sleep_start: null,
    sleep_end: null,
    respiration_avg: null,
    body_battery: null,
    body_battery_charged: null,
    stress: null,
    weight_kg: null,
  };
}

/**
 * Merge the four range responses into one row per calendar day in [from, to].
 * Sleep belongs to the day it ended (Garmin's calendarDate), which is the morning of the check-in.
 */
export function parseHealthRange(
  from: string,
  to: string,
  bodies: { sleep?: unknown; hrv?: unknown; summaries?: unknown; weight?: unknown },
): DailyHealth[] {
  const rows = new Map<string, DailyHealth>();
  const row = (d: string | null) => {
    if (!d || d < from || d > to) return null;
    if (!rows.has(d)) rows.set(d, empty(d));
    return rows.get(d)!;
  };

  for (const s of arr(bodies.sleep)) {
    const o = obj(s);
    const r = o && row(day(o.calendarDate));
    if (!o || !r) continue;
    r.sleep_s = int(o.sleepTimeSeconds) || null;
    r.sleep_deep_s = int(o.deepSleepSeconds);
    r.sleep_light_s = int(o.lightSleepSeconds);
    r.sleep_rem_s = int(o.remSleepSeconds);
    r.sleep_awake_s = int(o.awakeSleepSeconds);
    r.sleep_start = isoFromMs(o.sleepStartTimestampGMT);
    r.sleep_end = isoFromMs(o.sleepEndTimestampGMT);
    r.respiration_avg = num(o.averageRespirationValue);
    r.sleep_score = int(obj(obj(o.sleepScores)?.overall)?.value);
  }

  for (const h of arr(obj(bodies.hrv)?.hrvSummaries)) {
    const o = obj(h);
    const r = o && row(day(o.calendarDate));
    if (!o || !r) continue;
    r.hrv_ms = num(o.lastNightAvg) || null;
    r.hrv_weekly_ms = num(o.weeklyAvg) || null;
    r.hrv_status = str(o.status);
  }

  for (const d of arr(obj(bodies.summaries)?.data)) {
    const o = obj(d);
    const r = o && row(day(o.calendarDate));
    if (!o || !r) continue;
    r.resting_hr = int(obj(o.heartRate)?.restingValue) || null;
    const bb = obj(o.bodyBattery);
    r.body_battery = int(bb?.maxValue);
    r.body_battery_charged = int(bb?.chargedValue);
    r.stress = int(obj(o.stress)?.avgLevel);
  }

  // Only previousDateWeight has a confirmed shape so far (calendarDate + weight).
  const prev = obj(obj(bodies.weight)?.previousDateWeight);
  if (prev) {
    const r = row(day(prev.calendarDate));
    if (r) r.weight_kg = weightKg(prev.weight);
  }

  return [...rows.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Fetch and parse health data for [from, to] (at most HEALTH_RANGE_DAYS days). A failed source just leaves its fields null. */
export async function fetchHealthRange(token: string, from: string, to: string, f: Fetch = garminFetch): Promise<DailyHealth[]> {
  const paths = healthRangePaths(from, to);
  const entries = await Promise.all(
    Object.entries(paths).map(async ([k, p]) => {
      try {
        const res = await authedGet(GARMIN_BASE_URL + p, token, f);
        const text = await res.text();
        return [k, text ? JSON.parse(text) : null] as const;
      } catch {
        return [k, null] as const;
      }
    }),
  );
  return parseHealthRange(from, to, Object.fromEntries(entries));
}
