// Flott offline: Netz zuerst, sonst Zwischenspeicher. Räumt nur eigene Speicher auf. Nach Änderungen V hochzählen.
const V = 'flott-v2';
const DATEIEN = ['./', 'index.html', 'impressum.html', 'style.css', 'daten.js', 'rechnen.js', 'coach.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'vendor/zxing-reader.js', 'vendor/zxing_reader.wasm', ...['400', '500', '700', 'condensed-600', 'condensed-700'].map(s => `vendor/barlow-${s}.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('flott-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; // Open Food Facts nie zwischenspeichern
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(V).then(c => c.put(e.request, k)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
