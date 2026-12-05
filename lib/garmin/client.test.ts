import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  activityListUrl,
  downloadActivityFit,
  extractAccessToken,
  fitFromDownload,
  getAccessToken,
  isFit,
  listActivities,
} from "./client";

const res = (body: BodyInit, status = 200) => new Response(body, { status });

describe("extractAccessToken", () => {
  it("reads common OAuth2 field names", () => {
    expect(extractAccessToken({ access_token: "a" })).toBe("a");
    expect(extractAccessToken({ accessToken: "b" })).toBe("b");
    expect(extractAccessToken({ foo: "c" })).toBeNull();
  });
});

describe("getAccessToken", () => {
  it("sends the key as 'ApiKey' to the documented endpoint", async () => {
    const f = vi.fn(async () => res(JSON.stringify({ access_token: "tok" })));
    await expect(getAccessToken("KEY", f as unknown as typeof fetch)).resolves.toBe("tok");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ Authorization: "ApiKey KEY", Accept: "*/*" });
  });
  it("accepts the plain-text JWT the token endpoint returns", async () => {
    const jwt = "eyJhbGciOiJSUzI1NiJ9.eyJleHAiOjE3OTY2MDAwMDB9.c2lnbmF0dXJl";
    const f = async () => res(`${jwt}\n`);
    await expect(getAccessToken("KEY", f as unknown as typeof fetch)).resolves.toBe(jwt);
  });
  it("explains an unexpected response without leaking values", async () => {
    const f = async () => res(JSON.stringify({ jwt: "secret" }));
    await expect(getAccessToken("KEY", f as unknown as typeof fetch)).rejects.toThrow("jwt");
    await expect(getAccessToken("KEY", f as unknown as typeof fetch)).rejects.not.toThrow("secret");
  });
  it("reports a rejected key", async () => {
    const f = async () => res("nope", 401);
    await expect(getAccessToken("KEY", f as unknown as typeof fetch)).rejects.toThrow("HTTP 401");
  });
  it("retries a 5xx once and succeeds when Garmin recovers", async () => {
    const f = vi.fn().mockResolvedValueOnce(res("", 500)).mockResolvedValueOnce(res(JSON.stringify({ access_token: "tok" })));
    await expect(getAccessToken("KEY", f as unknown as typeof fetch, 0)).resolves.toBe("tok");
    expect(f).toHaveBeenCalledTimes(2);
  });
  it("explains a repeated 500 and quotes Garmin's short reason", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const f = vi.fn(async () => res(JSON.stringify({ error: "Internal error", status: 500 }), 500));
    const p = getAccessToken("KEY", f as unknown as typeof fetch, 0);
    await expect(p).rejects.toThrow("HTTP 500");
    await expect(getAccessToken("KEY", f as unknown as typeof fetch, 0)).rejects.toThrow("„Internal error“");
    await expect(getAccessToken("KEY", f as unknown as typeof fetch, 0)).rejects.toThrow("vytvoř nový");
    expect(f).toHaveBeenCalledTimes(6);
  });
  it("does not retry a 401", async () => {
    const f = vi.fn(async () => res("", 401));
    await expect(getAccessToken("KEY", f as unknown as typeof fetch, 0)).rejects.toThrow("nezná");
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe("listActivities", () => {
  it("builds the documented query and keeps valid rows", async () => {
    expect(activityListUrl({ startDate: "2026-11-01", limit: 20 })).toBe(
      "https://personal.connectapi.garmin.com/activitylist-service/activities/search/activities?start=0&limit=20&sortOrder=asc&startDate=2026-11-01",
    );
    const f = vi.fn(async () => res(JSON.stringify([{ activityId: 1 }, { foo: 2 }])));
    const list = await listActivities("tok", {}, f as unknown as typeof fetch);
    expect(list).toEqual([{ activityId: 1 }]);
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });
});

const fixture = "fixtures/10570347867_ACTIVITY.fit";
describe("FIT download", () => {
  it.runIf(existsSync(fixture))("accepts a bare FIT file", async () => {
    const fit = new Uint8Array(readFileSync(fixture));
    expect(isFit(fit)).toBe(true);
    expect(fitFromDownload(fit)).toBe(fit);
    const f = async () => res(fit);
    const out = await downloadActivityFit("tok", 10570347867, f as unknown as typeof fetch);
    expect(out.length).toBe(fit.length);
  });
  it("rejects other content", () => {
    expect(() => fitFromDownload(new Uint8Array(50))).toThrow("není FIT ani ZIP");
  });
});
