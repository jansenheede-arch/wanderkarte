/* Wanderkarte Grenzland – Emsland · NRW · Bourtange · Westerwolde · Groningen
   Daten: OpenStreetMap (Overpass), Waymarked Trails, BRouter, FOSSGIS-OSRM, Nominatim, Wikipedia */
{
'use strict';

/* ---------- Hilfen ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const R = 6371000, rad = d => d * Math.PI / 180;
function hav(a, b) {
  const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const lineLen = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += hav(pts[i - 1], pts[i]); return s; };
const km = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',') + ' km';
const dur = s => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`; };
const SPEED = { hike: 4.5 / 3.6, bike: 16 / 3.6 };
function toast(t, ms = 2600) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, ms); }

/* Kleiner IndexedDB-Speicher (Fallback: localStorage) */
const store = (() => {
  let dbp = null;
  try {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open('wanderkarte', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  } catch (e) { dbp = Promise.reject(e); }
  const tx = (mode, fn) => dbp.then(db => new Promise((res, rej) => {
    const t = db.transaction('kv', mode), s = t.objectStore('kv'), q = fn(s);
    t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error);
  }));
  return {
    get: k => tx('readonly', s => s.get(k)).catch(() => { try { return JSON.parse(localStorage.getItem('wk_' + k)); } catch { return null; } }),
    set: (k, v) => tx('readwrite', s => s.put(v, k)).catch(() => { try { localStorage.setItem('wk_' + k, JSON.stringify(v)); } catch {} })
  };
})();
const ls = { get(k, d) { try { const v = localStorage.getItem('wk_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
             set(k, v) { try { localStorage.setItem('wk_' + k, JSON.stringify(v)); } catch {} } };

async function getJSON(url, opt = {}, ms = 30000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { ...opt, signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}

/* ---------- Regionen ---------- */
const REGIONS = [
  { n: 'Bourtange & Sellingen', b: [[52.955, 7.06], [53.045, 7.24]] },
  { n: 'Westerwolde', b: [[52.86, 6.95], [53.16, 7.25]] },
  { n: 'Emsland', b: [[52.23, 6.97], [53.2, 7.87]] },
  { n: 'Groningen', b: [[52.85, 6.15], [53.55, 7.23]] },
  { n: 'NRW', b: [[50.32, 5.86], [52.53, 9.46]] },
  { n: 'Niedersachsen', b: [[51.29, 6.65], [53.89, 11.6]] },
  { n: 'Niederlande', b: [[50.75, 3.35], [53.56, 7.23]] },
  { n: 'Deutschland', b: [[47.27, 5.87], [55.06, 15.04]] }
];
const ALL_BBOX = [47.2, 3.3, 55.1, 15.1]; // s,w,n,e – ganz Deutschland und die Niederlande

/* ---------- Karte ---------- */
const last = ls.get('view', { c: [52.98, 7.2], z: 11 });
const map = L.map('map', { zoomControl: false, attributionControl: true, tap: false }).setView(last.c, last.z);
map.attributionControl.setPrefix('<a href="impressum.html" class="sig">Jansen.Heede</a>');
const OSM = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const BASES = {
  Standard: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: OSM }),
  Topo: L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { maxZoom: 17, subdomains: 'abc', attribution: OSM + ', SRTM | © OpenTopoMap (CC-BY-SA)' }),
  Rad: L.tileLayer('https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png', { maxZoom: 19, subdomains: 'abc', attribution: OSM + ', CyclOSM' })
};
const OV = {
  hike: L.tileLayer('https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png', { maxZoom: 18, opacity: .85, attribution: 'Wanderwege © waymarkedtrails.org' }),
  bike: L.tileLayer('https://tile.waymarkedtrails.org/cycling/{z}/{x}/{y}.png', { maxZoom: 18, opacity: .85, attribution: 'Radwege © waymarkedtrails.org' })
};
let baseName = ls.get('base', 'Standard');
if (!BASES[baseName]) baseName = 'Standard';
BASES[baseName].addTo(map);
const ovState = ls.get('ov', { hike: true, bike: false, poi: true });
$('ovHike').checked = ovState.hike; $('ovBike').checked = ovState.bike; $('ovPoi').checked = ovState.poi;
if (ovState.hike) OV.hike.addTo(map);
if (ovState.bike) OV.bike.addTo(map);

map.on('moveend', () => ls.set('view', { c: [map.getCenter().lat, map.getCenter().lng], z: map.getZoom() }));

$('baseList').innerHTML = Object.keys(BASES).map(n => `<button data-b="${n}" class="${n === baseName ? 'on' : ''}">${n}</button>`).join('');
$('baseList').onclick = e => {
  const n = e.target.dataset.b; if (!n || n === baseName) return;
  map.removeLayer(BASES[baseName]); baseName = n; BASES[n].addTo(map); BASES[n].bringToBack();
  ls.set('base', n);
  [...$('baseList').children].forEach(b => b.classList.toggle('on', b.dataset.b === n));
};
function setOv(k, on) {
  ovState[k] = on; ls.set('ov', ovState);
  if (k === 'poi') { on ? poiLayer.addTo(map) : map.removeLayer(poiLayer); return; }
  on ? OV[k].addTo(map) : map.removeLayer(OV[k]);
}
$('ovHike').onchange = e => setOv('hike', e.target.checked);
$('ovBike').onchange = e => setOv('bike', e.target.checked);
$('ovPoi').onchange = e => setOv('poi', e.target.checked);
$('btnLayers').onclick = e => { e.stopPropagation(); $('layerMenu').hidden = !$('layerMenu').hidden; $('ctx').hidden = true; };
document.addEventListener('click', e => {
  if (!$('layerMenu').contains(e.target) && e.target.closest('#btnLayers') == null) $('layerMenu').hidden = true;
  if (!$('ctx').contains(e.target)) $('ctx').hidden = true;
  if (!$('top').contains(e.target)) $('results').hidden = true;
});

/* Regionen-Chips */
$('regions').innerHTML = REGIONS.map((r, i) => `<button class="chip" data-i="${i}">${esc(r.n)}</button>`).join('');
$('regions').onclick = e => { const i = e.target.dataset.i; if (i != null) map.fitBounds(REGIONS[i].b); };

/* Ebenen für eigene Inhalte */
const tourLayer = L.featureGroup().addTo(map);
const planLayer = L.featureGroup().addTo(map);
const savedLayer = L.featureGroup().addTo(map);
const markLayer = L.featureGroup().addTo(map);
const poiLayer = L.featureGroup();
if (ovState.poi) poiLayer.addTo(map);
const recLine = L.polyline([], { color: '#e0322b', weight: 5, opacity: .9 }).addTo(map);

/* ---------- Bottom-Sheet ---------- */
const sheet = $('sheet');
const SNAP = () => [Math.round(innerHeight * .14), Math.round(innerHeight * .42), Math.round(innerHeight * .86)];
let sheetH = SNAP()[1];
function setSheet(h, anim = true) {
  const s = SNAP(); sheetH = Math.max(s[0], Math.min(s[2], h));
  sheet.classList.toggle('dragging', !anim);
  document.documentElement.style.setProperty('--sheetH', sheetH + 'px');
}
function snapSheet(i) { setSheet(SNAP()[i]); }
setSheet(sheetH);
{
  let y0 = null, h0 = 0, t0 = 0;
  const start = y => { y0 = y; h0 = sheetH; t0 = Date.now(); };
  const move = y => { if (y0 != null) setSheet(h0 + (y0 - y), false); };
  const end = y => {
    if (y0 == null) return;
    const dy = y0 - y, v = dy / Math.max(1, Date.now() - t0), s = SNAP();
    let target;
    if (Math.abs(v) > .5) target = v > 0 ? s.find(x => x > h0 + 10) ?? s[2] : [...s].reverse().find(x => x < h0 - 10) ?? s[0];
    else target = s.reduce((a, b) => Math.abs(b - sheetH) < Math.abs(a - sheetH) ? b : a);
    y0 = null; setSheet(target);
  };
  for (const el of [$('grab'), $('tabs')]) {
    el.addEventListener('touchstart', e => start(e.touches[0].clientY), { passive: true });
    el.addEventListener('touchmove', e => move(e.touches[0].clientY), { passive: true });
    el.addEventListener('touchend', e => end(e.changedTouches[0].clientY));
    el.addEventListener('mousedown', e => { start(e.clientY); const mm = ev => move(ev.clientY), mu = ev => { end(ev.clientY); removeEventListener('mousemove', mm); removeEventListener('mouseup', mu); }; addEventListener('mousemove', mm); addEventListener('mouseup', mu); });
  }
  $('grab').addEventListener('click', () => { const s = SNAP(); setSheet(sheetH < s[1] ? s[1] : sheetH < s[2] ? s[2] : s[0]); });
  addEventListener('resize', () => setSheet(sheetH));
}

let tab = 'touren';
function showTab(t, open = true) {
  tab = t;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.id === 'pane-' + t));
  if (open && sheetH < SNAP()[1] - 5) snapSheet(1);
  if (t === 'meine') renderMine();
  if (t === 'touren' && tourMode === 'view' && !curTour) loadToursInView(false);
  if (t !== 'touren') { allLayer.clearLayers(); lastViewKey = ''; }
  if (typeof rundLayer !== 'undefined') { if (t === 'rund') { rundLayer.addTo(map); } else map.removeLayer(rundLayer); }
}
$('tabs').onclick = e => { const t = e.target.dataset.tab; if (t) showTab(t); };

