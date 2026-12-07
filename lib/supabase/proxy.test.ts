import { describe, expect, it } from "vitest";
import { isPublicPath } from "./proxy";

describe("isPublicPath", () => {
  it("allows login, auth callbacks and share links", () => {
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/signup")).toBe(true);
    expect(isPublicPath("/auth/callback")).toBe(true);
    expect(isPublicPath("/s/abc123")).toBe(true);
    expect(isPublicPath("/api/cron/garmin-sync")).toBe(true);
  });
  it("allows the PWA manifest and app icons", () => {
    expect(isPublicPath("/manifest.webmanifest")).toBe(true);
    expect(isPublicPath("/icon/192")).toBe(true);
    expect(isPublicPath("/apple-icon")).toBe(true);
    expect(isPublicPath("/sw.js")).toBe(true);
  });
  it("allows the plan import template (static, for the coach's link too)", () => {
    expect(isPublicPath("/api/plan/template")).toBe(true);
  });
  it("protects owner pages", () => {
    expect(isPublicPath("/")).toBe(false);
    expect(isPublicPath("/settings")).toBe(false);
    expect(isPublicPath("/login-evil")).toBe(false);
    expect(isPublicPath("/s")).toBe(false);
    expect(isPublicPath("/api/other")).toBe(false);
  });
});
