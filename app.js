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
  { n: 'NRW', b: [[50.32, 5.86], [52.53, 9.46]] }
];
const ALL_BBOX = [50.3, 5.8, 53.6, 9.5]; // s,w,n,e – gesamtes Gebiet

/* ---------- Karte ---------- */
const last = ls.get('view', { c: [52.98, 7.2], z: 11 });
const map = L.map('map', { zoomControl: false, attributionControl: true, tap: false }).setView(last.c, last.z);
map.attributionControl.setPrefix(false);
const OSM = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const BASES = {
  Standard: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: OSM }),
  Topo: L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { maxZoom: 17, subdomains: 'abc', attribution: OSM + ', SRTM | © OpenTopoMap (CC-BY-SA)' }),
  Rad: L.tileLayer('https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png', { maxZoom: 19, subdomains: 'abc', attribution: OSM + ', CyclOSM' }),
  Satellit: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Bilder © Esri, Maxar, Earthstar Geographics' })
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
}
$('tabs').onclick = e => { const t = e.target.dataset.tab; if (t) showTab(t); };

/* ---------- Suche (Nominatim) ---------- */
const q = $('q');
let qTimer;
q.addEventListener('input', () => { $('qClear').hidden = !q.value; clearTimeout(qTimer); if (q.value.trim().length >= 3) qTimer = setTimeout(search, 650); });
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
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
async function overpass(ql) {
  let err;
  for (const u of OVERPASS) {
    try { return await getJSON(u, { method: 'POST', body: 'data=' + encodeURIComponent(ql), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, 60000); }
    catch (e) { err = e; }
  }
  throw err;
}
let tourKind = 'hike';
const KIND_RE = { hike: 'hiking|foot|walking', bike: 'bicycle|mtb', all: 'hiking|foot|walking|bicycle|mtb' };
const QUICK = ['Hexen', 'Heksen', 'Gele', 'Westerwolde', 'Bourtange', 'Emsradweg', 'Hase', 'Pieterpad', 'Moor', 'Hümmling'];
$('tourQuick').innerHTML = QUICK.map(w => `<button class="chip">${esc(w)}</button>`).join('');
$('tourQuick').onclick = e => { if (e.target.classList.contains('chip')) { $('tourFilter').value = e.target.textContent; searchTours(e.target.textContent); } };
$('tourKind').onclick = e => {
  const k = e.target.dataset.k; if (!k) return; tourKind = k;
  [...$('tourKind').children].forEach(b => b.classList.toggle('on', b.dataset.k === k));
  if (tours.length) renderTours();
};
let tours = [];
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&');
async function searchTours(name) {
  name = name.trim(); if (!name) return loadToursInView();
  $('tourDetail').hidden = true; $('tourList').hidden = false;
  $('tourList').innerHTML = '<p class="empty">Suche markierte Routen im ganzen Gebiet …</p>';
  const n = reEsc(name);
  const ql = `[out:json][timeout:50];(relation["type"="route"]["route"~"^(${KIND_RE.all})$"]["name"~"${n}",i](${ALL_BBOX.join(',')});relation["type"="route"]["route"~"^(${KIND_RE.all})$"]["ref"~"${n}",i](${ALL_BBOX.join(',')}););out tags center;`;
  try { const d = await overpass(ql); tours = d.elements; tourFilterText = ''; renderTours(`für „${name}“`); }
  catch { $('tourList').innerHTML = '<p class="empty">Der Routendienst antwortet gerade nicht. Bitte gleich nochmal versuchen.</p>'; }
}
let tourFilterText = '';
async function loadToursInView() {
  if (map.getZoom() < 9) { toast('Bitte etwas näher heranzoomen'); return; }
  $('tourDetail').hidden = true; $('tourList').hidden = false;
  $('tourList').innerHTML = '<p class="empty">Lade Routen im Kartenausschnitt …</p>';
  const b = map.getBounds();
  const ql = `[out:json][timeout:50];relation["type"="route"]["route"~"^(${KIND_RE.all})$"](${b.getSouth()},${b.getWest()},${b.getNorth()},${b.getEast()});out tags center;`;
  try { const d = await overpass(ql); tours = d.elements; tourFilterText = $('tourFilter').value.trim().toLowerCase(); renderTours('im Kartenausschnitt'); }
  catch { $('tourList').innerHTML = '<p class="empty">Der Routendienst antwortet gerade nicht. Bitte gleich nochmal versuchen.</p>'; }
}
$('tourLoad').onclick = () => { $('tourFilter').value = ''; loadToursInView(); };
$('tourFilter').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); searchTours(e.target.value); e.target.blur(); } });
$('tourFilter').addEventListener('input', e => { tourFilterText = e.target.value.trim().toLowerCase(); if (tours.length) renderTours(); });
const isBike = t => /bicycle|mtb/.test(t.route);
const NET = { iwn: 'International', nwn: 'National', rwn: 'Regional', lwn: 'Lokal', icn: 'International', ncn: 'National', rcn: 'Regional', lcn: 'Lokal' };
let tourWhere = '';
function renderTours(where) {
  if (where) tourWhere = where;
  const list = tours.filter(e => e.tags && e.tags.name || e.tags?.ref)
    .filter(e => tourKind === 'all' || (tourKind === 'bike') === isBike(e.tags))
    .filter(e => !tourFilterText || ((e.tags.name || '') + ' ' + (e.tags.ref || '') + ' ' + (e.tags.description || '')).toLowerCase().includes(tourFilterText))
    .sort((a, b) => ('' + (a.tags.name || a.tags.ref)).localeCompare(b.tags.name || b.tags.ref, 'de'));
  const rows = list.slice(0, 300);
  $('tourList').innerHTML = `<p class="small">${list.length} Routen ${esc(tourWhere)}${list.length > 300 ? ' – die ersten 300' : ''}</p>` +
    (rows.length ? rows.map(e => {
      const t = e.tags, bike = isBike(t);
      const sym = esc((t.ref || (bike ? 'Rad' : 'W')).slice(0, 5));
      const sub = [bike ? 'Radroute' : 'Wanderroute', NET[t.network], t.distance ? t.distance.replace('.', ',') + (/[a-z]/i.test(t.distance) ? '' : ' km') : '', t.operator].filter(Boolean).join(' · ');
      return `<div class="it"><span class="sym ${bike ? 'bike' : 'hike'}">${sym}</span><button class="open" data-id="${e.id}"><b>${esc(t.name || t.ref)}</b><small>${esc(sub)}</small></button></div>`;
    }).join('') : '<p class="empty">Keine passenden Routen gefunden. Tipp: „Im Kartenausschnitt“ laden oder einen anderen Namen probieren.</p>');
}
$('tourList').onclick = e => { const b = e.target.closest('button.open'); if (b) openTour(+b.dataset.id); };