/* ---------- Suche (Nominatim) ---------- */
const q = $('q');
let qTimer;
// Nominatim erlaubt keine Suche während des Tippens – gesucht wird erst beim Absenden
q.addEventListener('input', () => { $('qClear').hidden = !q.value; });
$('qClear').onclick = () => { q.value = ''; $('qClear').hidden = true; $('results').hidden = true; q.focus(); };
$('searchForm').onsubmit = e => { e.preventDefault(); clearTimeout(qTimer); search(); };
async function search() {
  const t = q.value.trim(); if (!t) return;
  const box = $('results');
  box.hidden = false;
  box.innerHTML = `<button class="r-route" data-route="1">Wander-/Radroute „${esc(t)}“ suchen<small>Markierte Routen im ganzen Gebiet</small></button><button disabled>Suche Orte …</button>`;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&accept-language=de&countrycodes=de,nl&viewbox=${ALL_BBOX[1]},${ALL_BBOX[2]},${ALL_BBOX[3]},${ALL_BBOX[0]}&q=${encodeURIComponent(t)}`;
    const res = await getJSON(url);
    const places = res.map(r => `<button data-lat="${+r.lat}" data-lon="${+r.lon}" data-bb="${esc((r.boundingbox || []).join(','))}">${esc(r.name || r.display_name.split(',')[0])}<small>${esc(r.display_name)}</small></button>`).join('');
    box.innerHTML = box.firstElementChild.outerHTML + (places || '<button disabled>Kein Ort gefunden</button>');
  } catch { box.lastElementChild.textContent = 'Ortssuche gerade nicht erreichbar'; }
}
$('results').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  $('results').hidden = true; q.blur();
  if (b.dataset.route) { showTab('touren'); $('tourFilter').value = q.value.trim(); searchTours(q.value.trim()); return; }
  const bb = b.dataset.bb.split(',').map(Number);
  if (bb.length === 4 && bb.every(isFinite) && Math.abs(bb[1] - bb[0]) > .002) map.fitBounds([[bb[0], bb[2]], [bb[1], bb[3]]], { maxZoom: 16 });
  else map.setView([+b.dataset.lat, +b.dataset.lon], 16);
  showCtx(L.latLng(+b.dataset.lat, +b.dataset.lon), b.firstChild.textContent);
};

/* ---------- GPS ---------- */
let me = null, meMarker = null, accCircle = null, watchId = null, gpsMode = 0, heading = null; // 0 aus, 1 an, 2 folgen, 3 Kompass
const meIcon = L.divIcon({ className: '', html: '<div class="me"><b hidden></b><i></i></div>', iconSize: [22, 22], iconAnchor: [11, 11] });
const gpsListeners = new Set();
function startGps() {
  if (watchId != null) return;
  if (!('geolocation' in navigator)) { toast('GPS wird von diesem Browser nicht unterstützt'); return; }
  watchId = navigator.geolocation.watchPosition(onPos, err => {
    toast(err.code === 1 ? 'Standortzugriff verweigert – bitte in den iPhone-Einstellungen für Chrome/Safari erlauben' : 'Kein GPS-Signal');
    if (err.code === 1) { stopGps(); }
  }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
}
function stopGps() { if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; }
function onPos(p) {
  const ll = [p.coords.latitude, p.coords.longitude];
  const first = !me;
  me = { ll, acc: p.coords.accuracy, t: p.timestamp, speed: p.coords.speed };
  if (p.coords.heading != null && !isNaN(p.coords.heading) && (p.coords.speed || 0) > .8) setHeading(p.coords.heading);
  if (!meMarker) {
    accCircle = L.circle(ll, { radius: me.acc, color: '#1a73e8', weight: 1, fillOpacity: .12, interactive: false }).addTo(map);
    meMarker = L.marker(ll, { icon: meIcon, interactive: false, zIndexOffset: 1000 }).addTo(map);
  } else { meMarker.setLatLng(ll); accCircle.setLatLng(ll).setRadius(me.acc); }
  if (first && gpsMode >= 1) map.setView(ll, Math.max(map.getZoom(), 15));
  else if (gpsMode >= 2) map.panTo(ll, { animate: true });
  gpsListeners.forEach(f => f(me));
  if (first && tab === 'touren' && tours.length) renderTours();
}
function setHeading(h) {
  heading = h;
  const b = meMarker && meMarker.getElement()?.querySelector('b');
  if (b) { b.hidden = false; b.style.transform = `rotate(${h}deg)`; }
}
function onOrient(e) {
  const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null);
  if (h != null) setHeading(h);
}
async function enableCompass() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
      const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') return false;
    }
    addEventListener('deviceorientation', onOrient, true);
    addEventListener('deviceorientationabsolute', onOrient, true);
    return true;
  } catch { return false; }
}
function paintGps() {
  const b = $('btnGps'); b.classList.remove('on', 'follow', 'compass');
  if (gpsMode === 1) b.classList.add('on'); if (gpsMode === 2) b.classList.add('follow'); if (gpsMode === 3) b.classList.add('compass');
}
$('btnGps').onclick = async () => {
  if (gpsMode === 0) { gpsMode = 2; startGps(); if (me) map.setView(me.ll, Math.max(map.getZoom(), 15)); }
  else if (gpsMode === 1) { gpsMode = 2; if (me) map.panTo(me.ll); }
  else if (gpsMode === 2) { gpsMode = (await enableCompass()) ? 3 : 2; if (gpsMode === 3) toast('Kompass an – Blickrichtung wird angezeigt'); }
  else { gpsMode = 1; }
  paintGps();
};
map.on('dragstart', () => { if (gpsMode >= 2) { gpsMode = 1; paintGps(); } });
const needMe = () => new Promise(res => { if (me) return res(me); startGps(); if (gpsMode === 0) { gpsMode = 1; paintGps(); } const f = m => { gpsListeners.delete(f); res(m); }; gpsListeners.add(f); });

/* ---------- Kontextmenü (lang drücken) ---------- */
function showCtx(ll, title) {
  const c = $('ctx'); const p = map.latLngToContainerPoint(ll);
  c.innerHTML = (title ? `<div class="coord"><b>${esc(title)}</b></div>` : '') +
    `<div class="coord">${ll.lat.toFixed(5)}, ${ll.lng.toFixed(5)}</div>
     <button data-a="mark">Markierung setzen</button>
     <button data-a="to">Route hierhin (von meinem Standort)</button>
     <button data-a="from">Route von hier starten</button>
     <button data-a="add">Als Wegpunkt hinzufügen</button>
     <button data-a="loop">Rundweg von hier</button>
     <button data-a="near">Besondere Orte hier</button>
     <button data-a="copy">Koordinaten kopieren</button>`;
  c.hidden = false;
  const w = c.offsetWidth, h = c.offsetHeight;
  c.style.left = Math.min(innerWidth - w - 8, Math.max(8, p.x - w / 2)) + 'px';
  c.style.top = Math.min(innerHeight - sheetH - h - 8, Math.max(80, p.y + 14)) + 'px';
  c.onclick = async e => {
    const a = e.target.dataset.a; if (!a) return;
    c.hidden = true;
    const pt = [ll.lat, ll.lng];
    if (a === 'mark') editMark({ lat: ll.lat, lng: ll.lng, name: title || '', note: '', color: '#c2417f' });
    if (a === 'add') { showTab('planen'); addWp(pt); }
    if (a === 'from') { showTab('planen'); plan.wps = [pt]; drawPlan(); routePlan(); }
    if (a === 'to') { showTab('planen'); toast('Suche deinen Standort …'); const m = await needMe(); plan.wps = [m.ll, pt]; drawPlan(); routePlan(); }
    if (a === 'loop') { map.panTo(ll); showTab('rund'); rund.from = 'map'; [...$('rundFrom').children].forEach(b => b.classList.toggle('on', b.dataset.f === 'map')); setTimeout(findLoops, 400); }
    if (a === 'near') { map.setView(ll); showTab('entdecken'); discover(); }
    if (a === 'copy') { try { await navigator.clipboard.writeText(`${ll.lat.toFixed(6)}, ${ll.lng.toFixed(6)}`); toast('Kopiert'); } catch { toast(`${ll.lat.toFixed(6)}, ${ll.lng.toFixed(6)}`, 6000); } }
  };
}
map.on('contextmenu', e => showCtx(e.latlng));
{ // langes Drücken auf dem Touchscreen
  const el = map.getContainer(); let tm = null, sx = 0, sy = 0, fired = false;
  el.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) { clearTimeout(tm); return; }
    const t = e.touches[0]; sx = t.clientX; sy = t.clientY; fired = false;
    clearTimeout(tm);
    tm = setTimeout(() => { fired = true; navigator.vibrate?.(20); showCtx(map.containerPointToLatLng(L.point(sx, sy - el.getBoundingClientRect().top))); }, 550);
  }, { passive: true });
  el.addEventListener('touchmove', e => { const t = e.touches[0]; if (Math.hypot(t.clientX - sx, t.clientY - sy) > 10) clearTimeout(tm); }, { passive: true });
  el.addEventListener('touchend', e => { clearTimeout(tm); if (fired) { e.preventDefault(); map._wkSkipClick = Date.now(); } });
}

/* ---------- Markierte Touren (Overpass) ---------- */
// Mehrere öffentliche Overpass-Server: der zuletzt funktionierende wird zuerst gefragt
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.openstreetmap.fr/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
let opGood = ls.get('opGood', 0);
async function overpass(ql) {
  let err;
  const order = OVERPASS.map((_, i) => (i + opGood) % OVERPASS.length);
  for (const [n, i] of order.entries()) {
    try {
      // Server, die gestört sind, antworten oft mit einer HTML-Fehlerseite – getJSON wirft dann, und der nächste kommt dran
      const d = await getJSON(OVERPASS[i], { method: 'POST', body: 'data=' + encodeURIComponent(ql), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, n === 0 ? 30000 : 45000);
      if (!d || !Array.isArray(d.elements)) throw new Error('keine Daten');
      if (d.remark && /runtime error|timed out|out of memory/i.test(d.remark) && !d.elements.length) throw new Error(d.remark);
      if (i !== opGood) { opGood = i; ls.set('opGood', i); }
      return d;
    } catch (e) { err = e; }
  }
  throw err;
}
let tourKind = 'hike';
const KIND_RE = { hike: 'hiking|foot|walking', bike: 'bicycle|mtb', all: 'hiking|foot|walking|bicycle|mtb' };
/* Bekannte Fernwege – Suche nach Namen in OpenStreetMap (Verlauf wird live geladen) */
const FAMOUS = [
  // Deutschland – Wandern
  ['DE', 'hike', 'Rennsteig', 'Thüringer Wald'], ['DE', 'hike', 'Rheinsteig', 'Bonn – Wiesbaden'], ['DE', 'hike', 'Westweg', 'Schwarzwald'],
  ['DE', 'hike', 'Malerweg', 'Sächsische Schweiz'], ['DE', 'hike', 'Eifelsteig', 'Aachen – Trier'], ['DE', 'hike', 'Rothaarsteig', 'Sauerland/Siegerland'],
  ['DE', 'hike', 'Hermannsweg', 'Teutoburger Wald'], ['DE', 'hike', 'Harzer Hexenstieg', 'Harz'], ['DE', 'hike', 'Goldsteig', 'Bayerischer Wald'],
  ['DE', 'hike', 'Moselsteig', 'Mosel'], ['DE', 'hike', 'Saar-Hunsrück-Steig', 'Saarland/Hunsrück'], ['DE', 'hike', 'Heidschnuckenweg', 'Lüneburger Heide'],
  ['DE', 'hike', 'Westerwald-Steig', 'Westerwald'], ['DE', 'hike', 'Lahnwanderweg', 'Lahntal'], ['DE', 'hike', 'Hochrhöner', 'Rhön'],
  ['DE', 'hike', 'Schluchtensteig', 'Südschwarzwald'], ['DE', 'hike', 'Altmühltal-Panoramaweg', 'Altmühltal'], ['DE', 'hike', 'Kammweg', 'Erzgebirge – Vogtland'],
  ['DE', 'hike', 'Rheinburgenweg', 'Mittelrhein'], ['DE', 'hike', 'Sauerland-Höhenflug', 'Sauerland'], ['DE', 'hike', 'Pickerweg', 'Osnabrück – Münsterland'],
  ['DE', 'hike', 'Jakobsweg', 'Pilgerwege'], ['DE', 'hike', 'E1', 'Europäischer Fernwanderweg'],
  // Deutschland – Rad
  ['DE', 'bike', 'Emsradweg', 'Quelle – Nordsee'], ['DE', 'bike', 'Hase-Ems-Tour', 'Osnabrück – Emsland'], ['DE', 'bike', 'Dortmund-Ems-Kanal-Route', 'Dortmund – Emden'],
  ['DE', 'bike', 'Internationale Dollard Route', 'Ostfriesland – Groningen'], ['DE', 'bike', 'Elberadweg', 'Elbe'], ['DE', 'bike', 'Weser-Radweg', 'Weser'],
  ['DE', 'bike', 'Donauradweg', 'Donau'], ['DE', 'bike', 'Rheinradweg', 'Rhein'], ['DE', 'bike', 'Mainradweg', 'Main'], ['DE', 'bike', 'Mosel-Radweg', 'Mosel'],
  ['DE', 'bike', 'RuhrtalRadweg', 'Ruhr'], ['DE', 'bike', 'Römer-Lippe-Route', 'Lippe'], ['DE', 'bike', 'Ostseeküsten-Radweg', 'Ostsee'],
  ['DE', 'bike', 'Nordseeküsten-Radweg', 'Nordsee'], ['DE', 'bike', 'Bodensee-Radweg', 'Bodensee'], ['DE', 'bike', 'Altmühltal-Radweg', 'Altmühltal'],
  ['DE', 'bike', 'Berliner Mauerweg', 'Berlin'], ['DE', 'bike', 'Radweg Berlin-Kopenhagen', 'Berlin – Ostsee'], ['DE', 'bike', 'Neckartal-Radweg', 'Neckar'],
  ['DE', 'bike', 'Saale-Radweg', 'Saale'], ['DE', 'bike', 'Werratal-Radweg', 'Werra'], ['DE', 'bike', 'Fulda-Radweg', 'Fulda'], ['DE', 'bike', 'Vennbahn', 'Aachen – Eifel'],
  ['DE', 'bike', 'EuroVelo 15', 'Rheinroute'], ['DE', 'bike', 'EuroVelo 12', 'Nordseeroute'],
  // Niederlande – Wandern (LAW-Routen)
  ['NL', 'hike', 'Pieterpad', 'Pieterburen – Maastricht'], ['NL', 'hike', 'Pelgrimspad', 'Amsterdam – Maastricht'], ['NL', 'hike', 'Noaberpad', 'Grenzweg NL/DE'],
  ['NL', 'hike', 'Marskramerpad', 'Den Haag – Oldenzaal'], ['NL', 'hike', 'Hollandse Kustpad', 'Nordseeküste'], ['NL', 'hike', 'Zuiderzeepad', 'IJsselmeer'],
  ['NL', 'hike', 'Grote Rivierenpad', 'Flusslandschaft'], ['NL', 'hike', 'Trekvogelpad', 'Bergen aan Zee – Enschede'], ['NL', 'hike', 'Westerborkpad', 'Amsterdam – Westerbork'],
  ['NL', 'hike', 'Groot Frieslandpad', 'Friesland'], ['NL', 'hike', 'Wad- en Wierdenpad', 'Wattenmeer'], ['NL', 'hike', 'Krijtlandpad', 'Süd-Limburg'],
  ['NL', 'hike', 'Maarten van Rossumpad', 'Gelderland'], ['NL', 'hike', 'Floris V-pad', 'Amersfoort – Den Haag'], ['NL', 'hike', 'Hanzestedenpad', 'Hansestädte'],
  // Niederlande – Rad
  ['NL', 'bike', 'Elfstedenroute', 'Friesland'], ['NL', 'bike', 'Zuiderzeeroute', 'IJsselmeer'], ['NL', 'bike', 'Hanzeroute', 'Hansestädte'],
  ['NL', 'bike', 'Kustroute', 'Nordseeküste'], ['NL', 'bike', 'Maasroute', 'Maas'], ['NL', 'bike', 'Rijnroute', 'Rhein'], ['NL', 'bike', 'Vechtdalroute', 'Vechte'],
  ['NL', 'bike', 'Internationale Dollard Route', 'Groningen – Ostfriesland']
];
const LOCAL_QUICK = ['Hexen', 'Heksen', 'Gele', 'Westerwolde', 'Bourtange', 'Hümmling', 'Moor'];
let famLand = 'all', famKind = 'hike';
function renderFamous() {
  const list = FAMOUS.filter(f => (famLand === 'all' || f[0] === famLand) && f[1] === famKind)
    .filter((f, i, a) => a.findIndex(g => g[2] === f[2]) === i);
  $('famList').innerHTML = list.map(f => `<button class="fam" data-n="${esc(f[2])}"><b>${esc(f[2])}</b><small>${f[0] === 'NL' ? 'NL' : 'DE'} · ${esc(f[3])}</small></button>`).join('');
}
$('famLand').onclick = e => { const v = e.target.dataset.l; if (!v) return; famLand = v; [...$('famLand').children].forEach(b => b.classList.toggle('on', b.dataset.l === v)); renderFamous(); };
$('famKind').onclick = e => { const v = e.target.dataset.k; if (!v) return; famKind = v; [...$('famKind').children].forEach(b => b.classList.toggle('on', b.dataset.k === v)); renderFamous(); };
$('famList').onclick = e => { const b = e.target.closest('.fam'); if (!b) return; $('tourFilter').value = ''; searchTours(b.dataset.n, true); $('panes').scrollTop = 0; };
renderFamous();
$('tourQuick').innerHTML = LOCAL_QUICK.map(w => `<button class="chip">${esc(w)}</button>`).join('');
$('tourQuick').onclick = e => { if (e.target.classList.contains('chip')) { $('tourFilter').value = e.target.textContent; searchTours(e.target.textContent); } };

$('tourKind').onclick = e => {
  const k = e.target.dataset.k; if (!k) return; tourKind = k;
  [...$('tourKind').children].forEach(b => b.classList.toggle('on', b.dataset.k === k));
  if (tours.length) { renderTours(); drawAllTours(); }
};
let tours = [];
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&');
const isBike = t => /bicycle|mtb/.test(t.route);
const NET = { iwn: 'International', nwn: 'National', rwn: 'Regional', lwn: 'Lokal', icn: 'International', ncn: 'National', rcn: 'Regional', lcn: 'Lokal' };

/* Markierungsfarbe aus colour / osmc:symbol (z. B. "yellow:white:yellow_bar") */
const CN = { yellow: ['#f2c200', 'Gelb'], red: ['#e0322b', 'Rot'], blue: ['#1f5fd1', 'Blau'], green: ['#1e9e5a', 'Grün'], orange: ['#f08c00', 'Orange'], purple: ['#7b3fc4', 'Lila'], violet: ['#7b3fc4', 'Lila'], white: ['#ffffff', 'Weiß'], black: ['#222222', 'Schwarz'], brown: ['#8b5a2b', 'Braun'], gray: ['#888888', 'Grau'], grey: ['#888888', 'Grau'], pink: ['#e85aa8', 'Rosa'] };
function colName(x) {
  if (!x) return null; x = String(x).trim().toLowerCase();
  if (CN[x]) return CN[x];
  if (/^#[0-9a-f]{6}$|^#[0-9a-f]{3}$/.test(x)) return [x, null];
  return null;
}
function routeColor(t) {
  const o = (t['osmc:symbol'] || '').split(':');
  const way = colName(o[0]), bg = colName((o[1] || '').split('_')[0]), fg = colName((o[2] || '').split('_')[0]);
  const cand = [colName(t.colour), fg, way, bg].filter(c => c && c[0] !== '#ffffff');
  const main = cand[0] || [isBike(t) ? '#0a63c9' : '#c2417f', null];
  return { hex: main[0], name: main[1], bg: bg ? bg[0] : '#ffffff', fg: (fg || main)[0] };
}
const light = h => { const n = parseInt(h.slice(1).replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 165; };
function swatch(t) {
  const c = routeColor(t), txt = esc((t.ref || '').slice(0, 4));
  return `<span class="sw" style="background:${c.bg}"><i style="background:${c.fg}"></i>${txt ? `<em style="color:${light(c.fg) ? '#222' : '#fff'}">${txt}</em>` : ''}</span>`;
}
/* Verlauf aus Overpass-Mitgliedern; bei abgeschnittenem Verlauf (out geom(bbox)) stehen null-Lücken drin → dort aufteilen */
function wayLines(members) {
  const out = [];
  (members || []).forEach(m => {
    if (m.type !== 'way' || !m.geometry) return;
    let cur = [];
    m.geometry.forEach(g => { if (g && g.lat != null) cur.push([g.lat, g.lon]); else { if (cur.length > 1) out.push(cur); cur = []; } });
    if (cur.length > 1) out.push(cur);
  });
  return out;
}
function tourLen(e) {
  if (e._len) return e._len;
  if (e.members && !e._clipped) e._len = wayLines(e.members).reduce((s, l) => s + lineLen(l), 0);
  else if (e.tags.len && +e.tags.len > 0) e._len = +e.tags.len;
  else if (e.tags.distance) { const d = parseFloat(e.tags.distance.replace(',', '.')); if (d > 0) e._len = /m$/.test(e.tags.distance) && !/km/.test(e.tags.distance) ? d : d * 1000; }
  return e._len || 0;
}
const useful = e => e.tags && (e.tags.name || e.tags.ref) && e.tags['network:type'] !== 'node_network';

/* Abfragen: zuerst mit Länge, bei Problemen ohne */
const SEL = `relation["type"="route"]["route"~"^(${KIND_RE.all})$"]`;
const SEL_ANY = `relation["type"~"^(route|superroute)$"]["route"~"^(${KIND_RE.all})$"]`;
async function queryTours(sel) {
  try {
    const d = await overpass(`[out:json][timeout:50];(${sel});convert route ::id=id(),::=::,len=length();out tags;`);
    if (d.elements.length && d.elements.some(e => e.tags && e.tags.len)) return d.elements;
    if (!d.elements.length) return [];
  } catch {}
  return (await overpass(`[out:json][timeout:50];(${sel});out tags;`)).elements;
}

async function searchTours(name, famous) {
  name = name.trim(); if (!name) return loadToursInView(true);
  closeTour(true);
  $('tourList').innerHTML = '<p class="empty">Suche in ganz Deutschland und den Niederlanden … das kann ein paar Sekunden dauern.</p>';
  const n = reEsc(name), bb = ALL_BBOX.join(',');
  // Bei bekannten Fernwegen nur überregionale Netze durchsuchen (schneller)
  const net = famous ? '["network"~"^(iwn|nwn|rwn|icn|ncn|rcn)$"]' : '';
  const nameRe = famous ? `^${n}`.replace('^E1', '^E1($|[^0-9])') : n;
  try {
    tours = (await queryTours(`${SEL_ANY}${net}["name"~"${nameRe}",i](${bb});${famous ? '' : `${SEL}["ref"~"^${n}$",i](${bb});`}`)).filter(useful);
    if (famous && !tours.length) tours = (await queryTours(`${SEL_ANY}["name"~"${n}",i](${bb});`)).filter(useful);
    tourFilterText = ''; tourMode = 'search'; allLayer.clearLayers(); $('tourSort').value = 'name'; renderTours(`für „${name}“`);
  } catch { $('tourList').innerHTML = '<p class="empty">Der Routendienst antwortet gerade nicht – vermutlich überlastet. Bitte in ein paar Minuten erneut versuchen.</p>'; }
}
let tourFilterText = '', tourMode = 'view', tourSeq = 0, lastViewKey = '';
async function loadToursInView(force) {
  const z = map.getZoom();
  if (z < 10) { if (force) toast('Bitte etwas näher heranzoomen'); $('tourList').innerHTML = '<p class="empty">Zoome näher heran (z. B. auf Sellingen), dann erscheinen hier alle Routen mit Farbe und Länge.</p>'; return; }
  const b = map.getBounds(), key = b.toBBoxString() + z;
  if (!force && key === lastViewKey) return;
  lastViewKey = key;
  const seq = ++tourSeq;
  closeTour(true);
  $('tourList').innerHTML = '<p class="empty">Lade Routen in deiner Umgebung …</p>';
  const bb = `${b.getSouth()},${b.getWest()},${b.getNorth()},${b.getEast()}`;
  try {
    let els;
    if (z >= 12) {
      // Verlauf nur innerhalb des Ausschnitts laden – lange Fernwege wären sonst riesig
      const pb = b.pad(.15), cb = `${pb.getSouth()},${pb.getWest()},${pb.getNorth()},${pb.getEast()}`;
      els = (await overpass(`[out:json][timeout:60];${SEL}(${bb});out geom(${cb});`)).elements;
      els.forEach(e => e._clipped = true);
    } else els = await queryTours(`${SEL}(${bb});`);
    if (seq !== tourSeq) return;
    tours = els.filter(useful); tourMode = 'view';
    tourFilterText = $('tourFilter').value.trim().toLowerCase();
    drawAllTours(); renderTours('in diesem Kartenausschnitt');
    if (z >= 12) { // Gesamtlängen nachladen
      queryTours(`${SEL}(${bb});`).then(ls => {
        if (seq !== tourSeq) return;
        const m = new Map(ls.map(e => [e.id, e.tags]));
        tours.forEach(e => { const t = m.get(e.id); if (t && t.len) { e.tags.len = t.len; e._len = 0; } });
        renderTours();
      }).catch(() => {});
    }
  } catch (err) {
    if (seq !== tourSeq) return;
    $('tourList').innerHTML = `<p class="empty">Der Routendienst antwortet gerade nicht${/429/.test(err?.message) ? ' (zu viele Anfragen)' : ''}. Bitte gleich nochmal versuchen – bei sehr vielen Routen hilft es, etwas hineinzuzoomen.</p><button class="btn ghost wide" id="tourRetry">Nochmal versuchen</button>`;
    $('tourRetry').onclick = () => loadToursInView(true);
  }
}
/* Alle Routen farbig zeichnen; Tippen auf eine Linie öffnet sie */
const allRenderer = L.canvas({ padding: .3 });
const allLayer = L.featureGroup().addTo(map);
function visibleTours() {
  return tours.filter(e => tourKind === 'all' || (tourKind === 'bike') === isBike(e.tags))
    .filter(e => !tourFilterText || ((e.tags.name || '') + ' ' + (e.tags.ref || '') + ' ' + (e.tags.description || '')).toLowerCase().includes(tourFilterText));
}
function drawAllTours() {
  allLayer.clearLayers();
  if (tourMode !== 'view') return;
  visibleTours().filter(e => e.members).forEach(e => {
    const lines = wayLines(e.members);
    if (!lines.length) return;
    const c = routeColor(e.tags).hex;
    if (light(c)) L.polyline(lines, { renderer: allRenderer, color: '#333', weight: 6, opacity: .5, interactive: false }).addTo(allLayer);
    L.polyline(lines, { renderer: allRenderer, color: c, weight: 4, opacity: .9, interactive: false }).addTo(allLayer);
    e._lines = lines;
  });
}
function toursAt(ll) {
  const mPerPx = 40075016 * Math.cos(rad(ll.lat)) / (256 * 2 ** map.getZoom());
  const tol = 22 * mPerPx;
  return visibleTours().filter(e => e._lines).map(e => ({ e, d: nearestOnLines([ll.lat, ll.lng], e._lines).d })).filter(x => x.d < tol).sort((a, b) => a.d - b.d).map(x => x.e);
}
map.on('click', e => {
  if (tab === 'planen' || document.body.classList.contains('nav') || curTour || !allLayer.getLayers().length) return;
  const hit = toursAt(e.latlng); if (!hit.length) return;
  if (hit.length === 1) { showTab('touren'); openTour(hit[0].id); return; }
  const c = $('ctx'), p = map.latLngToContainerPoint(e.latlng);
  c.innerHTML = `<div class="coord">${hit.length} Routen hier – welche?</div>` + hit.slice(0, 12).map(x => `<button data-id="${x.id}" class="pick">${swatch(x.tags)}<span>${esc(x.tags.name || x.tags.ref)}<small>${km(tourLen(x))}</small></span></button>`).join('');
  c.hidden = false;
  const w = c.offsetWidth, h = c.offsetHeight;
  c.style.left = Math.min(innerWidth - w - 8, Math.max(8, p.x - w / 2)) + 'px';
  c.style.top = Math.min(innerHeight - sheetH - h - 8, Math.max(80, p.y + 14)) + 'px';
  c.onclick = ev => { const b = ev.target.closest('button[data-id]'); if (!b) return; c.hidden = true; showTab('touren'); openTour(+b.dataset.id); };
  setTimeout(() => c.hidden = false, 0);
});
let viewTimer;
map.on('moveend', () => {
  if (tab !== 'touren' || tourMode !== 'view' || curTour || document.body.classList.contains('nav')) return;
  clearTimeout(viewTimer); viewTimer = setTimeout(() => loadToursInView(false), 1200);
});

$('tourLoad').onclick = () => { $('tourFilter').value = ''; tourFilterText = ''; tourMode = 'view'; $('tourSort').value = 'near'; loadToursInView(true); };
$('tourFilter').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); searchTours(e.target.value); e.target.blur(); } });
$('tourFilter').addEventListener('input', e => { tourFilterText = e.target.value.trim().toLowerCase(); if (tours.length) { renderTours(); drawAllTours(); } });
$('tourSort').onchange = () => tours.length && renderTours();
let tourWhere = '';
function renderTours(where) {
  if (where) tourWhere = where;
  const sort = $('tourSort').value;
  const o = me ? me.ll : [map.getCenter().lat, map.getCenter().lng];
  tours.forEach(e => { e._dist = e._lines ? nearestOnLines(o, e._lines).d : null; });
  const list = visibleTours().sort((a, b) => sort === 'near' ? (a._dist ?? 1e9) - (b._dist ?? 1e9) || tourLen(a) - tourLen(b) : sort === 'len' ? (tourLen(a) || 1e9) - (tourLen(b) || 1e9) : sort === 'lenD' ? tourLen(b) - tourLen(a) : ('' + (a.tags.name || a.tags.ref)).localeCompare(b.tags.name || b.tags.ref, 'de', { numeric: true }));
  const rows = list.slice(0, 300);
  $('tourList').innerHTML = `<p class="small">${list.length} Routen ${esc(tourWhere)}${list.length > 300 ? ' – die ersten 300' : ''}${tourMode === 'view' && map.getZoom() >= 12 ? ' · auf der Karte antippbar' : ''}</p>` +
    (rows.length ? rows.map(e => {
      const t = e.tags, bike = isBike(t), c = routeColor(t), L0 = tourLen(e);
      const near = e._dist == null ? '' : e._dist < 60 ? (me ? 'du bist dran' : 'hier') : km(e._dist) + ' entfernt';
      const sub = [c.name, bike ? 'Rad' : 'Wandern', t.roundtrip === 'yes' ? 'Rundweg' : '', near].filter(Boolean).join(' · ');
      return `<div class="it">${swatch(t)}<button class="open" data-id="${e.id}"><b>${esc(t.name || t.ref)}</b><small>${esc(sub)}</small></button><span class="km">${L0 ? km(L0) : ''}</span></div>`;
    }).join('') : '<p class="empty">Keine passenden Routen gefunden. Verschiebe die Karte oder probiere einen anderen Namen.</p>');
}
$('tourList').onclick = e => { const b = e.target.closest('button.open'); if (b) openTour(+b.dataset.id); };

let curTour = null;
async function openTour(id, full) {
  const meta = tours.find(e => e.id === id) || { tags: {} };
  $('tourList').hidden = true; $('tourCtl').hidden = true; $('tourQuickBox').hidden = true; const d = $('tourDetail'); d.hidden = false; $('panes').scrollTop = 0;
  if (sheetH < SNAP()[1] - 5) snapSheet(1);
  d.innerHTML = `<button class="btn ghost small" id="tBack">‹ Zurück zur Liste</button><h2>${esc(meta.tags.name || meta.tags.ref || 'Route')}</h2><p class="empty">Lade Verlauf …</p>`;
  $('tBack').onclick = () => closeTour();
  try {
    let partial = false, rel = meta.members && !meta._clipped ? meta : null;
    if (!rel) {
      const long = (+meta.tags.len || 0) > 150000 || /^(iwn|nwn|icn|ncn)$/.test(meta.tags.network || '');
      if (long) { // sehr lange Route: nur ca. 40 km um den Kartenausschnitt
        const c = map.getCenter(), dLat = .36, dLon = .6;
        rel = (await overpass(`[out:json][timeout:90];relation(${id});out geom(${c.lat - dLat},${c.lng - dLon},${c.lat + dLat},${c.lng + dLon});`)).elements[0];
        partial = true;
      } else rel = (await overpass(`[out:json][timeout:90];relation(${id});out geom;`)).elements[0];
    }
    if (!rel) throw 0;
    let lines = wayLines(rel.members);
    const subs = rel.members.filter(m => m.type === 'relation');
    if (!lines.length && subs.length) { // Fernweg aus Etappen
      if (full !== true) return showStages(rel);
      d.querySelector('.empty').textContent = `Lade alle ${subs.length} Etappen …`;
      const all = (await overpass(`[out:json][timeout:120];relation(${id});rel(r);out geom;`)).elements;
      lines = all.flatMap(r => wayLines(r.members));
      if (!lines.length) throw 0;
    }
    const t = rel.tags || {}, bike = isBike(t), col = routeColor(t);
    const len = lines.reduce((s, l) => s + lineLen(l), 0);
    tourLayer.clearLayers(); map.removeLayer(allLayer);
    L.polyline(lines, { color: light(col.hex) ? '#333' : '#fff', weight: 11, opacity: .9, interactive: false }).addTo(tourLayer);
    const pl = L.polyline(lines, { color: col.hex, weight: 7, opacity: 1 }).addTo(tourLayer);
    map.fitBounds(pl.getBounds(), { paddingTopLeft: [20, 120], paddingBottomRight: [20, sheetH + 20] });
    curTour = { name: t.name || t.ref || 'Route', mode: bike ? 'bike' : 'hike', lines, len, osm: id, tags: t };
    const time = len / SPEED[curTour.mode];
    d.innerHTML = `<button class="btn ghost small" id="tBack">‹ Zurück zur Liste</button>
      <div class="thead">${swatch(t)}<h2>${esc(curTour.name)}</h2></div>
      <div class="meta">${esc([col.name && 'Markierung ' + col.name, bike ? 'Radroute' : 'Wanderroute', t.roundtrip === 'yes' && 'Rundweg', t.ref && 'Nr. ' + t.ref, NET[t.network], t.operator].filter(Boolean).join(' · '))}</div>
      <div class="stats"><div><b>${km(len)}</b><span>${partial ? 'Abschnitt' : 'Länge'}</span></div><div><b>${dur(time)}</b><span>${bike ? 'bei 16 km/h' : 'bei 4,5 km/h'}</span></div><div><b>${bike ? dur(len / SPEED.hike) : dur(len / SPEED.bike)}</b><span>${bike ? 'zu Fuß' : 'mit dem Rad'}</span></div></div>
      ${t.description ? `<p>${esc(t.description)}</p>` : ''}
      ${t.from || t.to ? `<p>${esc([t.from && 'Von ' + t.from, t.to && 'nach ' + t.to].filter(Boolean).join(' '))}</p>` : ''}
      ${t.website ? `<p><a href="${esc(/^https?:/.test(t.website) ? t.website : 'https://' + t.website)}" target="_blank" rel="noopener">Offizielle Seite der Route</a></p>` : ''}
      <div class="row wrap">
        <button class="btn go" id="tGo">Route starten</button>
        <button class="btn" id="tSave">Speichern</button>
        <button class="btn ghost" id="tGpx">GPX</button>
        <button class="btn ghost" id="tOff">Offline speichern</button>
        <button class="btn ghost" id="tNear">Orte entlang</button>
      </div>
      ${partial ? `<p class="small"><b>Sehr lange Route</b>${meta.tags.len ? ` (gesamt ca. ${km(+meta.tags.len)})` : ''} – gezeigt wird der Abschnitt im Umkreis von ca. 40 km.</p>` : ''}
      <p class="small">Quelle: OpenStreetMap. Hat eine Route Varianten oder Abstecher, sind sie in der Länge enthalten.</p>`;
    $('tBack').onclick = () => closeTour();
    $('tGo').onclick = () => startNav({ name: curTour.name, mode: curTour.mode, lines: curTour.lines, len: curTour.len });
    $('tSave').onclick = async () => { await saveRoute({ id: uid(), name: curTour.name, mode: curTour.mode, lines: curTour.lines, len: curTour.len, src: 'OSM ' + id, created: Date.now() }); toast('Unter „Meine“ gespeichert'); };
    $('tGpx').onclick = () => exportGpx(curTour.name, curTour.lines, 'trk');
    $('tOff').onclick = () => offlineRoute(curTour.name, curTour.lines);
    $('tNear').onclick = () => { const bo = pl.getBounds(); showTab('entdecken'); discover(bo.getCenter(), Math.min(10000, Math.max(2000, hav([bo.getSouth(), bo.getWest()], [bo.getNorth(), bo.getEast()]) / 2))); };
  } catch {
    d.innerHTML = `<button class="btn ghost small" id="tBack">‹ Zurück zur Liste</button><p class="empty">Verlauf konnte nicht geladen werden.</p>`;
    $('tBack').onclick = () => closeTour();
  }
}
async function showStages(rel) {
  const t = rel.tags || {}, d = $('tourDetail');
  d.innerHTML = `<button class="btn ghost small" id="tBack">‹ Zurück zur Liste</button><div class="thead">${swatch(t)}<h2>${esc(t.name || t.ref || 'Fernweg')}</h2></div><p class="empty">Lade Etappen …</p>`;
  $('tBack').onclick = () => closeTour();
  try {
    const st = (await queryTours(`relation(${rel.id});rel(r);`)).filter(e => e.id !== rel.id && e.tags);
    const order = rel.members.filter(m => m.type === 'relation').map(m => m.ref);
    st.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    st.forEach(e => { if (!tours.some(x => x.id === e.id)) tours.push(e); });
    const total = st.reduce((s, e) => s + tourLen(e), 0);
    d.innerHTML = `<button class="btn ghost small" id="tBack">‹ Zurück zur Liste</button>
      <div class="thead">${swatch(t)}<h2>${esc(t.name || t.ref || 'Fernweg')}</h2></div>
      <div class="meta">${esc([routeColor(t).name && 'Markierung ' + routeColor(t).name, isBike(t) ? 'Radfernweg' : 'Fernwanderweg', NET[t.network], st.length + ' Etappen'].filter(Boolean).join(' · '))}</div>
      ${total ? `<div class="stats"><div><b>${km(total)}</b><span>gesamt</span></div><div><b>${st.length}</b><span>Etappen</span></div><div><b>${km(total / Math.max(1, st.length))}</b><span>pro Etappe</span></div></div>` : ''}
      ${t.description ? `<p>${esc(t.description)}</p>` : ''}
      ${st.length <= 60 ? '<div class="row"><button class="btn wide" id="tFull">Gesamte Strecke auf der Karte</button></div>' : '<p class="small">Sehr lange Route – bitte einzelne Etappen öffnen.</p>'}
      <h3>Etappen</h3>
      <div class="list">${st.map((e, i) => `<div class="it">${swatch(e.tags)}<button class="open" data-id="${e.id}"><b>${esc(e.tags.name || e.tags.ref || 'Etappe ' + (i + 1))}</b><small>${esc([e.tags.from, e.tags.to].filter(Boolean).join(' → '))}</small></button><span class="km">${tourLen(e) ? km(tourLen(e)) : ''}</span></div>`).join('')}</div>`;
    $('tBack').onclick = () => closeTour();
    if ($('tFull')) $('tFull').onclick = () => openTour(rel.id, true);
    d.querySelector('.list').onclick = e => { const b = e.target.closest('button.open'); if (b) openTour(+b.dataset.id); };
  } catch { d.querySelector('.empty').textContent = 'Etappen konnten nicht geladen werden.'; }
}
function closeTour(quiet) {
  $('tourDetail').hidden = true; $('tourList').hidden = false; $('tourCtl').hidden = false; $('tourQuickBox').hidden = false; tourLayer.clearLayers();
  if (!map.hasLayer(allLayer)) allLayer.addTo(map);
  const was = curTour; curTour = null;
  if (was && !quiet && tourMode === 'view') { lastViewKey = ''; clearTimeout(viewTimer); viewTimer = setTimeout(() => loadToursInView(false), 1200); }
}

/* ---------- Routenplaner ---------- */
const plan = { mode: 'hike', wps: [], line: [], ele: [], len: 0, asc: 0, time: 0, busy: false, hist: [] };
const planLine = L.polyline([], { color: '#c2417f', weight: 6, opacity: .9 }).addTo(planLayer);
const planCasing = L.polyline([], { color: '#fff', weight: 10, opacity: .8, interactive: false }).addTo(planLayer);
planCasing.bringToBack();
$('planMode').onclick = e => {
  const m = e.target.dataset.m; if (!m) return; plan.mode = m;
  [...$('planMode').children].forEach(b => b.classList.toggle('on', b.dataset.m === m));
  planLine.setStyle({ color: m === 'bike' ? '#0a63c9' : '#c2417f' });
  drawPlan(); routePlan();
};
map.on('click', e => {
  if (map._wkSkipClick && Date.now() - map._wkSkipClick < 600) return;
  if (tab !== 'planen' || document.body.classList.contains('nav')) return;
  addWp([e.latlng.lat, e.latlng.lng]);
});
function pushHist() { plan.hist.push(JSON.stringify(plan.wps)); if (plan.hist.length > 50) plan.hist.shift(); }
function addWp(pt) { pushHist(); plan.wps.push(pt); drawPlan(); routePlan(); }
let wpMarkers = [];
function drawPlan() {
  wpMarkers.forEach(m => planLayer.removeLayer(m)); wpMarkers = [];
  plan.wps.forEach((p, i) => {
    const n = plan.wps.length, cls = i === 0 ? 'start' : i === n - 1 && n > 1 ? 'end' : plan.mode;
    const icon = L.divIcon({ className: '', html: `<div class="wp ${cls}">${i === 0 ? 'A' : i === n - 1 && n > 1 ? 'B' : i}</div>`, iconSize: [26, 26], iconAnchor: [13, 13] });
    const m = L.marker(p, { icon, draggable: true, zIndexOffset: 500 }).addTo(planLayer);
    m.on('dragend', () => { pushHist(); const ll = m.getLatLng(); plan.wps[i] = [ll.lat, ll.lng]; drawPlan(); routePlan(); });
    m.on('click', () => { pushHist(); plan.wps.splice(i, 1); drawPlan(); routePlan(); });
    wpMarkers.push(m);
  });
  $('planHint').hidden = plan.wps.length > 1;
}
let routeSeq = 0;
async function routeLeg(pts, mode) {
  const lonlats = pts.map(p => `${p[1].toFixed(6)},${p[0].toFixed(6)}`);
  try { // BRouter: liefert Höhenprofil
    const prof = mode === 'bike' ? 'trekking' : 'hiking-mountain';
    const j = await getJSON(`https://brouter.de/brouter?lonlats=${lonlats.join('|')}&profile=${prof}&alternativeidx=0&format=geojson`, {}, 25000);
    const f = j.features[0], c = f.geometry.coordinates;
    let surf = null;
    try {
      const msg = f.properties.messages, hd = msg[0], iD = hd.indexOf('Distance'), iW = hd.indexOf('WayTags');
      if (iD >= 0 && iW >= 0) { surf = { path: 0, track: 0, cycle: 0, road: 0 }; msg.slice(1).forEach(r => { surf[surfaceOf(r[iW] || '')] += +r[iD] || 0; }); }
    } catch {}
    return { line: c.map(x => [x[1], x[0]]), ele: c.map(x => x[2] ?? null), len: +f.properties['track-length'], asc: +f.properties['filtered ascend'] || 0, surf };
  } catch {
    const prof = mode === 'bike' ? 'routed-bike/route/v1/bike' : 'routed-foot/route/v1/foot';
    const j = await getJSON(`https://routing.openstreetmap.de/${prof}/${lonlats.join(';')}?overview=full&geometries=geojson`, {}, 25000);
    const r = j.routes[0];
    return { line: r.geometry.coordinates.map(x => [x[1], x[0]]), ele: [], len: r.distance, asc: 0 };
  }
}
async function routePlan() {
  const seq = ++routeSeq;
  if (plan.wps.length < 2) { plan.line = []; plan.ele = []; plan.len = 0; planLine.setLatLngs([]); planCasing.setLatLngs([]); renderPlanStats(); return; }
  $('planStats').innerHTML = '<div style="grid-column:1/-1"><span>Berechne Route …</span></div>';
  try {
    const r = await routeLeg(plan.wps, plan.mode);
    if (seq !== routeSeq) return;
    Object.assign(plan, r, { time: r.len / SPEED[plan.mode] + (plan.mode === 'hike' ? r.asc / 600 * 3600 : r.asc / 400 * 3600 * .5) });
  } catch {
    if (seq !== routeSeq) return;
    plan.line = plan.wps.slice(); plan.ele = []; plan.len = lineLen(plan.line); plan.asc = 0; plan.time = plan.len / SPEED[plan.mode];
    toast('Routenberechnung gerade nicht erreichbar (überlastet?) – Luftlinie wird gezeigt');
  }
  planLine.setLatLngs(plan.line); planCasing.setLatLngs(plan.line);
  renderPlanStats();
}
function renderPlanStats() {
  const has = plan.wps.length > 1 && plan.line.length;
  $('planStats').innerHTML = has ? `<div><b>${km(plan.len)}</b><span>Strecke</span></div><div><b>${dur(plan.time)}</b><span>Gehzeit${plan.mode === 'bike' ? ' (Rad)' : ''}</span></div><div><b>${Math.round(plan.asc)} m</b><span>Anstieg</span></div>` : '';
  drawProfile($('profile'), has ? plan.line : [], has ? plan.ele : []);
  $('planSave').disabled = $('planGo').disabled = $('planOff').disabled = !has;
}
function drawProfile(cv, line, ele) {
  if (!line.length || !ele.length || ele.every(v => v == null)) { cv.hidden = true; return; }
  cv.hidden = false;
  const W = cv.clientWidth || 300, H = 110, dpr = devicePixelRatio || 1;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const d = [0]; for (let i = 1; i < line.length; i++) d.push(d[i - 1] + hav(line[i - 1], line[i]));
  const e = ele.map(v => v ?? 0), lo = Math.min(...e), hi = Math.max(...e), span = Math.max(10, hi - lo), tot = d[d.length - 1] || 1;
  const X = v => 34 + v / tot * (W - 44), Y = v => H - 18 - (v - lo) / span * (H - 32);
  const ink = getComputedStyle(document.body).color;
  g.beginPath(); g.moveTo(X(0), H - 18); e.forEach((v, i) => g.lineTo(X(d[i]), Y(v))); g.lineTo(X(tot), H - 18); g.closePath();
  g.fillStyle = 'rgba(194,65,127,.25)'; g.fill();
  g.beginPath(); e.forEach((v, i) => i ? g.lineTo(X(d[i]), Y(v)) : g.moveTo(X(d[i]), Y(v))); g.strokeStyle = '#c2417f'; g.lineWidth = 2; g.stroke();
  g.fillStyle = ink; g.font = '11px -apple-system,sans-serif';
  g.fillText(Math.round(hi) + ' m', 2, Y(hi) + 4); g.fillText(Math.round(lo) + ' m', 2, Y(lo));
  g.fillText('0', X(0), H - 4); g.textAlign = 'right'; g.fillText(km(tot), X(tot), H - 4);
}
$('planUndo').onclick = () => { if (!plan.hist.length) return; plan.wps = JSON.parse(plan.hist.pop()); drawPlan(); routePlan(); };
$('planLoop').onclick = () => { if (plan.wps.length < 2) return toast('Erst mindestens zwei Punkte setzen'); pushHist(); plan.wps.push(plan.wps[0].slice()); drawPlan(); routePlan(); };
$('planRev').onclick = () => { pushHist(); plan.wps.reverse(); drawPlan(); routePlan(); };
$('planClear').onclick = () => { pushHist(); plan.wps = []; drawPlan(); routePlan(); };
$('planSave').onclick = async () => {
  const name = $('planName').value.trim() || `${plan.mode === 'bike' ? 'Radtour' : 'Wanderung'} ${new Date().toLocaleDateString('de-DE')}`;
  await saveRoute({ id: uid(), name, mode: plan.mode, lines: [plan.line], ele: plan.ele, wps: plan.wps, len: plan.len, asc: plan.asc, time: plan.time, created: Date.now() });
  $('planName').value = ''; toast(`„${name}“ gespeichert`);
};
$('planOff').onclick = () => offlineRoute($('planName').value.trim() || 'Geplante Route', [plan.line]);
$('planGo').onclick = () => startNav({ name: $('planName').value.trim() || 'Geplante Route', mode: plan.mode, lines: [plan.line], len: plan.len });

