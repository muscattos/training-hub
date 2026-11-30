import { describe, expect, it } from "vitest";
import { vi } from "vitest";
vi.mock("server-only", () => ({}));
import { generateShareToken } from "./generate";
import { isShareTokenFormat, parsePrivacyZone } from "./token";

describe("share token", () => {
  it("generates 43-char url-safe tokens that pass the format check", () => {
    const a = generateShareToken();
    expect(a).toHaveLength(43);
    expect(isShareTokenFormat(a)).toBe(true);
    expect(generateShareToken()).not.toBe(a);
  });
  it("rejects bad formats", () => {
    expect(isShareTokenFormat("short")).toBe(false);
    expect(isShareTokenFormat("a".repeat(40) + "/..")).toBe(false);
    expect(isShareTokenFormat(undefined)).toBe(false);
  });
  it("parses the privacy zone", () => {
    expect(parsePrivacyZone(null)).toBe(300);
    expect(parsePrivacyZone("500")).toBe(500);
    expect(parsePrivacyZone("0")).toBe(0);
    expect(parsePrivacyZone("6000")).toBeNull();
    expect(parsePrivacyZone("-5")).toBeNull();
    expect(parsePrivacyZone("abc")).toBeNull();
  });
});
