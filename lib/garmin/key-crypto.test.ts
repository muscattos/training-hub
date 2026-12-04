import { describe, expect, it } from "vitest";
import { decryptGarminKey, encryptGarminKey, encryptionSecret, keyHint, normalizePastedKey } from "./key-crypto";

const SECRET = "sb_secret_0123456789abcdefghij";

describe("Garmin key encryption", () => {
  it("round-trips and never stores the key in plain text", () => {
    const blob = encryptGarminKey("my-garmin-key-123456", SECRET);
    expect(blob.startsWith("v1:")).toBe(true);
    expect(blob).not.toContain("my-garmin-key");
    expect(decryptGarminKey(blob, SECRET)).toBe("my-garmin-key-123456");
  });

  it("uses a fresh IV, so the same key encrypts differently", () => {
    expect(encryptGarminKey("same-key-1234567890", SECRET)).not.toBe(encryptGarminKey("same-key-1234567890", SECRET));
  });

  it("returns null for another secret or a tampered blob", () => {
    const blob = encryptGarminKey("my-garmin-key-123456", SECRET);
    expect(decryptGarminKey(blob, "another-secret-0123456789")).toBeNull();
    const parts = blob.split(":");
    parts[3] = Buffer.from("tampered").toString("base64");
    expect(decryptGarminKey(parts.join(":"), SECRET)).toBeNull();
    expect(decryptGarminKey("garbage", SECRET)).toBeNull();
  });

  it("prefers GARMIN_KEY_SECRET, then the Supabase secret", () => {
    expect(encryptionSecret({ GARMIN_KEY_SECRET: "x".repeat(20), SUPABASE_SECRET_KEY: "y".repeat(20) })).toBe("x".repeat(20));
    expect(encryptionSecret({ SUPABASE_SECRET_KEY: "y".repeat(20) })).toBe("y".repeat(20));
    expect(() => encryptionSecret({})).toThrow();
  });

  it("cleans pasted keys and shows a hint", () => {
    expect(normalizePastedKey("  abcd efgh\n ijkl mnop  ")).toBe("abcdefghijklmnop");
    expect(normalizePastedKey("short")).toBeNull();
    expect(keyHint("abcdefghijklmnop")).toBe("mnop");
  });
});
