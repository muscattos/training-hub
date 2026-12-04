import { describe, expect, it } from "vitest";
import { formatInviteCode, generateInviteCode, normalizeInviteCode, parseDisplayName, parseSignupForm, signupErrorMessage } from "./invite";

const form = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });

describe("invite codes", () => {
  it("generates 10 unambiguous characters", () => {
    let seed = 0;
    const code = generateInviteCode((n) => Uint8Array.from({ length: n }, () => (seed = (seed * 97 + 13) % 256)));
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{10}$/);
  });

  it("skips biased bytes (≥ 248) instead of wrapping", () => {
    const code = generateInviteCode((n) => Uint8Array.from({ length: n }, (_, i) => (i % 2 ? 255 : 0)));
    expect(code).toBe("AAAAAAAAAA");
  });

  it("normalizes and formats", () => {
    expect(normalizeInviteCode(" abcde-fghjk ")).toBe("ABCDEFGHJK");
    expect(formatInviteCode("ABCDEFGHJK")).toBe("ABCDE-FGHJK");
  });
});

describe("parseSignupForm", () => {
  const ok = { code: "abcde-fghjk", name: "  Tomáš   Novák ", email: " Tomas@Example.cz ", password: "dlouheheslo", confirm: "dlouheheslo" };

  it("cleans valid input", () => {
    expect(parseSignupForm(form(ok))).toEqual({
      ok: true,
      value: { code: "ABCDEFGHJK", name: "Tomáš Novák", email: "tomas@example.cz", password: "dlouheheslo" },
    });
  });

  it("reports each bad field", () => {
    const r = parseSignupForm(form({ code: "x", name: "T", email: "nope", password: "short", confirm: "short" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["code", "email", "name", "password"]);
  });

  it("needs matching passwords", () => {
    const r = parseSignupForm(form({ ...ok, confirm: "jineheslo1" }));
    expect(r.ok).toBe(false);
  });
});

describe("parseDisplayName / signupErrorMessage", () => {
  it("accepts 2–40 characters", () => {
    expect(parseDisplayName("  Jakub ")).toBe("Jakub");
    expect(parseDisplayName("J")).toBeNull();
    expect(parseDisplayName("x".repeat(41))).toBeNull();
  });

  it("explains an existing e-mail", () => {
    expect(signupErrorMessage({ code: "email_exists", message: "" })).toMatch(/už existuje/);
    expect(signupErrorMessage({ message: "A user with this email address has already been registered" })).toMatch(/už existuje/);
  });
});
