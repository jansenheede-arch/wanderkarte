// Offline-Unterstützung: App-Dateien vorhalten, besuchte Kartenkacheln zwischenspeichern
const V = 'wk-v17';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'vendor/leaflet.js', 'vendor/leaflet.css', 'icons/icon-192.png', 'icons/icon-180.png', 'impressum.html'];
const TILES = 'wk-tiles';
const OFFLINE = 'wk-offline'; // heruntergeladene Offline-Karten – nie automatisch löschen
const TILE_HOSTS = /tile\.openstreetmap\.org|tile\.opentopomap\.org|tile-cyclosm|waymarkedtrails\.org|upload\.wikimedia\.org/;
const MAX_TILES = 4000;

self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wk-') && k !== V && k !== TILES && k !== OFFLINE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));

let n = 0;
async function trim() {
  const c = await caches.open(TILES), keys = await c.keys();
  for (let i = 0; i < keys.length - MAX_TILES; i++) await c.delete(keys[i]);
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (TILE_HOSTS.test(u.hostname)) {
    e.respondWith(caches.open(TILES).then(async c => {
      const off = await (await caches.open(OFFLINE)).match(e.request.url);
      if (off) return off;
      const hit = await c.match(e.request);
      if (hit) return hit;
      try {
        const r = await fetch(e.request);
        if (r.ok || r.type === 'opaque') { c.put(e.request, r.clone()); if (++n % 200 === 0) trim(); }
        return r;
      } catch { return hit || Response.error(); }
    }));
    return;
  }
  if (u.origin === location.origin) {
    // App-Dateien: Netz zuerst (für Updates), sonst Cache
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const cl = r.clone(); caches.open(V).then(c => c.put(e.request, cl)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
  }
});
