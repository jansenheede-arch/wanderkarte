// Die Urlauber auf Tour offline: Netz zuerst, sonst Zwischenspeicher. Räumt nur eigene Speicher auf.
// Nach neuem Einsprechen TON hochzählen, sonst passen alte Tondateien nicht zu ton.json.
const V = 'globus-v4', TON = 'globus-ton-v2', VIDEO = 'globus-video-v1'; // geänderte Videos: VIDEO hochzählen
const DATEIEN = ['./', 'index.html', 'impressum.html', 'style.css', 'app.js', 'film.js', 'sprachen.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'vendor/d3-array.min.js', 'vendor/d3-geo.min.js', 'vendor/topojson-client.min.js', 'vendor/fredoka.woff2', 'vendor/fredoka-ext.woff2', 'daten/laender.json', 'daten/gebiete.json', 'daten/karte-grob.json', 'daten/karte-fein.json', 'daten/ton.json', 'daten/videos.json', 'videos.html', ...'land stadt sprache tiere dinos essen orte staunen schaetze flagge feste quiz suchen ziel zufall stimme emsland heede maria linde see moor werft zurueck'.split(' ').map(b => `bilder/${b}.svg`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(DATEIEN)).then(() => caches.open(TON)).then(c => c.addAll(['ton/allgemein.mp3', 'ton/gruesse.mp3', 'ton/meere.mp3'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('globus-') && k !== V && k !== TON && k !== VIDEO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const pfad = new URL(e.request.url).pathname, film = /\/video\/\w+\.mp4$/.test(pfad);
  if (film || /\/ton\/\w+\.mp3$/.test(pfad)) { // Ton und Videos ändern sich nicht: einmal laden, dann behalten
    e.respondWith(caches.open(film ? VIDEO : TON).then(async c => { const h = await c.match(e.request.url); if (h) return h; const r = await fetch(e.request); if (r.status === 200) c.put(e.request.url, r.clone()); return r; })); return;
  }
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(V).then(c => c.put(e.request, k)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
