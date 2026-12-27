// Weltkieker offline: Netz zuerst, sonst Zwischenspeicher. Räumt nur eigene Speicher auf.
const V = 'globus-v1';
const DATEIEN = ['./', 'index.html', 'impressum.html', 'style.css', 'app.js', 'sprachen.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'vendor/d3-array.min.js', 'vendor/d3-geo.min.js', 'vendor/topojson-client.min.js', 'vendor/fredoka.woff2', 'vendor/fredoka-ext.woff2', 'daten/laender.json', 'daten/gebiete.json', 'daten/karte-grob.json', 'daten/karte-fein.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('globus-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(V).then(c => c.put(e.request, k)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
