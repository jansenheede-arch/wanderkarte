// Flott offline: Netz zuerst, sonst Zwischenspeicher. Räumt nur eigene Speicher auf. Nach Änderungen V hochzählen.
const V = 'flott-v7', CLIPS = 'flott-clips-5'; // CLIPS nur hochzählen, wenn sich vorhandene Videos ändern
const DATEIEN = ['./', 'index.html', 'impressum.html', 'style.css', 'schloss.js', 'daten.js', 'rechnen.js', 'coach.js', 'bewegung.js', 'anleitung.js', 'klang.js', 'kurse.js', 'app.js', 'trainerin.js', 'vendor/three.min.js', ...['figur.bin', 'eins.bin', 'zwei.bin', 'gesicht1.jpg', 'gesicht2.jpg', 'haut1.jpg', 'haut2.jpg', 'stoff1.jpg', 'stoff2.jpg', 'relief.jpg', 'nass.jpg', 'auge.jpg', 'wimpern.png', 'b/wischen.bin'].map(f => '3d/' + f), 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'vendor/zxing-reader.js', 'vendor/zxing_reader.wasm', ...['400', '500', '700', 'condensed-600', 'condensed-700'].map(s => `vendor/barlow-${s}.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('flott-') && k !== V && k !== CLIPS).map(k => caches.delete(k)))).then(() => self.clients.claim())));
/* Videos und Vorschaubilder: einmal laden, danach vom Gerät. Safari verlangt Teilstücke (Range), die hier selbst geschnitten werden. */
async function clip(req) {
  const c = await caches.open(CLIPS), url = req.url.split('?')[0]; let r = await c.match(url);
  if (!r) { r = await fetch(url); if (r.status !== 200) return r; try { await c.put(url, r.clone()); } catch { /* Speicher voll: trotzdem abspielen */ } }
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || ''); if (!m || (!m[1] && !m[2])) return r;
  const b = await r.arrayBuffer(), n = b.byteLength, a = m[1] ? +m[1] : Math.max(0, n - m[2]), z = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  if (a >= n || a > z) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${n}` } });
  return new Response(b.slice(a, z + 1), { status: 206, headers: { 'Content-Type': r.headers.get('Content-Type') || 'video/mp4', 'Content-Range': `bytes ${a}-${z}/${n}`, 'Content-Length': String(z - a + 1), 'Accept-Ranges': 'bytes' } });
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Open Food Facts nie zwischenspeichern
  if (u.pathname.includes('/clips/')) return e.respondWith(clip(e.request).catch(() => Response.error()));
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(V).then(c => c.put(e.request, k)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