/* ---------- Rundweg-Beschreibung (Stil wie AllTrails) ---------- */
const SURF = { path: ['Pfade', '#7a5230'], track: ['Feld- & Waldwege', '#c9a227'], cycle: ['Radwege', '#2f80d1'], road: ['Straße', '#8a8f94'] };
function surfaceOf(tags) {
  const h = (tags.match(/highway=(\w+)/) || [])[1] || '', sf = (tags.match(/surface=(\w+)/) || [])[1] || '';
  if (/^(path|footway|bridleway|steps|pedestrian)$/.test(h)) return /asphalt|paved|concrete|paving/.test(sf) && h !== 'path' ? 'road' : 'path';
  if (h === 'track') return /asphalt|concrete|paved/.test(sf) ? 'road' : 'track';
  if (h === 'cycleway') return 'cycle';
  return 'road';
}
function difficulty(l) {
  const k = l.len / 1000, s = l.mode === 'bike' ? k / 3.5 + l.asc / 120 : k + l.asc / 100;
  return s < 9 ? ['Leicht', 'easy'] : s < 18 ? ['Mittel', 'mod'] : ['Schwer', 'hard'];
}
function loopSvg(line, color) {
  const la = line.map(p => p[0]), lo = line.map(p => p[1]), k = Math.cos(rad(la[0]));
  const minX = Math.min(...lo) * k, maxX = Math.max(...lo) * k, minY = Math.min(...la), maxY = Math.max(...la);
  const s = 52 / Math.max(maxX - minX, maxY - minY, 1e-9), ox = (64 - (maxX - minX) * s) / 2, oy = (64 - (maxY - minY) * s) / 2;
  const step = Math.max(1, Math.floor(line.length / 120));
  const d = line.filter((_, i) => i % step === 0 || i === line.length - 1).map((p, i) => `${i ? 'L' : 'M'}${(ox + (p[1] * k - minX) * s).toFixed(1)} ${(oy + (maxY - p[0]) * s).toFixed(1)}`).join('');
  const st = line[0], sx = ox + (st[1] * k - minX) * s, sy = oy + (maxY - st[0]) * s;
  return `<svg class="mini" viewBox="0 0 64 64"><path d="${d}" fill="none" stroke="${color}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4" fill="#1e9e5a" stroke="#fff" stroke-width="1.5"/></svg>`;
}
const LAND = { forest: 'Wald', heath: 'Heide', moor: 'Moor', fields: 'Felder & Wiesen', village: 'Ortschaft', water: 'See' };
function landOf(t) {
  if (t.landuse === 'forest' || t.natural === 'wood') return 'forest';
  if (t.natural === 'heath') return 'heath';
  if (t.natural === 'wetland' || t.natural === 'bog' || t.natural === 'moor') return 'moor';
  if (/^(farmland|meadow|grass|orchard|farmyard)$/.test(t.landuse || '') || t.natural === 'grassland') return 'fields';
  if (/^(residential|village_green|commercial|retail)$/.test(t.landuse || '')) return 'village';
  if (t.natural === 'water') return 'water';
  return null;
}
const POI_KIND = t => t.man_made === 'windmill' || t.historic === 'windmill' ? 'Windmühle' : t.man_made === 'watermill' || t.historic === 'watermill' ? 'Wassermühle'
  : t.tourism === 'viewpoint' ? 'Aussichtspunkt' : t.tourism === 'museum' ? 'Museum' : t.tourism === 'picnic_site' ? 'Picknickplatz' : t.leisure === 'bird_hide' ? 'Vogelbeobachtung'
  : t.amenity === 'cafe' ? 'Café' : t.amenity === 'restaurant' ? 'Restaurant' : t.amenity === 'biergarten' ? 'Biergarten' : t.amenity === 'pub' ? 'Kneipe' : t.amenity === 'ice_cream' ? 'Eis'
  : t.historic === 'castle' ? 'Burg' : t.historic === 'fort' ? 'Festung' : t.historic === 'church' || t.amenity === 'place_of_worship' ? 'Kirche' : t.historic === 'archaeological_site' ? 'Bodendenkmal'
  : t.historic === 'memorial' ? 'Denkmal' : t.historic === 'wayside_cross' || t.historic === 'wayside_shrine' ? 'Wegkreuz' : t.historic === 'boundary_stone' ? 'Grenzstein' : t.historic ? 'Historisch'
  : t.man_made === 'tower' ? 'Turm' : t.tourism === 'artwork' ? 'Kunstwerk' : t.tourism === 'attraction' ? 'Sehenswürdigkeit' : 'Ort';
