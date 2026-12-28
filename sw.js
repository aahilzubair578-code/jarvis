const CACHE = "jarvis-chat-v41";
const FILES = ["./", "index.html", "app.js", "alarm.js", "piano.js", "sheet.js", "music.js", "games.js", "hud.js", "shots.js", "apps.js", "fx.js", "wide.js", "manifest.webmanifest", "icon-180.png", "icon-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  // JARVIS's own files: always ask whether there is a newer one, don't trust the browser's 10-minute copy
  const ours = new URL(e.request.url).origin === self.location.origin;
  e.respondWith(fetch(e.request, ours ? { cache: "no-cache" } : undefined).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
