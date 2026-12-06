/**
 * Garmin's Personal API token endpoint answers HTTP 500 (empty body) to valid keys from some cloud
 * regions, our Vercel region dub1 (Ireland) included, while the same key works from home and from
 * us-east-1 (seen 2026-12-04..06, also reported at github.com/jaycp30/aws-claude-garmin-mcp/issues/19).
 * So in production every Garmin call goes through our own small route pinned to iad1 (vercel.json),
 * authorised with CRON_SECRET. Everything else stays next to the database in dub1.
 */
import { GARMIN_BASE_URL } from "./client";

export const RELAY_PATH = "/api/cron/garmin-relay";
export const RELAY_REGION = "iad1";
const RELAY_MARK = "x-garmin-relay";

type Env = Record<string, string | undefined>;

/** Base URL of the relay, or null when calls should go straight to Garmin (dev, preview, already in iad1, switched off). */
export function relayBase(env: Env = process.env): string | null {
  if (env.GARMIN_RELAY === "off" || env.VERCEL_ENV !== "production") return null;
  if (env.VERCEL_REGION === RELAY_REGION) return null;
  if (!env.VERCEL_PROJECT_PRODUCTION_URL || !env.CRON_SECRET) return null;
  return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
}

export type RelayRequest = { url: string; method: string; headers: Record<string, string> };

/** Only Garmin URLs, only GET/POST, only the headers we send. Returns null for anything else (no open proxy). */
export function validateRelayRequest(body: unknown): RelayRequest | null {
  if (!body || typeof body !== "object") return null;
  const { url, method, headers } = body as Record<string, unknown>;
  if (typeof url !== "string" || (method !== "GET" && method !== "POST")) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.origin !== GARMIN_BASE_URL) return null;
  const out: Record<string, string> = {};
  if (headers && typeof headers === "object") {
    for (const [k, v] of Object.entries(headers as Record<string, unknown>)) {
      const name = k.toLowerCase();
      if ((name === "authorization" || name === "accept") && typeof v === "string") out[name] = v;
    }
  }
  return { url: u.toString(), method, headers: out };
}

function plainHeaders(h: HeadersInit | undefined): Record<string, string> {
  return Object.fromEntries(new Headers(h ?? {}).entries());
}

/** Drop-in for fetch() in the Garmin client: through the iad1 relay in production, direct otherwise. */
export const garminFetch: typeof fetch = async (input, init) => {
  const base = relayBase();
  if (!base) return fetch(input, init);
  const res = await fetch(base + RELAY_PATH, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.CRON_SECRET}`, "Content-Type": "application/json" },
    body: JSON.stringify({ url: String(input), method: init?.method ?? "GET", headers: plainHeaders(init?.headers) }),
    cache: "no-store",
  });
  // The relay marks its answers; anything else (not deployed yet, auth problem) means: try directly.
  if (!res.headers.get(RELAY_MARK)) {
    console.error(`[garmin] relay unavailable (HTTP ${res.status}), calling Garmin directly`);
    return fetch(input, init);
  }
  return res;
};

export async function relayToGarmin(req: RelayRequest, f: typeof fetch = fetch): Promise<Response> {
  const r = await f(req.url, { method: req.method, headers: req.headers, cache: "no-store" });
  return new Response(r.body, {
    status: r.status,
    headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "cache-control": "no-store", [RELAY_MARK]: "1" },
  });
}
