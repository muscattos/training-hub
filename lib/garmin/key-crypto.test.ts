import { describe, expect, it } from "vitest";
import {
  decryptGarminKey,
  decryptionSecrets,
  decryptStoredSecret,
  decryptWithSecrets,
  encryptGarminKey,
  encryptionSecret,
  keyHint,
  normalizePastedKey,
} from "./key-crypto";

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

  describe("legacy secret fallback", () => {
    const NEW = "garmin_dedicated_secret_0123456789";
    const ENV = { GARMIN_KEY_SECRET: NEW, SUPABASE_SECRET_KEY: SECRET };

    it("tries the current secret first, then the Supabase secrets", () => {
      expect(decryptionSecrets(ENV)).toEqual([NEW, SECRET]);
      expect(decryptionSecrets({ ...ENV, SUPABASE_SERVICE_ROLE_KEY: "service_role_0123456789" })).toEqual([NEW, SECRET, "service_role_0123456789"]);
      expect(decryptionSecrets({ SUPABASE_SECRET_KEY: SECRET })).toEqual([SECRET]);
    });

    it("reads a value encrypted with the old Supabase secret and reports it as legacy", () => {
      const blob = encryptGarminKey("my-garmin-key-123456", SECRET);
      expect(decryptWithSecrets(blob, decryptionSecrets(ENV))).toEqual({ plain: "my-garmin-key-123456", legacy: true });
      const res = decryptStoredSecret(blob, "garmin-personal-api-key/v1", ENV);
      expect(res?.plain).toBe("my-garmin-key-123456");
      expect(res?.reencrypted).toBeTruthy();
      // the re-encrypted value is readable with the new secret alone
      expect(decryptGarminKey(res!.reencrypted!, NEW)).toBe("my-garmin-key-123456");
      expect(decryptGarminKey(res!.reencrypted!, SECRET)).toBeNull();
    });

    it("round-trips with the new secret without re-encrypting", () => {
      const blob = encryptGarminKey("my-garmin-key-123456", encryptionSecret(ENV));
      expect(decryptWithSecrets(blob, decryptionSecrets(ENV))).toEqual({ plain: "my-garmin-key-123456", legacy: false });
      expect(decryptStoredSecret(blob, "garmin-personal-api-key/v1", ENV)).toEqual({ plain: "my-garmin-key-123456", reencrypted: null });
    });

    it("returns null when no secret matches", () => {
      const blob = encryptGarminKey("my-garmin-key-123456", "unrelated_secret_0123456789");
      expect(decryptWithSecrets(blob, decryptionSecrets(ENV))).toBeNull();
      expect(decryptStoredSecret(blob, "garmin-personal-api-key/v1", ENV)).toBeNull();
      expect(decryptStoredSecret("garbage", "garmin-personal-api-key/v1", ENV)).toBeNull();
    });

    it("keeps purposes separate across fallbacks", () => {
      const blob = encryptGarminKey("https://example.com/cal.ics", SECRET, "work-calendar-url/v1");
      expect(decryptStoredSecret(blob, "garmin-personal-api-key/v1", ENV)).toBeNull();
      expect(decryptStoredSecret(blob, "work-calendar-url/v1", ENV)?.plain).toBe("https://example.com/cal.ics");
    });
  });
});