const EATS = /Café|Restaurant|Biergarten|Kneipe|Eis/;
async function enrichLoop(l) {
  const n = l.line.length, step = Math.max(1, Math.floor(n / 40));
  const pts = l.line.filter((_, i) => i % step === 0).map(p => p[0].toFixed(5) + ',' + p[1].toFixed(5)).join(',');
  const samples = []; for (let i = 1; i <= 12; i++) samples.push(l.line[Math.floor(i * (n - 1) / 13)]);
  const ql = `[out:json][timeout:45];
(node(around:120,${pts})["tourism"~"^(viewpoint|attraction|museum|picnic_site|artwork)$"];
 node(around:120,${pts})["historic"]["name"];
 node(around:90,${pts})["amenity"~"^(cafe|restaurant|biergarten|pub|ice_cream)$"];
 nwr(around:150,${pts})["man_made"~"^(windmill|watermill|tower)$"];
 nwr(around:150,${pts})["historic"~"^(windmill|castle|fort|church)$"];
 node(around:120,${pts})["leisure"="bird_hide"];);
out tags center 40;
node(around:600,${pts})["place"~"^(town|village|hamlet|suburb)$"];out tags center 20;
way(around:60,${pts})["waterway"~"^(river|canal|stream)$"]["name"];out tags 6;
${samples.map((p, i) => `is_in(${p[0].toFixed(5)},${p[1].toFixed(5)})->.a;area.a[~"^(landuse|natural|leisure|boundary)$"~"."];out tags;make s n=${i};out;`).join('\n')}`;
  const d = await overpass(ql);
  const pois = [], places = [], rivers = new Set(), land = {}, reserves = new Set();
  let cur = new Set();
  for (const e of d.elements) {
    const t = e.tags || {};
    if (e.type === 's') { cur.forEach(k => land[k] = (land[k] || 0) + 1); cur = new Set(); continue; }
    if (e.type === 'area') {
      const k = landOf(t); if (k) cur.add(k);
      if ((t.leisure === 'nature_reserve' || t.boundary === 'protected_area' || t.boundary === 'national_park') && t.name) reserves.add(t.name);
      continue;
    }
    if (t.place) { const c = e.center || e; places.push({ name: t.name, ll: [c.lat, c.lon], place: t.place }); continue; }
    if (t.waterway) { rivers.add(t.name); continue; }
    const c = e.center || e; if (c.lat == null) continue;
    pois.push({ kind: POI_KIND(t), name: t.name || '', ll: [c.lat, c.lon] });
  }
  // Orte in Reihenfolge entlang der Runde, ohne den Startort
  const startPl = places.slice().sort((a, b) => hav(a.ll, l.start) - hav(b.ll, l.start))[0];
  const along = places.filter(p => p.name && p !== startPl && nearestOnLines(p.ll, [l.line]).d < 700)
    .map(p => ({ ...p, a: nearestOnLines(p.ll, [l.line]).along })).sort((a, b) => a.a - b.a);
  const uniq = []; along.forEach(p => { if (!uniq.some(q => q.name === p.name)) uniq.push(p); });
  // Doppelte POIs (z. B. Mühle als Knoten und Fläche) zusammenfassen
  const pu = []; pois.forEach(p => { if (!pu.some(q => q.kind === p.kind && hav(q.ll, p.ll) < 60)) pu.push(p); });
  l.info = { pois: pu, via: uniq.slice(0, 2).map(p => p.name), startName: startPl?.name, rivers: [...rivers].slice(0, 2), reserves: [...reserves].slice(0, 2), land, samples: samples.length };
  return l;
}
function loopTitle(l) {
  const i = l.info;
  if (i && i.via.length === 2) return `Runde über ${i.via[0]} und ${i.via[1]}`;
  if (i && i.via.length === 1) return `Runde über ${i.via[0]}`;
  if (i && i.rivers.length) return `Runde an der ${i.rivers[0]}`;
  if (i && i.reserves.length) return `Runde durchs ${i.reserves[0]}`;
  return `Runde Richtung ${dirName(l.dir)}`;
}
function loopTags(l) {
  const t = ['Rundweg'], i = l.info;
  if (i) {
    Object.entries(i.land).filter(([k, v]) => v / i.samples >= .2 && k !== 'village' && k !== 'water').sort((a, b) => b[1] - a[1]).forEach(([k]) => t.push(LAND[k]));
    if (i.rivers.length) t.push('Am Wasser');
    if (i.reserves.length) t.push('Naturschutzgebiet');
    if (i.pois.some(p => EATS.test(p.kind))) t.push('Einkehr');
    if (i.pois.some(p => p.kind === 'Aussichtspunkt')) t.push('Aussicht');
    if (i.pois.some(p => /mühle/i.test(p.kind))) t.push('Mühle');
  }
  const s = l.surf, tot = s ? Object.values(s).reduce((a, b) => a + b, 0) : 0;
  if (tot) { if (s.road / tot < .2) t.push('Ruhige Wege'); else if (s.road / tot > .5) t.push('Viel Asphalt'); }
  if (l.asc < 30) t.push('Flach');
  if (l.dup < .08) t.push('Ohne Wiederholung');
  return t;
}
const joinDe = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1];
function loopText(l) {
  const [dname] = difficulty(l), i = l.info, out = [];
  const adj = { Leicht: 'Leichter', Mittel: 'Mittelschwerer', Schwer: 'Anspruchsvoller' }[dname];
  out.push(`${adj} ${l.mode === 'bike' ? 'Rad-Rundweg' : 'Rundweg'} über ${km(l.len)}${i?.startName ? ` ab ${i.startName}` : ''}, Dauer etwa ${dur(l.time)}.`);
  if (i) {
    const land = Object.entries(i.land).filter(([k, v]) => v / i.samples >= .15 && k !== 'water').sort((a, b) => b[1] - a[1]).map(([k]) => ({ forest: 'Wald', heath: 'Heide', moor: 'Moor', fields: 'Felder und Wiesen', village: 'Ortschaften' })[k]);
    let s = land.length ? `Die Strecke führt ${land.length === 1 && land[0] === 'Ortschaften' ? 'überwiegend durch Ortschaften' : 'durch ' + joinDe(land.slice(0, 3))}` : 'Die Strecke führt durch die offene Landschaft';
    if (i.rivers.length) s += `, ein Stück entlang ${i.rivers.length > 1 ? 'von ' + joinDe(i.rivers) : 'der ' + i.rivers[0]}`;
    if (i.reserves.length) s += ` und durch das Schutzgebiet „${i.reserves[0]}“`;
    out.push(s + '.');
    const see = i.pois.filter(p => !EATS.test(p.kind) && p.kind !== 'Wegkreuz' && p.kind !== 'Grenzstein').slice(0, 4).map(p => p.name ? `${p.kind} „${p.name}“` : p.kind);
    if (see.length) out.push(`Unterwegs: ${joinDe(see)}.`);
    const eat = i.pois.filter(p => EATS.test(p.kind)).slice(0, 2).map(p => p.name ? `${p.name} (${p.kind})` : p.kind);
    if (eat.length) out.push(`Einkehr: ${joinDe(eat)}.`);
  }
  const s = l.surf, tot = s ? Object.values(s).reduce((a, b) => a + b, 0) : 0;
  if (tot) {
    const parts = Object.entries(s).filter(([, v]) => v / tot >= .1).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${Math.round(v / tot * 100)} % ${SURF[k][0]}`);
    out.push(`Wege: ${joinDe(parts)}.`);
    if (l.mode === 'hike' && s.road / tot < .3 && l.asc < 60 && l.len < 9000) out.push('Ruhig, flach und gut für Familien geeignet.');
    if (l.mode === 'bike' && (s.path / tot) > .3) out.push('Teilweise schmale Pfade – eher fürs Trekking- oder Mountainbike.');
  }
  if (l.dup > .2) out.push(`Etwa ${Math.round(l.dup * 100)} % der Strecke gehst du hin und zurück auf demselben Weg.`);
  return out.join(' ');
}
function surfBar(l) {
  const s = l.surf, tot = s ? Object.values(s).reduce((a, b) => a + b, 0) : 0;
  if (!tot) return '';
  const e = Object.entries(s).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  return `<div class="surf">${e.map(([k, v]) => `<i style="width:${(v / tot * 100).toFixed(1)}%;background:${SURF[k][1]}"></i>`).join('')}</div>
    <div class="surfl">${e.filter(([, v]) => v / tot >= .05).map(([k, v]) => `<span><i style="background:${SURF[k][1]}"></i>${SURF[k][0]} ${Math.round(v / tot * 100)} %</span>`).join('')}</div>`;
}

/* ---------- Rundwege ab Standort ---------- */
const rund = { mode: 'hike', km: 7, from: 'me', loops: [], sel: -1, busy: false };
const LOOP_COLORS = ['#c2417f', '#0a63c9', '#f08c00', '#1e9e5a', '#7b3fc4', '#e0322b'];
const rundLayer = L.featureGroup().addTo(map);
$('rundPresets').innerHTML = [3, 5, 7, 10, 15, 20, 30, 40].map(k => `<button class="chip" data-k="${k}">${k} km</button>`).join('');
function setRundKm(k) {
  rund.km = k; $('rundKm').value = k; $('rundKmOut').textContent = k + ' km';
  [...$('rundPresets').children].forEach(b => b.classList.toggle('on', +b.dataset.k === k));
  ls.set('rundKm', k);
}
setRundKm(ls.get('rundKm', 7));
$('rundKm').oninput = e => setRundKm(+e.target.value);
$('rundPresets').onclick = e => { const k = +e.target.dataset.k; if (k) setRundKm(k); };
$('rundMode').onclick = e => { const m = e.target.dataset.m; if (!m) return; rund.mode = m; [...$('rundMode').children].forEach(b => b.classList.toggle('on', b.dataset.m === m)); };
$('rundFrom').onclick = e => { const f = e.target.dataset.f; if (!f) return; rund.from = f; [...$('rundFrom').children].forEach(b => b.classList.toggle('on', b.dataset.f === f)); };

/* Punkt in Entfernung d (m) und Richtung b (Grad) */
function dest(p, d, b) {
  const dr = d / R, br = rad(b), la = rad(p[0]), lo = rad(p[1]);
  const la2 = Math.asin(Math.sin(la) * Math.cos(dr) + Math.cos(la) * Math.sin(dr) * Math.cos(br));
  const lo2 = lo + Math.atan2(Math.sin(br) * Math.sin(dr) * Math.cos(la), Math.cos(dr) - Math.sin(la) * Math.sin(la2));
  return [la2 * 180 / Math.PI, lo2 * 180 / Math.PI];
}
/* Wegpunkte auf einem Kreis, der durch den Start geht – ergibt eine Runde in Richtung dir */
function loopWps(start, len, dir) {
  const r = len / (2 * Math.PI), c = dest(start, r, dir);
  const back = (dir + 180) % 360, wps = [start];
  for (const a of [70, 145, 215, 290]) wps.push(dest(c, r, (back + a) % 360));
  wps.push(start);
  return wps;
}
/* Anteil der Strecke, die doppelt gelaufen wird (Hin und zurück auf demselben Weg) */
function overlap(line) {
  const pts = []; let acc = 0;
  for (let i = 1; i < line.length; i++) { const d = hav(line[i - 1], line[i]); acc += d; if (!pts.length || acc - pts[pts.length - 1].a >= 25) pts.push({ p: line[i], a: acc }); }
  const grid = new Map(), key = p => Math.round(p[0] / .0002) + ':' + Math.round(p[1] / .0003);
  let dup = 0;
  pts.forEach(q => {
    const k = key(q.p).split(':').map(Number);
    let hit = false;
    for (let dx = -1; dx <= 1 && !hit; dx++) for (let dy = -1; dy <= 1 && !hit; dy++)
      (grid.get((k[0] + dx) + ':' + (k[1] + dy)) || []).forEach(o => { if (!hit && q.a - o.a > 150 && hav(q.p, o.p) < 22) hit = true; });
    if (hit) dup++;
    const kk = key(q.p); (grid.get(kk) || grid.set(kk, []).get(kk)).push(q);
  });
  return pts.length ? dup / pts.length : 0;
}
async function oneLoop(start, target, dir, mode) {
  let guess = target / (mode === 'bike' ? 1.2 : 1.3) / .93, best = null; // .93: Vieleck statt Kreis
  for (let tries = 0; tries < 3; tries++) {
    const wps = loopWps(start, guess, dir);
    let r;
    try { r = await routeLeg(wps, mode); } catch { return best; }
    const cand = { ...r, wps, dir, err: Math.abs(r.len - target) / target };
    if (!best || cand.err < best.err) best = cand;
    if (cand.err < .08) break;
    guess *= target / r.len; // Kreis vergrößern oder verkleinern
  }
  if (best) { best.dup = overlap(best.line); best.time = best.len / SPEED[mode] + (mode === 'hike' ? best.asc / 600 * 3600 : best.asc / 400 * 1800); }
  return best;
}
const DIRS = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
const dirName = d => DIRS[Math.round(d / 45) % 8];
async function findLoops() {
  if (rund.busy) return;
  rund.busy = true; $('rundGo').disabled = true;
  rundLayer.clearLayers(); rund.loops = []; rund.sel = -1;
  try {
    let start;
    if (rund.from === 'me') { $('rundList').innerHTML = '<p class="empty">Suche deinen Standort …</p>'; start = (await Promise.race([needMe(), new Promise(r => setTimeout(() => r(null), 15000))]))?.ll; if (!start) { toast('Kein Standort – ich nehme die Kartenmitte'); } }
    if (!start) { const c = map.getCenter(); start = [c.lat, c.lng]; }
    const target = rund.km * 1000, mode = rund.mode;
    const off = Math.random() * 60, dirs = [0, 60, 120, 180, 240, 300].map(d => (d + off) % 360);
    L.circleMarker(start, { radius: 9, color: '#fff', weight: 3, fillColor: '#1e9e5a', fillOpacity: 1 }).addTo(rundLayer);
    let done = 0;
    $('rundList').innerHTML = `<p class="empty">Berechne Rundwege von ca. ${rund.km} km … 0 von ${dirs.length}</p>`;
    const res = [];
    for (let i = 0; i < dirs.length; i += 3) { // höchstens drei Anfragen gleichzeitig
      const part = await Promise.all(dirs.slice(i, i + 3).map(d => oneLoop(start, target, d, mode).finally(() => { done++; const el = $('rundList').querySelector('.empty'); if (el) el.textContent = `Berechne Rundwege von ca. ${rund.km} km … ${done} von ${dirs.length}`; })));
      res.push(...part.filter(Boolean));
    }
    // Gute Runden: passende Länge, wenig doppelter Weg, nicht zu ähnlich
    const ok = res.filter(l => l.err < .3).sort((a, b) => (a.err + a.dup * 1.5) - (b.err + b.dup * 1.5));
    const pick = [];
    ok.forEach(l => { if (pick.length < 5 && !pick.some(p => overlapBetween(p.line, l.line) > .6)) pick.push(l); });
    rund.loops = pick.map((l, i) => ({ ...l, color: LOOP_COLORS[i], mode, start }));
    drawLoops(); renderLoops();
    try { $('rundList').scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch {}
    const batch = rund.loops;
    (async () => { for (const l of batch) { try { await enrichLoop(l); } catch { l.info = l.info || null; } l.enriched = true; if (rund.loops === batch) renderLoops(); } })();
    if (rund.loops.length) map.fitBounds(rundLayer.getBounds(), { paddingTopLeft: [20, 120], paddingBottomRight: [20, sheetH + 20] });
  } catch {
    $('rundList').innerHTML = '<p class="empty">Der Routendienst antwortet gerade nicht – vermutlich überlastet. Bitte in ein paar Minuten erneut versuchen.</p>';
  } finally { rund.busy = false; $('rundGo').disabled = false; }
}
function overlapBetween(a, b) { // wie viel von b auf a liegt
  const step = Math.max(1, Math.floor(b.length / 60)); let n = 0, hit = 0;
  for (let i = 0; i < b.length; i += step) { n++; if (nearestOnLines(b[i], [a]).d < 30) hit++; }
  return n ? hit / n : 0;
}
function drawLoops() {
  rundLayer.eachLayer(l => { if (l instanceof L.Polyline) rundLayer.removeLayer(l); });
  rund.loops.forEach((l, i) => {
    const sel = rund.sel === i, dim = rund.sel >= 0 && !sel;
    if (sel) L.polyline(l.line, { color: '#fff', weight: 11, opacity: .9, interactive: false }).addTo(rundLayer);
    L.polyline(l.line, { color: l.color, weight: sel ? 7 : 5, opacity: dim ? .25 : .9 }).addTo(rundLayer).on('click', ev => { L.DomEvent.stopPropagation(ev); selectLoop(i); });
  });
}
function renderLoops() {
  if (!rund.loops.length) { $('rundList').innerHTML = '<p class="empty">Hier ließ sich keine passende Runde finden. Probiere eine andere Länge oder „Ab Kartenmitte“ an einem anderen Ort.</p>'; return; }
  $('rundList').innerHTML = `<p class="small">${rund.loops.length} Rundwege gefunden – antippen für Details.</p>` + rund.loops.map((l, i) => {
    const [dn, dc] = difficulty(l), sel = rund.sel === i;
    const tags = loopTags(l);
    return `<div class="lcard ${sel ? 'sel' : ''}" style="--lc:${l.color}">
      <button class="lhead" data-i="${i}">${loopSvg(l.line, l.color)}
        <span class="ltx"><b>${esc(loopTitle(l))}</b>
          <span class="lrow"><span class="diff ${dc}">${dn}</span>${km(l.len)} · ${dur(l.time)}${l.asc ? ` · ↑ ${Math.round(l.asc)} m` : ''}</span>
          <span class="ltags">${tags.slice(0, sel ? 12 : 4).map(t => `<em>${esc(t)}</em>`).join('')}</span>
        </span></button>
      ${sel ? `<div class="lbody">${surfBar(l)}
        <p>${esc(loopText(l))}</p>
        ${l.enriched ? '' : '<p class="small">Lade Infos zur Landschaft und zu Sehenswertem …</p>'}
        ${l.info && l.info.pois.length ? `<div class="lpois">${l.info.pois.slice(0, 8).map((p, j) => `<button data-poi="${j}" data-i="${i}">${esc(p.kind)}${p.name ? ': ' + esc(p.name) : ''}</button>`).join('')}</div>` : ''}
        <div class="row wrap"><button class="btn go" data-a="go" data-i="${i}">Starten</button><button class="btn" data-a="save" data-i="${i}">Speichern</button><button class="btn ghost" data-a="edit" data-i="${i}">Anpassen</button><button class="btn ghost" data-a="gpx" data-i="${i}">GPX</button><button class="btn ghost" data-a="off" data-i="${i}">Offline speichern</button></div>
      </div>` : ''}
    </div>`;
  }).join('') + '<div class="row" style="margin-top:12px"><button class="btn ghost wide" id="rundAgain">Neu suchen (andere Varianten)</button></div>';
  $('rundAgain').onclick = findLoops;
}
function selectLoop(i) {
  rund.sel = rund.sel === i ? -1 : i; drawLoops(); renderLoops();
  if (rund.sel >= 0) { showTab('rund'); map.fitBounds(L.polyline(rund.loops[i].line).getBounds(), { paddingTopLeft: [20, 120], paddingBottomRight: [20, sheetH + 20] }); }
}
$('rundGo').onclick = findLoops;
$('rundList').onclick = async e => {
  const b = e.target.closest('button[data-i]'); if (!b) return;
  const i = +b.dataset.i, l = rund.loops[i], a = b.dataset.a;
  const name = `${loopTitle(l)} (${km(l.len)})`;
  if (b.dataset.poi != null) { const p = l.info.pois[+b.dataset.poi]; map.setView(p.ll, 16); L.popup().setLatLng(p.ll).setContent(esc(p.kind + (p.name ? ': ' + p.name : ''))).openOn(map); return; }
  if (!a) return selectLoop(i);
  if (a === 'go') startNav({ name, mode: l.mode, lines: [l.line], len: l.len });
  if (a === 'save') { await saveRoute({ id: uid(), name, mode: l.mode, lines: [l.line], ele: l.ele, wps: l.wps, len: l.len, asc: l.asc, time: l.time, created: Date.now() }); toast('Unter „Meine“ gespeichert'); }
  if (a === 'gpx') exportGpx(name, [l.line], 'trk');
  if (a === 'off') offlineRoute(name, [l.line]);
  if (a === 'edit') { rundLayer.clearLayers(); showTab('planen'); plan.mode = l.mode; [...$('planMode').children].forEach(x => x.classList.toggle('on', x.dataset.m === l.mode)); plan.wps = l.wps.map(p => p.slice()); $('planName').value = name; drawPlan(); routePlan(); toast('Punkte verschieben, um die Runde anzupassen'); }
};

/* ---------- Gespeicherte Daten ---------- */
let DATA = { routes: [], tracks: [], marks: [] };
async function loadData() {
  for (const k of Object.keys(DATA)) DATA[k] = (await store.get(k)) || [];
  drawMarks(); renderMine();
}
const persist = k => store.set(k, DATA[k]);
async function saveRoute(r) { DATA.routes.unshift(r); await persist('routes'); renderMine(); }

function renderMine() {
  const it = (cls, sym, x, kind) => `<div class="it"><span class="sym ${cls}">${sym}</span><button class="open" data-k="${kind}" data-id="${esc(x.id)}"><b>${esc(x.name)}</b><small>${esc(x.sub)}</small></button><button class="more" data-k="${kind}" data-id="${esc(x.id)}" aria-label="Optionen">⋯</button></div>`;
  $('myRoutes').innerHTML = DATA.routes.length ? DATA.routes.map(r => it(r.mode === 'bike' ? 'bike' : 'hike', r.mode === 'bike' ? 'Rad' : 'W', { id: r.id, name: r.name, sub: [km(r.len), r.time ? dur(r.time) : '', r.src].filter(Boolean).join(' · ') }, 'routes')).join('') : '<p class="empty">Noch keine Routen. Plane eine unter „Planen“ oder speichere eine markierte Tour.</p>';
  $('myTracks').innerHTML = DATA.tracks.length ? DATA.tracks.map(t => it('trk', 'REC', { id: t.id, name: t.name, sub: `${km(t.len)} · ${dur(t.dur / 1000)} · ${new Date(t.created).toLocaleDateString('de-DE')}` }, 'tracks')).join('') : '<p class="empty">Tippe auf den roten Knopf rechts, um deine Strecke aufzuzeichnen.</p>';
  $('myMarks').innerHTML = DATA.marks.length ? DATA.marks.map(m => `<div class="it"><span class="sym" style="background:${esc(m.color)}">${m.photo ? '📷' : '●'}</span><button class="open" data-k="marks" data-id="${esc(m.id)}"><b>${esc(m.name || 'Markierung')}</b><small>${esc(m.note || `${m.lat.toFixed(4)}, ${m.lng.toFixed(4)}`)}</small></button></div>`).join('') : '<p class="empty">Lange auf die Karte drücken → „Markierung setzen“.</p>';
}
$('pane-meine').addEventListener('click', e => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const k = b.dataset.k, x = DATA[k].find(v => v.id === b.dataset.id); if (!x) return;
  if (k === 'marks') { map.setView([x.lat, x.lng], 16); showMark(x); return; }
  if (b.classList.contains('more')) return itemMenu(k, x);
  showSaved(x, k);
});
function showSaved(x, k) {
  savedLayer.clearLayers();
  const color = k === 'tracks' ? '#e0322b' : x.mode === 'bike' ? '#0a63c9' : '#c2417f';
  const pl = L.polyline(x.lines, { color, weight: 6, opacity: .9 }).addTo(savedLayer);
  map.fitBounds(pl.getBounds(), { paddingTopLeft: [20, 120], paddingBottomRight: [20, sheetH + 20] });
}
function itemMenu(k, x) {
  modal(`<h2>${esc(x.name)}</h2>
    <div class="row wrap">
      <button class="btn go" data-a="go">Starten</button>
      <button class="btn" data-a="show">Auf Karte</button>
      ${k === 'routes' && x.wps ? '<button class="btn ghost" data-a="edit">Bearbeiten</button>' : ''}
      <button class="btn ghost" data-a="gpx">GPX teilen</button>
      <button class="btn ghost" data-a="off">Offline speichern</button>
      <button class="btn ghost" data-a="ren">Umbenennen</button>
      <button class="btn danger" data-a="del">Löschen</button>
    </div><button class="btn ghost wide" data-a="x">Schließen</button>`, async a => {
    if (a === 'go') { closeModal(); startNav({ name: x.name, mode: x.mode || 'hike', lines: x.lines, len: x.len }); }
    if (a === 'show') { closeModal(); showSaved(x, k); snapSheet(0); }
    if (a === 'edit') { closeModal(); showTab('planen'); plan.mode = x.mode; [...$('planMode').children].forEach(b => b.classList.toggle('on', b.dataset.m === x.mode)); plan.wps = x.wps.map(p => p.slice()); $('planName').value = x.name; drawPlan(); routePlan(); }
    if (a === 'gpx') exportGpx(x.name, x.lines, k === 'tracks' ? 'trk' : 'trk', x.times);
    if (a === 'off') offlineRoute(x.name, x.lines);
    if (a === 'ren') {
      modal(`<h2>Umbenennen</h2><label for="mRen">Name</label><input id="mRen" value="${esc(x.name)}"><div class="row" style="margin-top:12px"><button class="btn wide" data-a="ok">Speichern</button></div>`, async b => {
        if (b === 'ok') { x.name = $('mRen').value.trim() || x.name; await persist(k); renderMine(); closeModal(); }
      });
    }
    if (a === 'del') { DATA[k] = DATA[k].filter(v => v !== x); await persist(k); savedLayer.clearLayers(); renderMine(); closeModal(); toast('Gelöscht'); }
    if (a === 'x') closeModal();
  });
}

/* ---------- Markierungen ---------- */
const COLORS = ['#c2417f', '#e0322b', '#f08c00', '#1e9e5a', '#0a63c9', '#5b3cc4', '#222'];
function drawMarks() {
  markLayer.clearLayers();
  DATA.marks.forEach(m => {
    const icon = L.divIcon({ className: '', html: `<div class="pin" style="background:${esc(m.color)}"></div>`, iconSize: [30, 30], iconAnchor: [4, 30] });
    L.marker([m.lat, m.lng], { icon, zIndexOffset: 400 }).addTo(markLayer).on('click', () => showMark(m));
  });
}
function showMark(m) {
  modal(`${m.photo ? `<img class="big" src="${esc(m.photo)}" alt="">` : ''}<h2>${esc(m.name || 'Markierung')}</h2>
    ${m.note ? `<p>${esc(m.note).replace(/\n/g, '<br>')}</p>` : ''}
    <p class="small">${m.lat.toFixed(5)}, ${m.lng.toFixed(5)} · ${new Date(m.created).toLocaleDateString('de-DE')}</p>
    <div class="row wrap"><button class="btn go" data-a="to">Route hierhin</button><button class="btn ghost" data-a="edit">Bearbeiten</button><button class="btn danger" data-a="del">Löschen</button></div>
    <button class="btn ghost wide" data-a="x">Schließen</button>`, async a => {
    if (a === 'to') { closeModal(); showTab('planen'); toast('Suche deinen Standort …'); const p = await needMe(); plan.wps = [p.ll, [m.lat, m.lng]]; drawPlan(); routePlan(); }
    if (a === 'edit') editMark(m);
    if (a === 'del') { DATA.marks = DATA.marks.filter(x => x !== m); await persist('marks'); drawMarks(); renderMine(); closeModal(); }
    if (a === 'x') closeModal();
  });
}
function editMark(m) {
  let color = m.color || COLORS[0], photo = m.photo || null;
  modal(`<h2>${m.id ? 'Markierung bearbeiten' : 'Neue Markierung'}</h2>
    <label for="mName">Name</label><input id="mName" value="${esc(m.name)}" placeholder="z. B. Schöner Rastplatz">
    <label for="mNote">Notiz</label><textarea id="mNote" placeholder="Was ist hier besonders?">${esc(m.note)}</textarea>
    <label>Farbe</label><div class="colors" id="mCols">${COLORS.map(c => `<button type="button" data-c="${c}" style="background:${c}" class="${c === color ? 'on' : ''}" aria-label="Farbe"></button>`).join('')}</div>
    <label>Foto</label><img id="mPrev" class="big" ${photo ? `src="${esc(photo)}"` : 'hidden'} alt="">
    <label class="btn ghost file">Foto aufnehmen oder wählen<input type="file" id="mPhoto" accept="image/*"></label>
    <div class="row" style="margin-top:14px"><button class="btn wide" data-a="ok">Speichern</button><button class="btn ghost" data-a="x">Abbrechen</button></div>`, async a => {
    if (a === 'ok') {
      Object.assign(m, { name: $('mName').value.trim(), note: $('mNote').value.trim(), color, photo });
      if (!m.id) { m.id = uid(); m.created = Date.now(); DATA.marks.unshift(m); }
      await persist('marks'); drawMarks(); renderMine(); closeModal(); toast('Markierung gespeichert');
    }
    if (a === 'x') closeModal();
  });
  $('mCols').onclick = e => { const c = e.target.dataset.c; if (!c) return; color = c; [...$('mCols').children].forEach(b => b.classList.toggle('on', b.dataset.c === c)); };
  $('mPhoto').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { photo = await shrink(f, 1000); $('mPrev').src = photo; $('mPrev').hidden = false; } catch { toast('Foto konnte nicht gelesen werden'); }
  };
}
function shrink(file, max) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', .8)); };
    img.onerror = rej; img.src = url;
  });
}

/* ---------- Entdecken: besondere Orte (Wikipedia) ---------- */
async function wiki(lang, c, radius) {
  const u = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggscoord=${c.lat}|${c.lng}&ggsradius=${radius}&ggslimit=40&prop=coordinates|pageimages|extracts|info&piprop=thumbnail|name&pithumbsize=480&exintro=1&explaintext=1&exsentences=3&exlimit=40&inprop=url`;
  const j = await getJSON(u);
  const list = Object.values(j.query?.pages || {}).filter(p => p.coordinates).map(p => ({
    id: lang + p.pageid, title: p.title, lat: p.coordinates[0].lat, lng: p.coordinates[0].lon,
    img: p.thumbnail?.source, file: p.pageimage, text: p.extract || '', url: p.fullurl, lang
  }));
  await addImageCredits(lang, list);
  return list;
}
/* Bildnachweis: Urheber und Lizenz jedes Fotos laden. Ohne freie Lizenz wird kein Foto gezeigt. */
const FREE_LIC = /^(cc|public domain|pd|gfdl|gpl|lgpl|free art|attribution|copyrighted free use|no restrictions)/i;
const htmlText = h => { try { return (new DOMParser().parseFromString(String(h || ''), 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim(); } catch { return ''; } };
async function addImageCredits(lang, list) {
  const withImg = list.filter(p => p.img && p.file);
  list.forEach(p => { if (!p.file) p.img = null; });
  for (let i = 0; i < withImg.length; i += 40) {
    const part = withImg.slice(i, i + 40);
    let pages = {};
    try {
      const titles = part.map(p => 'File:' + p.file).join('|');
      const j = await getJSON(`https://${lang}.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=extmetadata|url&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl|UsageTerms|Credit|Copyrighted&titles=${encodeURIComponent(titles)}`);
      const norm = {}; (j.query?.normalized || []).forEach(n => norm[n.to] = n.from);
      Object.values(j.query?.pages || {}).forEach(pg => { pages[(norm[pg.title] || pg.title).replace(/^(File|Datei|Bestand):/, '').replace(/_/g, ' ')] = pg; });
    } catch {}
    part.forEach(p => {
      const pg = pages[p.file.replace(/_/g, ' ')], ii = pg?.imageinfo?.[0], md = ii?.extmetadata || {};
      const lic = htmlText(md.LicenseShortName?.value || md.UsageTerms?.value);
      const artist = htmlText(md.Artist?.value) || htmlText(md.Credit?.value);
      const free = lic && FREE_LIC.test(lic) && !/fair use|non-free|nicht frei/i.test(lic);
      if (!ii || !free || (!artist && !/public domain|^pd|cc0/i.test(lic))) { p.img = null; return; }
      p.credit = { artist: artist.length > 80 ? artist.slice(0, 77) + '…' : artist, lic, licUrl: md.LicenseUrl?.value || '', page: ii.descriptionurl || '' };
    });
  }
}
const creditLine = (c, links) => !c ? '' : links
  ? `Foto: ${esc(c.artist || 'unbekannt')} · ${c.licUrl ? `<a href="${esc(c.licUrl)}" target="_blank" rel="noopener">${esc(c.lic)}</a>` : esc(c.lic)}${c.page ? ` · <a href="${esc(c.page)}" target="_blank" rel="noopener">Wikimedia Commons</a>` : ''}`
  : `Foto: ${esc(c.artist || 'unbekannt')} · ${esc(c.lic)}`;
// Dinge, die keine Ausflugsziele sind, herausfiltern
const BORING = /^(Liste |Bahnhof |Haltepunkt |Bundesstraße|Bundesautobahn|Landesstraße|Kreisstraße|Provinciale weg|Rijksweg|Postleitzahl)|Wahlkreis|Gemeindefreies|\(Gemeindeteil\)/;
let pois = [];
async function discover(center, radius = 10000) {
  const c = center || map.getCenter();
  $('discList').innerHTML = '<p class="empty">Suche besondere Orte …</p>';
  try {
    const langs = ['de']; if (c.lng < 7.3) langs.push('nl');
    const res = (await Promise.allSettled(langs.map(l => wiki(l, c, radius)))).flatMap(r => r.status === 'fulfilled' ? r.value : []);
    pois = res.filter(p => !BORING.test(p.title))
      .map(p => ({ ...p, d: hav([c.lat, c.lng], [p.lat, p.lng]) }))
      .sort((a, b) => (b.img ? 1 : 0) - (a.img ? 1 : 0) || a.d - b.d);
    // Doppelte (gleicher Ort in de und nl) entfernen
    pois = pois.filter((p, i) => !pois.slice(0, i).some(q => hav([p.lat, p.lng], [q.lat, q.lng]) < 40));
    renderPois(c);
  } catch { $('discList').innerHTML = '<p class="empty">Wikipedia ist gerade nicht erreichbar.</p>'; }
}
function renderPois() {
  poiLayer.clearLayers();
  pois.forEach(p => {
    const icon = L.divIcon({ className: '', html: `<div class="poi">${p.img ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="2"><rect x="3" y="6" width="18" height="13" rx="2"/><circle cx="12" cy="12.5" r="3.2"/><path d="M8 6l1.5-2h5L16 6"/></svg>' : 'i'}</div>`, iconSize: [34, 34], iconAnchor: [17, 17] });
    L.marker([p.lat, p.lng], { icon }).addTo(poiLayer).on('click', () => showPoi(p));
  });
  $('discList').innerHTML = pois.length ? pois.map(p => `<button class="card" data-id="${esc(p.id)}" style="text-align:left;padding:0">
      ${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : '<div class="noimg"></div>'}
      <div class="tx"><b>${esc(p.title)}</b><small>${km(p.d)} entfernt${p.lang === 'nl' ? ' · NL' : ''}</small><p>${esc(p.text)}</p>${p.img && p.credit ? `<span class="credit">${creditLine(p.credit)}</span>` : ''}</div></button>`).join('')
    : '<p class="empty">Hier in der Nähe wurde nichts gefunden. Verschiebe die Karte und versuche es erneut.</p>';
}
$('discList').onclick = e => { const b = e.target.closest('.card'); if (!b) return; const p = pois.find(x => x.id === b.dataset.id); if (p) { map.setView([p.lat, p.lng], Math.max(map.getZoom(), 14)); showPoi(p); } };
$('discLoad').onclick = () => discover();
function showPoi(p) {
  modal(`${p.img ? `<figure class="fig"><img class="big" src="${esc(p.img.replace(/\/\d+px-/, '/800px-'))}" onerror="this.src='${esc(p.img)}'" alt="${esc(p.title)}"><figcaption>${creditLine(p.credit, true)}</figcaption></figure>` : ''}
    <h2>${esc(p.title)}</h2><p>${esc(p.text)}</p>
    <p><a href="${esc(p.url)}" target="_blank" rel="noopener">Mehr auf Wikipedia</a></p>
    <p class="small">Text: Wikipedia, Lizenz <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.de" target="_blank" rel="noopener">CC BY-SA 4.0</a>, Autoren siehe Artikel.</p>
    <div class="row wrap"><button class="btn go" data-a="to">Route hierhin</button><button class="btn ghost" data-a="mark">Als Markierung merken</button></div>
    <button class="btn ghost wide" data-a="x">Schließen</button>`, async a => {
    if (a === 'to') { closeModal(); showTab('planen'); toast('Suche deinen Standort …'); const m = await needMe(); plan.wps = [m.ll, [p.lat, p.lng]]; drawPlan(); routePlan(); }
    if (a === 'mark') editMark({ lat: p.lat, lng: p.lng, name: p.title, note: p.text.slice(0, 300), color: '#f08c00' });
    if (a === 'x') closeModal();
  });
}

/* ---------- Navigation ---------- */
let nav = null, wakeLock = null, sound = ls.get('sound', true);
/* Einzelne Wegstücke (OSM-Routen) zu einem durchgehenden Weg verbinden */
function chainLines(lines) {
  const rest = lines.map(l => l.slice());
  rest.sort((a, b) => lineLen(b) - lineLen(a));
  let path = rest.shift();
  for (let grew = true; grew && rest.length;) {
    grew = false;
    let best = null;
    rest.forEach((l, i) => {
      const opts = [[hav(path[path.length - 1], l[0]), i, 'endFwd'], [hav(path[path.length - 1], l[l.length - 1]), i, 'endRev'], [hav(path[0], l[l.length - 1]), i, 'startFwd'], [hav(path[0], l[0]), i, 'startRev']];
      opts.forEach(o => { if (o[0] < 30 && (!best || o[0] < best[0])) best = o; });
    });
    if (best) {
      const l = rest.splice(best[1], 1)[0];
      if (best[2] === 'endFwd') path = path.concat(l.slice(1));
      if (best[2] === 'endRev') path = path.concat(l.reverse().slice(1));
      if (best[2] === 'startFwd') path = l.slice(0, -1).concat(path);
      if (best[2] === 'startRev') path = l.reverse().slice(0, -1).concat(path);
      grew = true;
    }
  }
  return path;
}
function bearing(a, b) {
  const y = Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0])), x = Math.cos(rad(a[0])) * Math.sin(rad(b[0])) - Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1]));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
