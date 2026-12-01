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
export async function probeHealth(token: string, date: string, f: Fetch = fetch): Promise<ProbeResult[]> {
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
