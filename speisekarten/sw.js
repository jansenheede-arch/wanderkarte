// Speisekarten offline: Netz zuerst, sonst der zuletzt geladene Stand. Räumt nur eigene Speicher auf.
const V = 'speisekarten-v5';
const DATEIEN = ['./', 'index.html', 'impressum.html', 'style.css', 'suche.js', 'vorschlag.js', 'app.js', 'daten.json', 'haxe.webp', 'holz.webp', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'vendor/archivo.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('speisekarten-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !(u.origin === location.origin || u.pathname.endsWith('/speisekarten-daten/daten.json'))) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(V).then(c => c.put(e.request, k)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
