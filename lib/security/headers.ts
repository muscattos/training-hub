/**
 * HTTP security headers applied to every response via `headers()` in
 * next.config.ts. Pure data so it can be unit-tested without Next.
 */

export type Header = { key: string; value: string };
export type HeaderRule = { source: string; headers: Header[] };

/**
 * Browser features the app never uses are denied. Features the app does use
 * are allowed for our own origin only:
 * - screen-wake-lock: workout mode keeps the screen on (components/workout/use-wake-lock.ts)
 * - clipboard-write: copying share/invite links (components/settings/*)
 * Geolocation is denied: routes come from FIT files, the browser GPS is not used.
 */
export const PERMISSIONS_POLICY: Record<string, string> = {
  "screen-wake-lock": "(self)",
  "clipboard-write": "(self)",
  camera: "()",
  microphone: "()",
  geolocation: "()",
  payment: "()",
  usb: "()",
  serial: "()",
  hid: "()",
  bluetooth: "()",
  midi: "()",
  accelerometer: "()",
  gyroscope: "()",
  magnetometer: "()",
  "display-capture": "()",
  "xr-spatial-tracking": "()",
  "browsing-topics": "()",
};

export function permissionsPolicy(): string {
  return Object.entries(PERMISSIONS_POLICY)
    .map(([feature, allow]) => `${feature}=${allow}`)
    .join(", ");
}

/**
 * Deliberately minimal CSP: only directives that cannot break Next.js
 * hydration, Leaflet (OSM tiles), uPlot or the service worker. Adding
 * script-src/style-src/connect-src/img-src would require per-request nonces
 * (Next inline scripts) and an allowlist of tile/Supabase hosts - out of scope.
 */
export function contentSecurityPolicy(frameAncestors: "'none'" | "'self'" = "'none'"): string {
  return [
    `frame-ancestors ${frameAncestors}`,
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
  ].join("; ");
}

export function securityHeaders(): HeaderRule[] {
  return [
    {
      source: "/:path*",
      headers: [
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: permissionsPolicy() },
        { key: "Content-Security-Policy", value: contentSecurityPolicy() },
      ],
    },
    // Coach share pages carry the secret token in the URL: never leak it via Referer.
    // Later rules override earlier ones for the same key.
    {
      source: "/s/:path*",
      headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
    },
    // The design page embeds /design/today in same-origin iframes (phone/tablet preview).
    {
      source: "/design/:path*",
      headers: [
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Content-Security-Policy", value: contentSecurityPolicy("'self'") },
      ],
    },
  ];
}
