/**
 * The service worker the app registers (served by app/sw.js/route.ts).
 *
 * It deliberately caches nothing: every page is per-user and must be fresh, so a stale copy would do
 * more harm than good. Its only job is the moment a page cannot load at all (gym without signal):
 * instead of the browser's "no internet" screen it shows a Czech offline page that reloads itself
 * as soon as the connection is back. Unsaved workout input stays in localStorage meanwhile.
 */

const BG = "#090c12";
const CARD = "#12161e";
const BORDER = "#262b33";
const FG = "#f3f5f8";
const MUTED = "#979fab";
const PRIMARY = "#b4f24e";
const PRIMARY_FG = "#11190a";

export const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="${BG}"><title>Bez připojení · Training Hub</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;
background:${BG};color:${FG};font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.card{max-width:420px;width:100%;background:${CARD};border:1px solid ${BORDER};border-radius:16px;padding:24px;text-align:center}
.dot{width:48px;height:48px;margin:0 auto 12px;border-radius:999px;background:rgba(245,158,11,.15);color:#f59e0b;
display:flex;align-items:center;justify-content:center;font-size:22px}
h1{font-size:18px;margin:0 0 8px}p{color:${MUTED};font-size:14px;line-height:1.5;margin:0 0 16px}
button{background:${PRIMARY};color:${PRIMARY_FG};border:0;border-radius:8px;padding:10px 16px;font-weight:600;font-size:14px}
</style></head><body><div class="card"><div class="dot">&#x26A0;</div>
<h1>Jsi bez připojení</h1>
<p>Training Hub se načte sám, jakmile bude signál. Rozepsaný trénink zůstal uložený v telefonu a nic se neztratí.</p>
<button onclick="location.reload()">Zkusit znovu</button></div>
<script>addEventListener("online",function(){location.reload()});setInterval(function(){if(navigator.onLine)fetch("/manifest.webmanifest",{cache:"no-store"}).then(function(r){if(r.ok)location.reload()}).catch(function(){})},15000)</script>
</body></html>`;

export const SERVICE_WORKER_JS = `// Training Hub service worker: offline screen only, no caching (see lib/pwa/service-worker.ts).
const OFFLINE_HTML = ${JSON.stringify(OFFLINE_HTML)};
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => new Response(OFFLINE_HTML, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } })));
});
`;
