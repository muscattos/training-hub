import { describe, expect, it } from "vitest";
import { newPasswordError, passwordSignInErrorMessage, passwordUpdateErrorMessage } from "./password";

describe("newPasswordError", () => {
  it("accepts a long enough matching password", () => {
    expect(newPasswordError("tajneheslo1", "tajneheslo1")).toBeNull();
  });
  it("rejects short, padded or mismatched passwords", () => {
    expect(newPasswordError("kratke", "kratke")).toMatch(/aspoň 8/);
    expect(newPasswordError(" tajneheslo", " tajneheslo")).toMatch(/mezerou/);
    expect(newPasswordError("tajneheslo1", "tajneheslo2")).toMatch(/neshodují/);
  });
});

describe("auth error messages", () => {
  it("explains wrong credentials and where to set a password", () => {
    expect(passwordSignInErrorMessage({ code: "invalid_credentials", message: "Invalid login credentials" })).toMatch(
      /Nastavení/,
    );
    expect(passwordSignInErrorMessage({ status: 429, message: "rate" })).toMatch(/Příliš mnoho/);
  });
  it("maps known update errors", () => {
    expect(passwordUpdateErrorMessage({ code: "same_password", message: "x" })).toMatch(/stejné/);
    expect(passwordUpdateErrorMessage({ message: "boom" })).toMatch(/boom/);
  });
});
