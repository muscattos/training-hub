// TEMPORARY diagnostic (not for merge): what does Garmin's token endpoint answer to a dummy key from this region?
const URL_ = "https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token";

export async function probe(region: string): Promise<Response> {
  const out: Record<string, unknown> = { region, vercelRegion: process.env.VERCEL_REGION, node: process.version };
  for (const [name, headers] of [
    ["node-default", { Authorization: "ApiKey dummy-key-for-diagnostics-0000", Accept: "*/*" }],
    ["with-ua", { Authorization: "ApiKey dummy-key-for-diagnostics-0000", Accept: "*/*", "User-Agent": "curl/8.5.0" }],
    ["no-auth", { Accept: "*/*" }],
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
