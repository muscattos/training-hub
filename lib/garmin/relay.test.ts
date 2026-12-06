import { describe, expect, it, vi } from "vitest";
import { relayBase, relayToGarmin, validateRelayRequest } from "./relay";

const prod = { VERCEL_ENV: "production", VERCEL_REGION: "dub1", VERCEL_PROJECT_PRODUCTION_URL: "app.example.com", CRON_SECRET: "s".repeat(32) };

describe("relayBase", () => {
  it("uses the production URL in production outside iad1", () => {
    expect(relayBase(prod)).toBe("https://app.example.com");
  });
  it("goes direct in preview/dev, in iad1, without a secret, or when switched off", () => {
    expect(relayBase({ ...prod, VERCEL_ENV: "preview" })).toBeNull();
    expect(relayBase({ ...prod, VERCEL_REGION: "iad1" })).toBeNull();
    expect(relayBase({ ...prod, CRON_SECRET: undefined })).toBeNull();
    expect(relayBase({ ...prod, GARMIN_RELAY: "off" })).toBeNull();
  });
});

describe("validateRelayRequest", () => {
  const url = "https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token";
  it("passes Garmin calls with only the allowed headers", () => {
    expect(validateRelayRequest({ url, method: "POST", headers: { Authorization: "ApiKey K", Accept: "*/*", Cookie: "x" } })).toEqual({
      url,
      method: "POST",
      headers: { authorization: "ApiKey K", accept: "*/*" },
    });
  });
  it("refuses other hosts, methods and junk (no open proxy)", () => {
    expect(validateRelayRequest({ url: "https://evil.example.com/x", method: "GET" })).toBeNull();
    expect(validateRelayRequest({ url: "https://personal.connectapi.garmin.com.evil.com/x", method: "GET" })).toBeNull();
    expect(validateRelayRequest({ url, method: "DELETE" })).toBeNull();
    expect(validateRelayRequest({ url: "not a url", method: "GET" })).toBeNull();
    expect(validateRelayRequest(null)).toBeNull();
  });
});

describe("relayToGarmin", () => {
  it("passes Garmin's status and body through and marks the answer", async () => {
    const f = vi.fn(async () => new Response("tok", { status: 200, headers: { "content-type": "text/plain" } }));
    const r = await relayToGarmin({ url: "https://personal.connectapi.garmin.com/x", method: "POST", headers: {} }, f as unknown as typeof fetch);
    expect(r.status).toBe(200);
    expect(await r.text()).toBe("tok");
    expect(r.headers.get("x-garmin-relay")).toBe("1");
  });
});