/* Abbiegungen aus dem Verlauf berechnen: Richtungswechsel über ca. 20 m vor und nach einem Punkt */
function findTurns(path) {
  const d = [0]; for (let i = 1; i < path.length; i++) d.push(d[i - 1] + hav(path[i - 1], path[i]));
  const at = (dist) => { // Punkt bei Strecke dist
    let i = 1; while (i < d.length - 1 && d[i] < dist) i++;
    const seg = d[i] - d[i - 1] || 1, t = Math.max(0, Math.min(1, (dist - d[i - 1]) / seg));
    return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * t, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * t];
  };
  const raw = [];
  for (let i = 1; i < path.length - 1; i++) {
    if (d[i] < 15 || d[d.length - 1] - d[i] < 15) continue;
    const bin = bearing(at(d[i] - 20), path[i]), bout = bearing(path[i], at(d[i] + 20));
    let delta = ((bout - bin + 540) % 360) - 180;
    if (Math.abs(delta) >= 40) raw.push({ along: d[i], delta, ll: path[i] });
  }
  const turns = []; // nah beieinander liegende zusammenfassen
  raw.forEach(t => { const lt = turns[turns.length - 1]; if (lt && t.along - lt.along < 30) { if (Math.abs(t.delta) > Math.abs(lt.delta)) turns[turns.length - 1] = t; } else turns.push(t); });
  return turns;
}
function turnWords(delta) {
  const side = delta > 0 ? 'rechts' : 'links', a = Math.abs(delta);
  if (a < 65) return ['halb ' + side, 'halb ' + side + ' halten'];
  if (a < 140) return [side, side + ' abbiegen'];
  return ['scharf ' + side, 'scharf ' + side + ' abbiegen'];
}
function say(text) {
  if (!sound || !('speechSynthesis' in window)) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = 1; speechSynthesis.speak(u); } catch {}
}
const roundM = m => m > 150 ? Math.round(m / 50) * 50 : Math.max(10, Math.round(m / 10) * 10);
$('navSound').textContent = sound ? 'Ton an' : 'Ton aus'; $('navSound').classList.toggle('off', !sound);
$('navSound').onclick = () => { sound = !sound; ls.set('sound', sound); $('navSound').textContent = sound ? 'Ton an' : 'Ton aus'; $('navSound').classList.toggle('off', !sound); if (sound) say('Ansagen an'); else try { speechSynthesis.cancel(); } catch {} };
const navLine = L.polyline([], { color: '#c2417f', weight: 7, opacity: .95 }).addTo(planLayer);
function startNav(r) {
  const lines = r.lines.filter(l => l.length > 1);
  if (!lines.length) return toast('Diese Route hat keinen Verlauf');
  nav = { ...r, lines, len: r.len || lines.reduce((s, l) => s + lineLen(l), 0), done: 0, start: Date.now(), off: 0 };
  nav.path = lines.length === 1 ? lines[0] : chainLines(lines);
  nav.pathLen = lineLen(nav.path);
  nav.turns = findTurns(nav.path); nav.said = {};
  say(`Navigation gestartet. ${km(nav.pathLen).replace(',', ' Komma ')}.`);
  navLine.setStyle({ color: r.mode === 'bike' ? '#0a63c9' : '#c2417f' }).setLatLngs(lines);
  document.body.classList.add('nav'); $('navbar').hidden = false; snapSheet(0);
  gpsMode = 2; paintGps(); startGps();
  if (me) navUpdate(me);
  gpsListeners.add(navUpdate);
  try { navigator.wakeLock?.request('screen').then(l => wakeLock = l).catch(() => {}); } catch {}
  map.fitBounds(navLine.getBounds(), { paddingTopLeft: [20, 140], paddingBottomRight: [20, sheetH + 20] });
  toast('Navigation gestartet – Bildschirm bleibt an');
}
function nearestOnLines(p, lines) {
  // kleinster Abstand zum Linienzug + gelaufene Strecke bis dorthin (für Hauptlinie)
  const k = Math.cos(rad(p[0])), P = q => [q[1] * k * 111320, q[0] * 110540], pp = P(p);
  let best = { d: Infinity, along: 0, total: 0 };
  lines.forEach(l => {
    let acc = 0;
    for (let i = 1; i < l.length; i++) {
      const a = P(l[i - 1]), b = P(l[i]), dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
      let t = L2 ? ((pp[0] - a[0]) * dx + (pp[1] - a[1]) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(pp[0] - a[0] - t * dx, pp[1] - a[1] - t * dy), seg = Math.sqrt(L2);
      if (d < best.d) best = { d, along: acc + t * seg, line: l };
      acc += seg;
    }
  });
  return best;
}
function navUpdate(m) {
  if (!nav) return;
  let n = nearestOnLines(m.ll, [nav.path]);
  if (!nav.oriented) { // OSM-Routen haben keine feste Richtung: dort beginnen, wo man näher dran ist
    nav.oriented = true;
    if (nav.lines.length > 1 && n.along > nav.pathLen / 2) { nav.path = nav.path.slice().reverse(); nav.turns = findTurns(nav.path); n = nearestOnLines(m.ll, [nav.path]); }
  }
  const left = Math.max(0, nav.pathLen - n.along);
  const v = (m.speed && m.speed > .5) ? m.speed : SPEED[nav.mode];
  $('navLeft').textContent = km(left);
  $('navEta').textContent = new Date(Date.now() + left / v * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  $('navDone').textContent = km(n.along);
  const off = n.d > Math.max(40, (m.acc || 0) * 1.2);
  if (off && !nav.wasOff) { navigator.vibrate?.([200, 100, 200]); say('Achtung, du hast die Route verlassen.'); }
  if (!off && nav.wasOff) say('Du bist wieder auf der Route.');
  nav.wasOff = off; $('navWarn').hidden = !off;
  // nächste Abbiegung
  const next = nav.turns.find(t => t.along > n.along - 5);
  const far = nav.mode === 'bike' ? 200 : 100, near = nav.mode === 'bike' ? 40 : 20;
  if (next && !off) {
    const dist = next.along - n.along, [short, long] = turnWords(next.delta), key = next.along;
    $('navTurn').hidden = false;
    $('navArrow').style.transform = `rotate(${Math.max(-150, Math.min(150, next.delta))}deg)`;
    $('navTurnDist').textContent = dist < 15 ? 'Jetzt' : 'In ' + roundM(dist) + ' m';
    $('navTurnText').textContent = short.charAt(0).toUpperCase() + short.slice(1);
    if (dist <= far && dist > near * 2 && !nav.said[key + 'f']) { nav.said[key + 'f'] = 1; say(`In ${roundM(dist)} Metern ${long}.`); navigator.vibrate?.(150); }
    if (dist <= near && !nav.said[key + 'n']) { nav.said[key + 'n'] = 1; nav.said[key + 'f'] = 1; say(`Jetzt ${long}.`); navigator.vibrate?.([120, 80, 120]); }
  } else if (!off) {
    $('navTurn').hidden = false; $('navArrow').style.transform = 'none';
    $('navTurnDist').textContent = km(left); $('navTurnText').textContent = 'geradeaus bis zum Ziel';
  } else $('navTurn').hidden = true;
  if (left < 30 && !nav.arrived) { nav.arrived = true; say('Du hast dein Ziel erreicht.'); toast('Ziel erreicht!', 5000); }
}
$('navStop').onclick = () => {
  nav = null; gpsListeners.delete(navUpdate); navLine.setLatLngs([]); $('navTurn').hidden = true; try { speechSynthesis.cancel(); } catch {}
  document.body.classList.remove('nav'); $('navbar').hidden = true; snapSheet(1);
  try { wakeLock?.release(); } catch {} wakeLock = null;
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (nav || rec) && !wakeLock) { try { navigator.wakeLock?.request('screen').then(l => wakeLock = l).catch(() => {}); } catch {} } });

