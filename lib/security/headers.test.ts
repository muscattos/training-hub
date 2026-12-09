import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, permissionsPolicy, securityHeaders } from "./headers";

function headerMap(source: string): Record<string, string> {
  const rule = securityHeaders().find((r) => r.source === source);
  if (!rule) throw new Error(`no rule for ${source}`);
  return Object.fromEntries(rule.headers.map((h) => [h.key, h.value]));
}

describe("securityHeaders", () => {
  it("sets baseline headers on all routes", () => {
    const h = headerMap("/:path*");
    expect(h["Strict-Transport-Security"]).toBe("max-age=63072000; includeSubDomains");
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["Permissions-Policy"]).toBe(permissionsPolicy());
    expect(h["Content-Security-Policy"]).toBe(contentSecurityPolicy());
  });

  it("uses no-referrer on coach share pages, after the global rule", () => {
    const rules = securityHeaders();
    const globalIdx = rules.findIndex((r) => r.source === "/:path*");
    const shareIdx = rules.findIndex((r) => r.source === "/s/:path*");
    expect(shareIdx).toBeGreaterThan(globalIdx);
    expect(headerMap("/s/:path*")["Referrer-Policy"]).toBe("no-referrer");
  });

  it("allows same-origin framing only for the design preview", () => {
    const h = headerMap("/design/:path*");
    expect(h["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(h["Content-Security-Policy"]).toContain("frame-ancestors 'self'");
  });
});

describe("permissionsPolicy", () => {
  const policy = permissionsPolicy();

  it("keeps features the app uses", () => {
    expect(policy).toContain("screen-wake-lock=(self)");
    expect(policy).toContain("clipboard-write=(self)");
  });

  it("denies unused sensitive features", () => {
    for (const f of ["camera", "microphone", "payment", "usb", "geolocation"]) {
      expect(policy).toContain(`${f}=()`);
    }
  });

  it("never denies wake lock or clipboard", () => {
    expect(policy).not.toContain("screen-wake-lock=()");
    expect(policy).not.toContain("clipboard-write=()");
  });
});

describe("contentSecurityPolicy", () => {
  it("contains only the safe directives", () => {
    const csp = contentSecurityPolicy();
    expect(csp).toBe("frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'");
    expect(csp).not.toMatch(/script-src|style-src|connect-src|default-src/);
  });
});
