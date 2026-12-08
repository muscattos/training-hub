/**
 * The service worker the app registers (served by app/sw.js/route.ts).
 *
 * It deliberately caches nothing: every page is per-user and must be fresh, so a stale copy would do
 * more harm than good. Its only job is the moment a page cannot load at all (gym without signal):
 * instead of the browser's "no internet" screen it shows a Czech offline page that reloads itself
 * as soon as the connection is back. Unsaved workout input stays in localStorage meanwhile.
 */

import { TALON_MARK_PATH } from "@/lib/brand";
import { NIGHT_HEX } from "@/lib/design/palette";

const BG = NIGHT_HEX.background;
const CARD = NIGHT_HEX.card;
const BORDER = NIGHT_HEX.border;
const FG = NIGHT_HEX.foreground;
const MUTED = NIGHT_HEX.mutedForeground;
const PRIMARY = NIGHT_HEX.primary;
const PRIMARY_FG = NIGHT_HEX.primaryForeground;

export const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="${BG}"><title>Bez připojení · Talon</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;
background:${BG};color:${FG};font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.card{max-width:420px;width:100%;background:${CARD};border:1px solid ${BORDER};border-radius:8px;padding:24px;text-align:center}
.mark{width:40px;height:40px;margin:0 auto 14px;color:${PRIMARY}}
h1{font-size:19px;margin:0 0 8px;letter-spacing:.01em}p{color:${MUTED};font-size:15px;line-height:1.5;margin:0 0 18px}
button{background:${PRIMARY};color:${PRIMARY_FG};border:0;border-radius:5px;padding:11px 18px;font-weight:600;font-size:15px;min-height:44px}
</style></head><body><div class="card"><svg class="mark" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="${TALON_MARK_PATH}"/></svg>
<h1>Jsi bez připojení</h1>
<p>Talon se načte sám, jakmile bude signál. Rozepsaný trénink zůstal uložený v telefonu a nic se neztratí.</p>
<button onclick="location.reload()">Zkusit znovu</button></div>
<script>addEventListener("online",function(){location.reload()});setInterval(function(){if(navigator.onLine)fetch("/manifest.webmanifest",{cache:"no-store"}).then(function(r){if(r.ok)location.reload()}).catch(function(){})},15000)</script>
</body></html>`;

export const SERVICE_WORKER_JS = `// Talon service worker: offline screen only, no caching (see lib/pwa/service-worker.ts).
const OFFLINE_HTML = ${JSON.stringify(OFFLINE_HTML)};
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => new Response(OFFLINE_HTML, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } })));
});
`;
