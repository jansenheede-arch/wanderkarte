// Nachrichten offline: Netz zuerst, sonst die zuletzt geladene Ausgabe. Räumt nur eigene Speicher auf.
const V = 'nachrichten-v6';
const DATEIEN = ['./', 'index.html', 'impressum.html', 'style.css', 'sendung.js', 'tresor.js', 'ki.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'vendor/archivo.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('nachrichten-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !(u.origin === location.origin || u.pathname.endsWith('/nachrichten-daten/nachrichten.enc.json'))) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(V).then(c => c.put(e.request, k)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
