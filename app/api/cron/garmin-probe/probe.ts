// TEMPORARY diagnostic (not for merge): what does Garmin's token endpoint answer to a dummy key from this region?
const URL_ = "https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token";

export async function probe(region: string): Promise<Response> {
  const out: Record<string, unknown> = { region, vercelRegion: process.env.VERCEL_REGION, node: process.version };
  for (const [name, headers] of [
    ["node-default", { Authorization: "ApiKey dummy-key-for-diagnostics-0000", Accept: "*/*" }],
    ["with-ua", { Authorization: "ApiKey dummy-key-for-diagnostics-0000", Accept: "*/*", "User-Agent": "curl/8.5.0" }],
    ["no-auth", { Accept: "*/*" }],
    ["uuid", { Authorization: "ApiKey 3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c", Accept: "*/*" }],
    ["hex64", { Authorization: "ApiKey " + "a1".repeat(32), Accept: "*/*" }],
    ["b64-long", { Authorization: "ApiKey " + "QWxhZGRpbjpvcGVuIHNlc2FtZQ".repeat(4), Accept: "*/*" }],
    ["jwt-like", { Authorization: "ApiKey eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.c2lnbmF0dXJlLXNpZ25hdHVyZQ", Accept: "*/*" }],
  ] as const) {
    try {
      const r = await fetch(URL_, { method: "POST", headers, cache: "no-store" });
      const text = await r.text();
      out[name] = { status: r.status, server: r.headers.get("server"), cfRay: r.headers.get("cf-ray"), body: text.slice(0, 300) };
    } catch (e) {
      out[name] = { error: String(e), cause: String((e as { cause?: unknown }).cause) };
    }
  }
  return Response.json(out);
}