let curTour = null;
async function openTour(id) {
  const meta = tours.find(e => e.id === id) || { tags: {} };
  $('tourList').hidden = true; const d = $('tourDetail'); d.hidden = false; $('panes').scrollTop = 0;
  d.innerHTML = `<button class="btn ghost small" id="tBack">‹ Zurück</button><h2>${esc(meta.tags.name || meta.tags.ref || 'Route')}</h2><p class="empty">Lade Verlauf …</p>`;
  $('tBack').onclick = closeTour;
  try {
    const r = await overpass(`[out:json][timeout:60];relation(${id});out geom;`);
    const rel = r.elements[0]; if (!rel) throw 0;
    const lines = rel.members.filter(m => m.type === 'way' && m.geometry).map(m => m.geometry.map(g => [g.lat, g.lon]));
    const t = rel.tags || {}, bike = isBike(t);
    const len = lines.reduce((s, l) => s + lineLen(l), 0);
    tourLayer.clearLayers();
    const pl = L.polyline(lines, { color: bike ? '#0a63c9' : '#c2417f', weight: 6, opacity: .9 }).addTo(tourLayer);
    map.fitBounds(pl.getBounds(), { paddingTopLeft: [20, 120], paddingBottomRight: [20, sheetH + 20] });
    curTour = { name: t.name || t.ref || 'Route', mode: bike ? 'bike' : 'hike', lines, len, osm: id, tags: t };
    const time = len / SPEED[curTour.mode];
    d.innerHTML = `<button class="btn ghost small" id="tBack">‹ Zurück</button>
      <h2>${esc(curTour.name)}</h2>
      <div class="meta">${esc([bike ? 'Radroute' : 'Wanderroute', t.ref && 'Kennung ' + t.ref, NET[t.network], t.operator].filter(Boolean).join(' · '))}</div>
      <div class="stats"><div><b>${km(len)}</b><span>Wegenetz gesamt</span></div><div><b>${dur(time)}</b><span>${bike ? 'mit 16 km/h' : 'mit 4,5 km/h'}</span></div><div><b>${lines.length}</b><span>Abschnitte</span></div></div>
      ${t.description ? `<p>${esc(t.description)}</p>` : ''}
      ${t.from || t.to ? `<p>${esc([t.from && 'Von ' + t.from, t.to && 'nach ' + t.to].filter(Boolean).join(' '))}</p>` : ''}
      ${t['osmc:symbol'] ? `<p class="small">Markierung: ${esc(t['osmc:symbol'])}</p>` : ''}
      ${t.website ? `<p><a href="${esc(/^https?:/.test(t.website) ? t.website : 'https://' + t.website)}" target="_blank" rel="noopener">Offizielle Seite</a></p>` : ''}
      <div class="row wrap">
        <button class="btn go" id="tGo">Route starten</button>
        <button class="btn" id="tSave">Speichern</button>
        <button class="btn ghost" id="tGpx">GPX</button>
        <button class="btn ghost" id="tNear">Orte entlang</button>
      </div>
      <p class="small">Quelle: OpenStreetMap-Relation ${id}. Bei Netzen mit Varianten werden alle Abschnitte gezeigt.</p>`;
    $('tBack').onclick = closeTour;
    $('tGo').onclick = () => startNav({ name: curTour.name, mode: curTour.mode, lines: curTour.lines, len: curTour.len });
    $('tSave').onclick = async () => { await saveRoute({ id: uid(), name: curTour.name, mode: curTour.mode, lines: curTour.lines, len: curTour.len, src: 'OSM ' + id, created: Date.now() }); toast('Unter „Meine“ gespeichert'); };
    $('tGpx').onclick = () => exportGpx(curTour.name, curTour.lines, 'trk');
    $('tNear').onclick = () => { showTab('entdecken'); discover(pl.getBounds().getCenter(), Math.min(10000, Math.max(2000, hav([pl.getBounds().getSouth(), pl.getBounds().getWest()], [pl.getBounds().getNorth(), pl.getBounds().getEast()]) / 2))); };
  } catch {
    d.innerHTML = `<button class="btn ghost small" id="tBack">‹ Zurück</button><p class="empty">Verlauf konnte nicht geladen werden.</p>`;
    $('tBack').onclick = closeTour;
  }
}
function closeTour() { $('tourDetail').hidden = true; $('tourList').hidden = false; tourLayer.clearLayers(); curTour = null; }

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
    return { line: c.map(x => [x[1], x[0]]), ele: c.map(x => x[2] ?? null), len: +f.properties['track-length'], asc: +f.properties['filtered ascend'] || 0 };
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
    toast('Routing nicht erreichbar – Luftlinie wird gezeigt');
  }
  planLine.setLatLngs(plan.line); planCasing.setLatLngs(plan.line);
  renderPlanStats();
}
function renderPlanStats() {
  const has = plan.wps.length > 1 && plan.line.length;
  $('planStats').innerHTML = has ? `<div><b>${km(plan.len)}</b><span>Strecke</span></div><div><b>${dur(plan.time)}</b><span>Gehzeit${plan.mode === 'bike' ? ' (Rad)' : ''}</span></div><div><b>${Math.round(plan.asc)} m</b><span>Anstieg</span></div>` : '';
  drawProfile($('profile'), has ? plan.line : [], has ? plan.ele : []);
  $('planSave').disabled = $('planGo').disabled = !has;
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
$('planGo').onclick = () => startNav({ name: $('planName').value.trim() || 'Geplante Route', mode: plan.mode, lines: [plan.line], len: plan.len });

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
      <button class="btn ghost" data-a="ren">Umbenennen</button>
      <button class="btn danger" data-a="del">Löschen</button>
    </div><button class="btn ghost wide" data-a="x">Schließen</button>`, async a => {
    if (a === 'go') { closeModal(); startNav({ name: x.name, mode: x.mode || 'hike', lines: x.lines, len: x.len }); }
    if (a === 'show') { closeModal(); showSaved(x, k); snapSheet(0); }
    if (a === 'edit') { closeModal(); showTab('planen'); plan.mode = x.mode; [...$('planMode').children].forEach(b => b.classList.toggle('on', b.dataset.m === x.mode)); plan.wps = x.wps.map(p => p.slice()); $('planName').value = x.name; drawPlan(); routePlan(); }
    if (a === 'gpx') exportGpx(x.name, x.lines, k === 'tracks' ? 'trk' : 'trk', x.times);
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
  const u = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggscoord=${c.lat}|${c.lng}&ggsradius=${radius}&ggslimit=40&prop=coordinates|pageimages|extracts|info&piprop=thumbnail&pithumbsize=480&exintro=1&explaintext=1&exsentences=3&exlimit=40&inprop=url`;
  const j = await getJSON(u);
  return Object.values(j.query?.pages || {}).filter(p => p.coordinates).map(p => ({
    id: lang + p.pageid, title: p.title, lat: p.coordinates[0].lat, lng: p.coordinates[0].lon,
    img: p.thumbnail?.source, text: p.extract || '', url: p.fullurl, lang
  }));
}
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
    const icon = L.divIcon({ className: '', html: `<div class="poi" style="${p.img ? `background-image:url('${esc(p.img)}')` : ''}">${p.img ? '' : 'i'}</div>`, iconSize: [34, 34], iconAnchor: [17, 17] });
    L.marker([p.lat, p.lng], { icon }).addTo(poiLayer).on('click', () => showPoi(p));
  });
  $('discList').innerHTML = pois.length ? pois.map(p => `<button class="card" data-id="${esc(p.id)}" style="text-align:left;padding:0">
      ${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : '<div class="noimg"></div>'}
      <div class="tx"><b>${esc(p.title)}</b><small>${km(p.d)} entfernt${p.lang === 'nl' ? ' · NL' : ''}</small><p>${esc(p.text)}</p></div></button>`).join('')
    : '<p class="empty">Hier in der Nähe wurde nichts gefunden. Verschiebe die Karte und versuche es erneut.</p>';
}
$('discList').onclick = e => { const b = e.target.closest('.card'); if (!b) return; const p = pois.find(x => x.id === b.dataset.id); if (p) { map.setView([p.lat, p.lng], Math.max(map.getZoom(), 14)); showPoi(p); } };
$('discLoad').onclick = () => discover();
function showPoi(p) {
  modal(`${p.img ? `<img class="big" src="${esc(p.img.replace(/\/\d+px-/, '/800px-'))}" onerror="this.src='${esc(p.img)}'" alt="">` : ''}
    <h2>${esc(p.title)}</h2><p>${esc(p.text)}</p>
    <p><a href="${esc(p.url)}" target="_blank" rel="noopener">Mehr auf Wikipedia</a></p>
    <div class="row wrap"><button class="btn go" data-a="to">Route hierhin</button><button class="btn ghost" data-a="mark">Als Markierung merken</button></div>
    <button class="btn ghost wide" data-a="x">Schließen</button>`, async a => {
    if (a === 'to') { closeModal(); showTab('planen'); toast('Suche deinen Standort …'); const m = await needMe(); plan.wps = [m.ll, [p.lat, p.lng]]; drawPlan(); routePlan(); }
    if (a === 'mark') editMark({ lat: p.lat, lng: p.lng, name: p.title, note: p.text.slice(0, 300), color: '#f08c00' });
    if (a === 'x') closeModal();
  });
}

