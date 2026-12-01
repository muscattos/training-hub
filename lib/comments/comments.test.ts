import { describe, expect, it } from "vitest";
import { commentCountLabel, formatCommentTime, parseCommentBody } from "./comments";

describe("parseCommentBody", () => {
  it("trims and normalises line breaks", () => {
    expect(parseCommentBody("  Dobrý běh!\r\n\r\n\r\n\r\nPříště volněji.  ")).toEqual({ body: "Dobrý běh!\n\nPříště volněji." });
  });
  it("rejects empty or whitespace-only text", () => {
    expect(parseCommentBody("   \n ")).toHaveProperty("error");
    expect(parseCommentBody(null)).toHaveProperty("error");
  });
  it("rejects text over 2000 characters", () => {
    expect(parseCommentBody("a".repeat(2000))).toEqual({ body: "a".repeat(2000) });
    expect(parseCommentBody("a".repeat(2001))).toHaveProperty("error");
  });
});

describe("formatCommentTime", () => {
  it("shows Prague time and hides the current year", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    expect(formatCommentTime("2026-12-01T09:05:00Z", now)).toBe("1. 12. 10:05");
    expect(formatCommentTime("2025-07-01T09:05:00Z", now)).toBe("1. 7. 2025 11:05");
  });
});

describe("commentCountLabel", () => {
  it("uses Czech plural forms", () => {
    expect(commentCountLabel(1)).toBe("1 komentář");
    expect(commentCountLabel(3)).toBe("3 komentáře");
    expect(commentCountLabel(5)).toBe("5 komentářů");
    expect(commentCountLabel(0)).toBe("0 komentářů");
  });
});