/* ---------- Aufzeichnung ---------- */
let rec = ls.get('rec', null); // übersteht ein Neuladen
function recUpdate(m) {
  if (!rec || m.acc > 50) return;
  const lastP = rec.pts[rec.pts.length - 1];
  if (lastP && hav(lastP, m.ll) < 5) return;
  rec.pts.push(m.ll); rec.times.push(m.t); recLine.addLatLng(m.ll);
  ls.set('rec', rec); recInfo();
}
function recInfo() { $('recInfo').textContent = `${km(lineLen(rec.pts))} · ${dur((Date.now() - rec.start) / 1000)}`; }
let recTimer;
function recStart(resume) {
  if (!resume) rec = { start: Date.now(), pts: [], times: [] };
  recLine.setLatLngs(rec.pts);
  $('btnRec').classList.add('on'); $('recbar').hidden = false; recInfo();
  startGps(); if (gpsMode === 0) { gpsMode = 1; paintGps(); }
  gpsListeners.add(recUpdate); recTimer = setInterval(recInfo, 15000);
  try { navigator.wakeLock?.request('screen').then(l => wakeLock = l).catch(() => {}); } catch {}
  if (!resume) toast('Aufzeichnung läuft. Tipp: App geöffnet lassen, der Bildschirm bleibt an.', 4500);
}
async function recStop() {
  gpsListeners.delete(recUpdate); clearInterval(recTimer);
  $('btnRec').classList.remove('on'); $('recbar').hidden = true;
  const r = rec; rec = null; ls.set('rec', null); recLine.setLatLngs([]);
  if (r && r.pts.length > 1) {
    const t = { id: uid(), name: 'Aufzeichnung ' + new Date(r.start).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }), lines: [r.pts], times: r.times, len: lineLen(r.pts), dur: Date.now() - r.start, created: r.start };
    DATA.tracks.unshift(t); await persist('tracks'); renderMine(); toast('Aufzeichnung gespeichert (' + km(t.len) + ')');
  } else toast('Zu kurz – nichts gespeichert');
}
$('btnRec').onclick = () => rec ? recStop() : recStart();
$('recStop').onclick = recStop;
if (rec) recStart(true);

