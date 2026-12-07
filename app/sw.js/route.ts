import { SERVICE_WORKER_JS } from "@/lib/pwa/service-worker";

/** The service worker script, at the site root so it may control every page. Never cached by the browser. */
export function GET() {
  return new Response(SERVICE_WORKER_JS, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Content-Security-Policy": "default-src 'self'; script-src 'self'",
    },
  });
}
