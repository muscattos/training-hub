import { describe, expect, it } from "vitest";
import { callbackDestination, recoveryErrorMessage, recoveryLink } from "./recovery";

describe("recoveryLink", () => {
  it("points to the callback with token hash and type", () => {
    const url = new URL(recoveryLink("https://talon.example/", "abc+/="));
    expect(url.origin + url.pathname).toBe("https://talon.example/auth/callback");
    expect(url.searchParams.get("token_hash")).toBe("abc+/=");
    expect(url.searchParams.get("type")).toBe("recovery");
  });
});

describe("callbackDestination", () => {
  it("opens Profil for a recovery link, home otherwise", () => {
    expect(callbackDestination("recovery")).toBe("/settings?reset=1");
    expect(callbackDestination("email")).toBe("/");
    expect(callbackDestination(null)).toBe("/");
  });
});

describe("recoveryErrorMessage", () => {
  it("never shows the raw error", () => {
    expect(recoveryErrorMessage({ code: "user_not_found", message: "User not found" })).toBe("Účet s tímto e-mailem neexistuje.");
    expect(recoveryErrorMessage({ status: 429, message: "rate" })).toMatch(/Příliš mnoho/);
    expect(recoveryErrorMessage({ status: 500, message: "db exploded at 10.0.0.1" })).not.toMatch(/exploded/);
  });
});