/* ---------- GPX ---------- */
async function exportGpx(name, lines, kind, times) {
  const pt = (p, i, j) => `<trkpt lat="${p[0].toFixed(6)}" lon="${p[1].toFixed(6)}">${times && j === 0 && times[i] ? `<time>${new Date(times[i]).toISOString()}</time>` : ''}</trkpt>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Wanderkarte Grenzland" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${esc(name)}</name></metadata>\n<trk><name>${esc(name)}</name>${lines.map((l, j) => `<trkseg>${l.map((p, i) => pt(p, i, j)).join('')}</trkseg>`).join('')}</trk>\n</gpx>`;
  const fname = name.replace(/[^\wäöüÄÖÜß -]+/g, '').trim().replace(/\s+/g, '_') + '.gpx';
  const file = new File([xml], fname, { type: 'application/gpx+xml' });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = fname; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$('gpxIn').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const doc = new DOMParser().parseFromString(await f.text(), 'application/xml');
    const segs = [...doc.querySelectorAll('trkseg')].map(s => [...s.querySelectorAll('trkpt')]);
    const rte = [...doc.querySelectorAll('rte')].map(r => [...r.querySelectorAll('rtept')]);
    const lines = [...segs, ...rte].map(s => s.map(p => [+p.getAttribute('lat'), +p.getAttribute('lon')]).filter(p => isFinite(p[0]) && isFinite(p[1]))).filter(l => l.length > 1);
    if (!lines.length) throw 0;
    const name = doc.querySelector('trk > name, rte > name, metadata > name')?.textContent?.trim() || f.name.replace(/\.gpx$/i, '');
    const r = { id: uid(), name, mode: /rad|bike|cycl|fiets/i.test(name) ? 'bike' : 'hike', lines, len: lines.reduce((s, l) => s + lineLen(l), 0), src: 'GPX', created: Date.now() };
    await saveRoute(r); showSaved(r, 'routes'); toast(`„${name}“ importiert`);
    [...doc.querySelectorAll('wpt')].forEach(w => DATA.marks.unshift({ id: uid(), lat: +w.getAttribute('lat'), lng: +w.getAttribute('lon'), name: w.querySelector('name')?.textContent || 'Wegpunkt', note: w.querySelector('desc')?.textContent || '', color: '#5b3cc4', created: Date.now() }));
    await persist('marks'); drawMarks(); renderMine();
  } catch { toast('Diese GPX-Datei konnte nicht gelesen werden'); }
};

