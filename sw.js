/* الشبكة أول، والنسخة المحفوظة إذا ما في نت. هيك أي تحديث بيوصل لحالو، بلا أرقام نسخ.
   Network first, cache as the fallback: updates arrive by themselves, and the game still opens offline. */
const CACHE = "jasus";
const FILES = [
  "./", "css/style.css", "manifest.json",
  "js/words.js", "js/rules.js", "js/art.js", "js/sound.js", "js/share.js", "js/room.js", "js/app.js", "js/guest.js", "js/tours.js", "vendor/site-tour.js", "vendor/qrcode.js",
  "fonts/rakkas-ar.woff2", "fonts/rakkas-latin.woff2", "fonts/plex-ar-500.woff2", "fonts/plex-ar-700.woff2", "fonts/plex-latin-500.woff2", "fonts/plex-latin-700.woff2",
  "icons/icon-192.png"
];
const PATIENCE = 2500; /* نت بطيء؟ منفتح المحفوظ ومنحدّث بالخلفية */

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return; /* القعدة مباشرة، ما بتتخزّن */
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), key = e.request.mode === "navigate" ? "./" : e.request;
    const net = fetch(e.request).then((r) => { if (r.ok && r.type === "basic") cache.put(key, r.clone()); return r; });
    net.catch(() => {});
    try {
      const first = await Promise.race([net, new Promise((r) => setTimeout(r, PATIENCE))]);
      if (first) return first;
    } catch (err) { /* ما في نت */ }
    return (await cache.match(key, { ignoreSearch: true })) || net;
  })());
});