/* ---------- Navigation ---------- */
let nav = null, wakeLock = null;
const navLine = L.polyline([], { color: '#c2417f', weight: 7, opacity: .95 }).addTo(planLayer);
function startNav(r) {
  const lines = r.lines.filter(l => l.length > 1);
  if (!lines.length) return toast('Diese Route hat keinen Verlauf');
  nav = { ...r, lines, len: r.len || lines.reduce((s, l) => s + lineLen(l), 0), done: 0, start: Date.now(), off: 0 };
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
  const n = nearestOnLines(m.ll, nav.lines);
  const lineTotal = n.line ? lineLen(n.line) : nav.len;
  const left = nav.lines.length === 1 ? Math.max(0, lineTotal - n.along) : nav.len - n.along;
  const v = (m.speed && m.speed > .5) ? m.speed : SPEED[nav.mode];
  $('navLeft').textContent = km(left);
  $('navEta').textContent = new Date(Date.now() + left / v * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  $('navDone').textContent = km(n.along);
  const off = n.d > Math.max(40, (m.acc || 0) * 1.2);
  if (off && !nav.wasOff) navigator.vibrate?.([200, 100, 200]);
  nav.wasOff = off; $('navWarn').hidden = !off;
  if (left < 30 && nav.lines.length === 1 && !nav.arrived) { nav.arrived = true; toast('Ziel erreicht!', 5000); }
}
$('navStop').onclick = () => {
  nav = null; gpsListeners.delete(navUpdate); navLine.setLatLngs([]);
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
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (!ls.get('seenIntro', false)) {
  ls.set('seenIntro', true);
  modal(`<h2>Willkommen</h2>
    <p>Alle markierten Wander- und Radwege sind auf der Karte eingezeichnet – vom Emsland über NRW bis Bourtange, Westerwolde und Groningen.</p>
    <p><b>Touren</b>: markierte Routen finden (z. B. Hexen-Route, Gele Route).<br><b>Planen</b>: eigene Route antippen.<br><b>Entdecken</b>: besondere Orte mit Bildern.<br><b>Lange drücken</b> auf die Karte: Markierung setzen.</p>
    <button class="btn wide" data-a="x">Los geht's</button>`, () => closeModal());
}
}
