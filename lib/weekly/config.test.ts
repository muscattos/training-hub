import { describe, expect, it } from "vitest";
import { appUrlFromEnv, summaryWeek } from "./config";

describe("summaryWeek", () => {
  it("defaults to last week", () => {
    expect(summaryWeek(null, "2026-12-07")).toBe("2026-11-30");
  });
  it("accepts any day of the wanted week and returns its Monday", () => {
    expect(summaryWeek("2026-12-03", "2026-12-07")).toBe("2026-11-30");
    expect(summaryWeek("2026-12-07", "2026-12-07")).toBe("2026-12-07");
  });
  it("ignores a malformed date", () => {
    expect(summaryWeek("tomorrow", "2026-12-07")).toBe("2026-11-30");
    expect(summaryWeek("2026-13-40", "2026-12-07")).toBe("2026-11-30");
  });
});

describe("appUrlFromEnv", () => {
  it("uses the production domain in production", () => {
    expect(appUrlFromEnv("https://x.vercel.app", { VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "hub.example" })).toBe("https://hub.example");
  });
  it("uses the request origin elsewhere", () => {
    expect(appUrlFromEnv("http://localhost:3000", { VERCEL_ENV: "preview", VERCEL_PROJECT_PRODUCTION_URL: "hub.example" })).toBe("http://localhost:3000");
  });
});