/* ---------- Offline-Karten ---------- */
// Heruntergeladene Kacheln liegen im Cache "wk-offline" (wird vom Service Worker zuerst gelesen, nie automatisch gelöscht).
const OFF_CACHE = 'wk-offline', OFF_MAXZ = 16, OFF_MINZ = 9, OFF_LIMIT = 6000;
const lon2x = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z);
const lat2y = (lat, z) => { const r = rad(lat); return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
function tilesForBounds(b) {
  const t = [];
  for (let z = OFF_MINZ; z <= OFF_MAXZ; z++) {
    const x0 = lon2x(b.getWest(), z), x1 = lon2x(b.getEast(), z), y0 = lat2y(b.getNorth(), z), y1 = lat2y(b.getSouth(), z);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) t.push([x, y, z]);
  }
  return t;
}
function tilesForLines(lines) {
  const set = new Set();
  for (let z = OFF_MINZ; z <= OFF_MAXZ; z++) {
    const step = 40075016 * Math.cos(rad(lines[0][0][0])) / 2 ** z / 3; // ca. 1/3 Kachel
    lines.forEach(l => {
      let acc = step;
      for (let i = 0; i < l.length; i++) {
        if (i) acc += hav(l[i - 1], l[i]);
        if (acc < step && i !== l.length - 1) continue;
        acc = 0;
        const x = lon2x(l[i][1], z), y = lat2y(l[i][0], z), ring = z >= 13 ? 1 : 0; // ca. 300–600 m links und rechts
        for (let dx = -ring; dx <= ring; dx++) for (let dy = -ring; dy <= ring; dy++) set.add(`${x + dx},${y + dy},${z}`);
      }
    });
  }
  return [...set].map(s => s.split(',').map(Number));
}
function offLayers() {
  const ls_ = [[baseName, BASES[baseName]]];
  if (ovState.hike) ls_.push(['Wanderwege', OV.hike]);
  if (ovState.bike) ls_.push(['Radwege', OV.bike]);
  return ls_;
}
const tileUrl = (layer, [x, y, z]) => { const p = L.point(x, y); p.z = z; return layer.getTileUrl(p); };
let OFFS = [];
const mbTxt = b => b < 1048576 ? 'unter 1 MB' : 'ca. ' + Math.round(b / 1048576) + ' MB';
store.get('offline').then(v => { OFFS = v || []; renderOffline(); });
async function renderOffline() {
  const el = $('myOffline'); if (!el) return;
  let usage = '';
  try { const e = await navigator.storage?.estimate?.(); if (e && e.usage) usage = ` · Speicher belegt: ${(e.usage / 1048576).toFixed(0)} MB`; } catch {}
  el.innerHTML = (OFFS.length ? OFFS.map(o => `<div class="it"><span class="sym" style="background:#17352a">${o.kind === 'route' ? 'Weg' : 'Karte'}</span><span class="tx"><b>${esc(o.name)}</b><small>${o.count} Kacheln · ${mbTxt(o.bytes)} · ${new Date(o.created).toLocaleDateString('de-DE')} · ${esc(o.layers.join(', '))}</small></span><button class="more" data-off="${esc(o.id)}" aria-label="Optionen">⋯</button></div>`).join('')
    : '<p class="empty">Noch keine Karten gespeichert.</p>') + `<p class="small">Gespeichert wird bis Zoomstufe ${OFF_MAXZ} – Wege und Straßen gut erkennbar.${usage}</p>`;
}
$('myOffline').onclick = e => {
  const b = e.target.closest('[data-off]'); if (!b) return;
  const o = OFFS.find(x => x.id === b.dataset.off); if (!o) return;
  modal(`<h2>${esc(o.name)}</h2><p>${o.count} Kacheln, ${mbTxt(o.bytes)}.</p>
    <div class="row wrap"><button class="btn" data-a="show">Auf Karte zeigen</button><button class="btn danger" data-a="del">Löschen</button></div><button class="btn ghost wide" data-a="x">Schließen</button>`, async a => {
    if (a === 'show') { closeModal(); map.fitBounds(o.bounds); snapSheet(0); }
    if (a === 'del') {
      OFFS = OFFS.filter(x => x !== o);
      const keep = new Set(OFFS.flatMap(x => x.urls));
      try { const c = await caches.open(OFF_CACHE); for (const u of o.urls) if (!keep.has(u)) await c.delete(u); } catch {}
      await store.set('offline', OFFS); renderOffline(); closeModal(); toast('Offline-Karte gelöscht');
    }
    if (a === 'x') closeModal();
  });
};
function offlineDownload(name, kind, tiles, bounds) {
  if (!('caches' in window)) return toast('Dieser Browser kann keine Karten speichern');
  const layers = offLayers();
  const urls = layers.flatMap(([, l]) => tiles.map(t => tileUrl(l, t)));
  if (urls.length > OFF_LIMIT * layers.length) return toast('Der Bereich ist zu groß – bitte weiter hineinzoomen oder eine kürzere Route wählen', 5000);
  const mb = Math.round(tiles.length * (layers.length > 1 ? 0.035 : 0.025));
  modal(`<h2>Offline speichern</h2>
    <p><b>${esc(name)}</b></p>
    <div class="stats"><div><b>${tiles.length.toLocaleString('de-DE')}</b><span>Kartenkacheln</span></div><div><b>ca. ${Math.max(1, mb)} MB</b><span>Download</span></div><div><b>${OFF_MAXZ}</b><span>max. Zoom</span></div></div>
    <p>Karte: ${esc(layers.map(l => l[0]).join(' + '))}.</p>
    <p class="small">Am besten im WLAN herunterladen. Die Karte bleibt auf dem iPhone, bis du sie unter „Meine“ löschst.</p>
    <div id="offProg" hidden><div class="surf"><i id="offBar" style="width:0;background:var(--heide)"></i></div><p class="small" id="offTxt"></p></div>
    <div class="row"><button class="btn go wide" data-a="go" id="offGo">Herunterladen</button><button class="btn ghost" data-a="x" id="offX">Abbrechen</button></div>`, async a => {
    if (a === 'x') { offCancel = true; closeModal(); return; }
    if (a !== 'go') return;
    $('offGo').disabled = true; $('offProg').hidden = false; offCancel = false;
    try { await navigator.storage?.persist?.(); } catch {}
    const c = await caches.open(OFF_CACHE);
    let done = 0, bytes = 0, fail = 0, i = 0;
    const worker = async () => {
      while (i < urls.length && !offCancel) {
        const u = urls[i++];
        try {
          let r = await c.match(u);
          if (!r) {
            try { r = await fetch(u, { mode: 'cors' }); } catch { r = await fetch(u, { mode: 'no-cors' }); }
            if (r.ok || r.type === 'opaque') { await c.put(u, r.clone()); } else fail++;
          }
          if (r && r.ok) { const len = +r.headers.get('content-length'); bytes += len || 20000; } else bytes += 20000;
        } catch { fail++; }
        done++;
        if (done % 10 === 0 || done === urls.length) {
          const bar = $('offBar'), txt = $('offTxt');
          if (bar) bar.style.width = (done / urls.length * 100).toFixed(1) + '%';
          if (txt) txt.textContent = `${done.toLocaleString('de-DE')} von ${urls.length.toLocaleString('de-DE')} geladen`;
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    if (offCancel) return;
    const o = { id: uid(), name, kind, count: urls.length, bytes, urls, layers: layers.map(l => l[0]), bounds: [[bounds.getSouth(), bounds.getWest()], [bounds.getNorth(), bounds.getEast()]], created: Date.now() };
    OFFS.unshift(o); await store.set('offline', OFFS); renderOffline();
    closeModal();
    toast(fail > urls.length * .05 ? `Gespeichert, aber ${fail} Kacheln fehlen (Verbindung?). Einfach nochmal laden.` : 'Offline-Karte gespeichert – funktioniert jetzt ohne Internet', 5000);
  });
}
let offCancel = false;
async function offlineArea() {
  const b = map.getBounds();
  if (map.getZoom() < 10) return toast('Bitte näher heranzoomen – der Ausschnitt ist zu groß');
  const c = map.getCenter();
  let name = `Karte um ${c.lat.toFixed(3)}, ${c.lng.toFixed(3)}`;
  try {
    const r = await getJSON(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=de&lat=${c.lat}&lon=${c.lng}`, {}, 6000);
    const a = r.address || {}, n = a.village || a.town || a.city || a.hamlet || a.suburb || a.municipality;
    if (n) name = 'Karte ' + n;
  } catch {}
  offlineDownload(name, 'area', tilesForBounds(b), b);
}
function offlineRoute(name, lines) {
  lines = lines.filter(l => l.length > 1); if (!lines.length) return;
  offlineDownload(name, 'route', tilesForLines(lines), L.polyline(lines).getBounds());
}
$('offArea').onclick = offlineArea;
// Bei fehlendem Netz: vorhandene Kacheln bis Zoom 16 hochskalieren statt grauer Flächen
function applyOffline() {
  const off = !navigator.onLine;
  [...Object.values(BASES), OV.hike, OV.bike].forEach(l => { l.options.maxNativeZoom = off ? OFF_MAXZ : undefined; if (map.hasLayer(l)) l.redraw(); });
  $('offBadge').hidden = !off;
}
addEventListener('online', () => { applyOffline(); toast('Wieder online'); });
addEventListener('offline', () => { applyOffline(); toast('Offline – gespeicherte Karten werden genutzt', 4000); });
applyOffline();

/* ---------- Dialog ---------- */
function modal(html, onAction) {
  $('modalBox').innerHTML = html; $('modal').hidden = false;
  $('modalBox').onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) onAction(a); };
}
function closeModal() { $('modal').hidden = true; $('modalBox').innerHTML = ''; }
$('modal').addEventListener('click', e => { if (e.target === $('modal')) closeModal(); });

/* ---------- Start ---------- */
loadData();
drawPlan(); renderPlanStats();
setTimeout(() => { if (tab === 'touren') loadToursInView(false); }, 400);
const APP_VERSION = '15';
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { r.update().catch(() => {}); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); }); }).catch(() => {});
  // Neue Version aktiv → einmal neu laden, damit sofort alles aktuell ist (nicht während Navigation/Aufzeichnung)
  let reloaded = false, hadCtrl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadCtrl) { hadCtrl = true; return; } if (reloaded || nav || rec) return; reloaded = true; location.reload(); });
}
/* ---------- Impressum, Datenschutz, Quellen ---------- */
async function showLegal(part) {
  modal('<p class="empty">Lade …</p>', () => {});
  try {
    const html = await (await fetch('impressum.html')).text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const sec = doc.getElementById(part);
    $('modalBox').innerHTML = (sec ? sec.innerHTML : '') + '<button class="btn wide" data-a="x">Schließen</button>';
    $('modalBox').classList.add('legal');
    $('modalBox').onclick = e => { if (e.target.closest('[data-a="x"]')) { $('modalBox').classList.remove('legal'); closeModal(); } };
  } catch { $('modalBox').innerHTML = '<p>Seite konnte nicht geladen werden. Online: <a href="impressum.html">impressum.html</a></p><button class="btn wide" data-a="x">Schließen</button>'; $('modalBox').onclick = e => { if (e.target.closest('[data-a="x"]')) closeModal(); }; }
}
document.addEventListener('click', e => {
  const a = e.target.closest('a.sig, [data-legal]'); if (!a) return;
  e.preventDefault(); showLegal(a.dataset.legal || 'impressum');
});

/* ---------- Hinweis bei überlasteten Kartendiensten ---------- */
{
  let errs = 0, ok = 0, lastWarn = 0, t0 = Date.now();
  const watch = (l, name) => {
    l.on('tileerror', () => { errs++; check(name); });
    l.on('tileload', () => { ok++; });
  };
  function check(name) {
    if (!navigator.onLine) return;
    if (Date.now() - t0 > 20000) { errs = 1; ok = 0; t0 = Date.now(); }
    if (errs >= 8 && errs > ok && Date.now() - lastWarn > 300000) {
      lastWarn = Date.now();
      toast(`Der Kartendienst für „${name}“ antwortet gerade nicht – vermutlich überlastet. Bitte über den Ebenen-Knopf eine andere Kartenart wählen oder später erneut versuchen.`, 7000);
    }
  }
  Object.entries(BASES).forEach(([n, l]) => watch(l, n));
  watch(OV.hike, 'Wanderwege'); watch(OV.bike, 'Radwege');
}

/* ---------- Kurzanleitung ---------- */
const HELP = [
  ['Standort freigeben', `<ol>
    <li>Tippe rechts unten auf den <b>Standort-Knopf</b> (Kreis mit Fadenkreuz).</li>
    <li>Das iPhone fragt, ob die App deinen Standort verwenden darf: <b>Erlauben</b> tippen.</li>
    <li>Kommt keine Abfrage oder steht dort „verweigert“: iPhone-<b>Einstellungen</b> öffnen → <b>Datenschutz &amp; Sicherheit</b> → <b>Ortungsdienste</b> einschalten. Dann weiter unten <b>Chrome</b> (oder <b>Safari</b>, wenn du die App vom Home-Bildschirm startest) → <b>„Beim Verwenden der App“</b> und <b>„Genauer Standort“</b> an.</li>
    <li>App ganz schließen und neu öffnen.</li></ol>
    <p>Der Knopf hat drei Stufen: <b>blau</b> = Karte folgt dir, nochmal tippen = <b>Kompass</b> (Blickrichtung), nochmal = nur anzeigen.</p>`],
  ['App auf den Home-Bildschirm', `<p>In Chrome auf das <b>Teilen-Symbol</b> oben rechts tippen → <b>„Zum Home-Bildschirm“</b>. In Safari unten auf Teilen → „Zum Home-Bildschirm“. Danach startet die Wanderkarte wie eine normale App.</p>`],
  ['Touren – markierte Routen', `<p>Karte auf eine Gegend schieben, z. B. Sellingen. Unter <b>Touren</b> erscheinen automatisch alle Routen mit <b>Farbe der Markierung</b> und <b>Länge</b>. Auf der Karte kannst du eine farbige Linie antippen. Oben in der Suche findest du Routen auch nach Namen, z. B. „Hexen“ oder „Gele“.</p>`],
  ['Bekannte Fernwege', `<p>Unter <b>Touren</b> ganz unten findest du <b>„Bekannte Fernwege“</b> – nach Land (Deutschland/Niederlande) und Wandern/Rad sortiert. Antippen sucht die Route; Fernwege mit Etappen zeigen erst die Etappenliste mit km, „Gesamte Strecke“ zeigt alles auf der Karte.</p>`],
  ['Rundwege nach Länge', `<p>Unter <b>Rundwege</b> Zu Fuß oder Rad wählen, die Länge (1–40 km) einstellen und <b>„Rundwege suchen“</b> tippen. Du bekommst mehrere Runden ab deinem Standort, mit Schwierigkeit, Landschaft, Wegearten und Einkehr.</p>`],
  ['Eigene Route planen', `<p>Unter <b>Planen</b> nacheinander auf die Karte tippen – die Route folgt echten Wegen. Punkte lassen sich verschieben, Antippen löscht sie. Mit <b>Rundtour</b> geht es zurück zum Start. <b>Speichern</b> legt die Route unter „Meine“ ab.</p>`],
  ['Navigation &amp; Abbiege-Ansagen', `<p>Bei jeder Route auf <b>„Starten“</b> tippen. Das Handy sagt an, wann du abbiegen musst, und warnt, wenn du die Route verlässt. <b>Wichtig:</b> App geöffnet lassen und Lautstärke hoch – bei gesperrtem Bildschirm stoppen GPS und Ansagen.</p>`],
  ['Markierungen setzen', `<p><b>Lange auf die Karte drücken</b> → „Markierung setzen“. Name, Notiz, Farbe und ein Foto hinzufügen. Alle Markierungen findest du unter <b>Meine</b>.</p>`],
  ['Entdecken', `<p>Unter <b>Entdecken</b> zeigt die App besondere Orte in der Nähe – Burgen, Mühlen, Moore, Museen – mit Bild und Beschreibung. „Route hierhin“ plant den Weg dorthin.</p>`],
  ['Offline-Karten (Daten sparen)', `<p>Daheim im <b>WLAN</b>: unter <b>Meine → „Kartenausschnitt offline speichern“</b> lädt die App den sichtbaren Ausschnitt herunter. Bei jeder Route, Tour und Runde gibt es außerdem <b>„Offline speichern“</b> – dann wird nur der Streifen entlang der Strecke geladen. Unterwegs zeigt die App die Karte ohne mobile Daten, GPS und Navigation laufen weiter. Neue Routen suchen, Rundwege berechnen und „Entdecken“ brauchen aber Internet.</p>`],
  ['Strecke aufzeichnen', `<p>Der <b>rote Knopf</b> rechts zeichnet deinen Weg auf. „Stopp &amp; Speichern“ legt ihn unter „Meine“ ab, auch als GPX zum Teilen.</p>`],
  ['Kartenansicht', `<p>Mit dem Knopf <b>Ebenen</b> (oberster Knopf rechts) wechselst du zwischen Standard, Topo und Rad und blendest Wander- oder Radwege ein und aus.</p>`]
];
function showHelp() {
  modal(`<h2>Kurzanleitung</h2>${HELP.map(([h, b], i) => `<details class="help" ${i === 0 ? 'open' : ''}><summary>${h}</summary>${b}</details>`).join('')}
    <p class="small">Deine Routen und Markierungen bleiben nur auf diesem iPhone gespeichert. App-Version ${APP_VERSION}.</p>
    <div class="row wrap"><button class="btn ghost" data-legal="quellen">Quellen &amp; Lizenzen</button><button class="btn ghost" data-legal="impressum">Impressum</button><button class="btn ghost" data-legal="datenschutz">Datenschutz</button></div>
    <button class="btn wide" data-a="x">Schließen</button>`, a => { if (a === 'x') closeModal(); });
}
$('btnHelp').onclick = showHelp;
$('helpOpen').onclick = showHelp;
if (!ls.get('seenIntro', false)) {
  ls.set('seenIntro', true);
  modal(`<h2>Willkommen</h2>
    <p>Alle markierten Wander- und Radwege in ganz Deutschland und den Niederlanden sind auf der Karte eingezeichnet – dazu die bekannten Fernwege wie Rennsteig, Rheinsteig, Pieterpad oder Elberadweg.</p>
    <p>Tippe zuerst rechts unten auf den <b>Standort-Knopf</b> und dann auf <b>Erlauben</b>, damit die App weiß, wo du bist.</p>
    <div class="row"><button class="btn wide" data-a="help">Kurzanleitung lesen</button><button class="btn ghost" data-a="x">Los geht's</button></div>`, a => { if (a === 'help') showHelp(); else closeModal(); });
}
}
