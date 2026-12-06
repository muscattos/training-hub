/**
 * Garmin Connect Personal API client. Server only: the API key and tokens never reach the browser.
 *
 * Verified in the official docs (developer.garmin.com/gc-developer-program/personal/, 2026-11-30):
 *  - token:    POST /personalapitoken-service/personal-api/personal-api-key/token, header "Authorization: ApiKey <key>",
 *              returns an OAuth2 access token valid 24 h, no refresh token
 *  - list:     GET /activitylist-service/activities/search/activities?start&limit&startDate&endDate&sortOrder
 *  - FIT file: GET /download-service/files/activity/{activityId}, application/x-zip-compressed
 * NOT stated in the docs: the JSON field holding the token and how data calls send it.
 * We read the common OAuth2 field names and send "Authorization: Bearer <token>" (the OAuth2
 * standard); `testConnection` reports exactly what the API answered so this can be confirmed.
 */
import { isZip, unzip } from "@/lib/zip/unzip";
import { garminFetch } from "./relay";

export const GARMIN_BASE_URL = "https://personal.connectapi.garmin.com";
const TOKEN_PATH = "/personalapitoken-service/personal-api/personal-api-key/token";
const LIST_PATH = "/activitylist-service/activities/search/activities";
const DOWNLOAD_PATH = "/download-service/files/activity/";

type Fetch = typeof fetch;

export class GarminApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "GarminApiError";
  }
}

/** Find the access token in the token response without assuming one exact field name. */
export function extractAccessToken(body: unknown): string | null {
  if (typeof body === "string" && body.trim().length > 20 && !body.trim().startsWith("{")) return body.trim();
  if (!body || typeof body !== "object") return null;
  const o = body as Record<string, unknown>;
  for (const k of ["access_token", "accessToken", "token"]) {
    if (typeof o[k] === "string" && (o[k] as string).length > 0) return o[k] as string;
  }
  return null;
}

/** Field names only (never values) – safe to show in logs and the UI. */
export function describeShape(body: unknown): string {
  if (body === null || body === undefined) return "prázdná odpověď";
  if (typeof body !== "object") return typeof body;
  return `objekt s poli: ${Object.keys(body as object).join(", ") || "žádná"}`;
}

/** Short reason from an error body like {"error":"...","status":500}; never the whole body. */
export function garminErrorReason(text: string): string | null {
  try {
    const o = JSON.parse(text) as Record<string, unknown>;
    for (const k of ["error", "message", "errorMessage"]) {
      const v = o?.[k];
      if (typeof v === "string" && v.trim()) return v.trim().slice(0, 120);
    }
  } catch {
    // not JSON
  }
  return null;
}

/** What the user should do for a status from the token endpoint. */
export function tokenErrorMessage(status: number, reason: string | null): string {
  const detail = reason ? ` Garmin: „${reason}“.` : "";
  if (status === 401 || status === 403)
    return `Garmin klíč nezná (HTTP ${status}). Zkopíruj ho znovu celý z Garmin Connect.${detail}`;
  if (status >= 500)
    return (
      `Garmin odmítl klíč (HTTP ${status}). Garmin takhle odpovídá hlavně tehdy, když klíč zná, ale už neplatí ` +
      `(smazaný, nahrazený novým nebo vypršelý). V Garmin Connect zkontroluj stav klíče, případně vytvoř nový a vlož ho sem.${detail}`
    );
  return `Garmin odmítl klíč (HTTP ${status}).${detail}`;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function getAccessToken(apiKey: string, f: Fetch = garminFetch, retryDelayMs = 1500): Promise<string> {
  const request = () =>
    f(GARMIN_BASE_URL + TOKEN_PATH, {
      method: "POST",
      // Official client (github.com/garmin/connect-personal-api-python) sends Accept */*; the body is a plain-text JWT.
      headers: { Authorization: `ApiKey ${apiKey}`, Accept: "*/*" },
      cache: "no-store",
    });
  let res = await request();
  // A 5xx may be a passing outage on Garmin's side: try once more before calling the key bad.
  if (res.status >= 500) {
    await res.text().catch(() => "");
    await sleep(retryDelayMs);
    res = await request();
  }
  const text = await res.text();
  if (!res.ok) {
    // Server log only (Vercel runtime logs): status and the start of Garmin's answer, never the key.
    console.error(`[garmin] token endpoint HTTP ${res.status}: ${text.slice(0, 300)}`);
    throw new GarminApiError(tokenErrorMessage(res.status, garminErrorReason(text)), res.status);
  }
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    // plain-text token
  }
  const token = extractAccessToken(body);
  if (!token) throw new GarminApiError(`Odpověď na token nemá očekávaný tvar (${describeShape(body)}).`);
  return token;
}

/** Subset of SummarizedActivityDTO we use. */
export type GarminActivitySummary = {
  activityId: number;
  activityName?: string | null;
  startTimeGMT?: string | null;
  startTimeLocal?: string | null;
};

export function activityListUrl(opts: { startDate?: string; endDate?: string; start?: number; limit?: number }): string {
  const q = new URLSearchParams();
  q.set("start", String(opts.start ?? 0));
  q.set("limit", String(opts.limit ?? 50));
  q.set("sortOrder", "asc");
  if (opts.startDate) q.set("startDate", opts.startDate);
  if (opts.endDate) q.set("endDate", opts.endDate);
  return `${GARMIN_BASE_URL}${LIST_PATH}?${q.toString()}`;
}

export async function authedGet(url: string, token: string, f: Fetch, accept = "application/json"): Promise<Response> {
  const res = await f(url, { headers: { Authorization: `Bearer ${token}`, Accept: accept }, cache: "no-store" });
  if (!res.ok) throw new GarminApiError(`Garmin API vrátilo HTTP ${res.status}.`, res.status);
  return res;
}

export async function listActivities(
  token: string,
  opts: { startDate?: string; endDate?: string; start?: number; limit?: number },
  f: Fetch = garminFetch,
): Promise<GarminActivitySummary[]> {
  const res = await authedGet(activityListUrl(opts), token, f);
  const body = (await res.json()) as unknown;
  if (!Array.isArray(body)) throw new GarminApiError(`Seznam aktivit nemá očekávaný tvar (${describeShape(body)}).`);
  return body.filter((a): a is GarminActivitySummary => typeof a?.activityId === "number");
}

const FIT_SIGNATURE = [0x2e, 0x46, 0x49, 0x54]; // ".FIT" at byte 8 of every FIT file

export function isFit(bytes: Uint8Array): boolean {
  return bytes.length > 12 && FIT_SIGNATURE.every((b, i) => bytes[8 + i] === b);
}

/** Take the FIT out of Garmin's download (zip with the original file, or a bare FIT). */
export function fitFromDownload(bytes: Uint8Array): Uint8Array {
  if (isFit(bytes)) return bytes;
  if (isZip(bytes)) {
    const fit = unzip(bytes).find((e) => e.name.toLowerCase().endsWith(".fit") || isFit(e.data));
    if (fit) return fit.data;
    throw new GarminApiError("Stažený archiv neobsahuje FIT soubor.");
  }
  throw new GarminApiError("Stažený soubor není FIT ani ZIP.");
}

export async function downloadActivityFit(token: string, activityId: number, f: Fetch = garminFetch): Promise<Uint8Array> {
  const res = await authedGet(`${GARMIN_BASE_URL}${DOWNLOAD_PATH}${activityId}`, token, f, "application/zip, application/x-zip-compressed, application/octet-stream");
  return fitFromDownload(new Uint8Array(await res.arrayBuffer()));
}
