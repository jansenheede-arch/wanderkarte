/* Filmsnieder – Oberfläche: Dateien, Vorschau, Zeitleiste, Einstellungen, Projekte. */
'use strict';
const { klemme, lage, laenge, aktive, quellzeit, zeit, finde } = Kern;
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const LINKS = 16, BILD = 1 / 30;
const ARTEN = { video: 'Video', bild: 'Foto', ton: 'Ton' };
const I = { plus: '<path d="M12 5v14M5 12h14"/>', spiel: '<path d="M7 4v16l13-8Z" fill="currentColor"/>', halt: '<path d="M8 5v14M16 5v14" stroke-width="4"/>', note: '<circle cx="7" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><path d="M10 18V6l10-2v12"/>' };
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

let p = Kern.leer(), pid = Kern.neueId(), pname = 'Mein Film';
let l = [], gesamt = 0, t = 0, wahl = null, spielt = false, pps = 40, dreckig = true, gespeichert = '', vorher = [], nachher = [], exportiert = false;
const medien = new Map(); // Datei-Kennung → {file, url, art, …}

/* ---------- Meldungen und Fenster ---------- */
let mZeit; function melde(s, lang) { const m = $('#meldung'); m.textContent = s; m.classList.add('da'); clearTimeout(mZeit); mZeit = setTimeout(() => m.classList.remove('da'), lang ? 11000 : 4500); }
const fenster = $('#fenster');
function auf(html) { fenster.innerHTML = html; if (!fenster.open) fenster.showModal(); }
const zu = () => fenster.close();
$('#meldung').onclick = e => e.currentTarget.classList.remove('da');

/* ---------- Speicher im Browser ---------- */
const db = new Promise((ja, nein) => { const r = indexedDB.open('filmsnieder', 1); r.onupgradeneeded = () => { r.result.createObjectStore('projekte', { keyPath: 'id' }); r.result.createObjectStore('dateien'); }; r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); });
async function lager(name, art, fn) { const d = await db; return new Promise((ja, nein) => { const x = d.transaction(name, art), r = fn(x.objectStore(name)); x.oncomplete = () => ja(r.result); x.onerror = x.onabort = () => nein(x.error); }); }
let sZeit, sFehler = false; function sichere() { clearTimeout(sZeit); sZeit = setTimeout(sichereJetzt, 400); }
async function sichereJetzt() {
  clearTimeout(sZeit); if (!Object.keys(p.dateien).length && !p.texte.length) return;
  try { await lager('projekte', 'readwrite', s => s.put({ id: pid, name: pname, zeit: Date.now(), p: structuredClone(p) })); }
  catch { if (!sFehler) { sFehler = true; melde('Das Projekt kann in diesem Browser nicht zwischengespeichert werden. Speichere den Film, bevor du das Fenster schließt.', true); } }
}

/* ---------- Änderungen und Rückgängig ---------- */
function merke() { // nach jeder abgeschlossenen Änderung
  const j = JSON.stringify(p); if (j !== gespeichert) { vorher.push(gespeichert); if (vorher.length > 200) vorher.shift(); nachher = []; gespeichert = j; sichere(); }
  neu(); zeigeWerte();
}
function neu() { l = lage(p); gesamt = laenge(p, l); if (t > gesamt) t = gesamt; if (wahl && !finde(p, wahl)) wahl = null; dreckig = true; knoepfe(); zeigeLeiste(); }
function springeStand(von, nach) { if (!von.length) return; halt(); nach.push(gespeichert); const alleDateien = p.dateien; gespeichert = von.pop(); p = JSON.parse(gespeichert); p.dateien = { ...alleDateien, ...p.dateien }; gespeichert = JSON.stringify(p); $('#format').value = p.format; groesse(); neu(); zeigeWerte(); zeigeDateien(); sichere(); }
function knoepfe() {
  const an = (a, x) => document.querySelectorAll(`[data-a="${a}"]`).forEach(b => b.disabled = !x), drin = l.length > 0;
  an('zurueck', vorher.length); an('vor', nachher.length); an('export', drin); an('standbild', drin); an('loeschen', wahl); an('verdoppeln', wahl);
  for (const a of ['teilen', 'vornweg', 'hintenweg', 'text', 'spiel', 'anfang', 'ende', 'bildweg', 'bildvor']) an(a, a === 'spiel' ? gesamt > 0 : drin);
  $('#leer').hidden = drin || p.ton.length > 0; if ($('#name') !== document.activeElement) $('#name').value = pname; $('#format').value = p.format;
}

/* ---------- Dateien öffnen ---------- */
class Unlesbar extends Error {}
async function lies(file) {
  const m = { file, url: URL.createObjectURL(file), daumen: [], schritt: 1, pegel: null, anfang: 0, ton: false };
  try {
    if (file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif|heic)$/i.test(file.name)) {
      let b; try { b = await createImageBitmap(file); } catch { throw new Unlesbar(/heic$/i.test(file.name) ? 'HEIC-Fotos kann der Browser nicht öffnen. Speichere das Foto als JPG.' : 'Das Foto ist beschädigt oder hat ein unbekanntes Format.'); }
      const f = Math.min(1, 3840 / Math.max(b.width, b.height)); if (f < 1) b = await createImageBitmap(b, { resizeWidth: Math.round(b.width * f), resizeHeight: Math.round(b.height * f), resizeQuality: 'high' });
      return Object.assign(m, { art: 'bild', bitmap: b, w: b.width, h: b.height, dauer: 0 });
    }
    const M = Mediabunny, ein = m.ein = new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS }); let v, a;
    try { v = await ein.getPrimaryVideoTrack(); a = await ein.getPrimaryAudioTrack(); } catch { throw new Unlesbar('Dieses Dateiformat kann ich nicht lesen. Geeignet sind MP4, MOV, MKV, WebM, MP3, WAV, OGG und FLAC.'); }
    if (!v && !a) throw new Unlesbar('In der Datei ist weder Bild noch Ton.');
    if (a && !await a.canDecode()) { if (!v) throw new Unlesbar('Dieses Tonformat kann der Browser nicht abspielen.'); m.hinweis = `Der Ton von „${file.name}“ hat ein Format, das der Browser nicht kennt. Das Video läuft ohne Ton.`; a = null; }
    if (v && !await v.canDecode()) {
      const c = await v.getCodec(); throw new Unlesbar(c === 'hevc' ? 'Das Video ist im Format HEVC (H.265), das dieser PC noch nicht abspielen kann. Installiere die „HEVC-Videoerweiterungen“ aus dem Microsoft Store und starte den Browser neu. Beim iPhone hilft für neue Aufnahmen: Einstellungen, Kamera, Formate, „Maximale Kompatibilität“.' : 'Das Bildformat dieses Videos kann der Browser nicht abspielen.');
    }
    Object.assign(m, { bildspur: v, tonspur: a, ton: !!a, art: v ? 'video' : 'ton', dauer: v ? await v.computeDuration() : await a.computeDuration() });
    if (!(m.dauer > 0.05)) throw new Unlesbar('Die Datei ist leer oder zu kurz.');
    if (v) { m.w = await v.getDisplayWidth(); m.h = await v.getDisplayHeight(); m.anfang = Math.max(0, await v.getFirstTimestamp()); m.fps = (await v.computePacketStats(60)).averagePacketRate; }
    return m;
  } catch (e) { URL.revokeObjectURL(m.url); throw e; }
}
const steck = m => ({ name: m.file.name, art: m.art, dauer: m.dauer, w: m.w, h: m.h, ton: m.ton, fps: m.fps });
async function lagere(id, x, m) { // Verweis auf die Datei merken; ohne Verweis kleine Dateien als Kopie
  try { if (x.griff) await lager('dateien', 'readwrite', s => s.put({ griff: x.griff }, id)); else if (m.file.size < 5e8) await lager('dateien', 'readwrite', s => s.put({ file: m.file }, id)); } catch { /* dann nach dem Neustart neu zuordnen */ }
}
let laedt = 0;
async function nimm(liste, ersatz) { // liste: [{file, griff}]
  const fehler = [], start = pid; laedt++; zeigeDateien();
  for (const x of liste) {
    try {
      const m = await lies(x.file); if (pid !== start) { URL.revokeObjectURL(m.url); break; }
      if (ersatz) { const d = p.dateien[ersatz]; if (m.art !== d.art || m.dauer < d.dauer - .5) throw new Unlesbar('Das ist nicht dieselbe Datei wie vorher.'); medien.set(ersatz, m); p.dateien[ersatz] = { ...d, ...steck(m), dauer: d.dauer }; lagere(ersatz, x, m); vermesse(ersatz); break; }
      const id = Kern.neueId(); medien.set(id, m); p.dateien[id] = steck(m); lagere(id, x, m);
      if (!p.clips.length && m.art !== 'ton') { const v = m.w / m.h; p.format = Object.keys(Kern.FORMATE).filter(k => k !== '21:9').sort((a, b) => abstand(a, v) - abstand(b, v))[0]; groesse(); }
      einreihen(id); vermesse(id); if (m.hinweis) melde(m.hinweis, true);
    } catch (e) { if (!(e instanceof Unlesbar)) console.error(e); fehler.push(`${x.file.name}: ${e instanceof Unlesbar ? e.message : 'Die Datei konnte nicht gelesen werden.'}`); }
    merke(); zeigeDateien();
  }
  laedt--; zeigeDateien(); if (fehler.length) melde(fehler.join('\n'), true); if (!ersatz) ganz();
}
const abstand = (k, v) => Math.abs(Math.log(Kern.FORMATE[k][0] / Kern.FORMATE[k][1] / v));
function einreihen(id) {
  const d = p.dateien[id];
  if (d.art === 'ton') { const s = p.ton.length && p.clips.length ? klemme(t, 0, gesamt) : 0, a = Kern.neuerTon(id, d, p.ton.some(x => x.start <= s && Kern.tonEnde(x) > s) ? Math.max(...p.ton.map(Kern.tonEnde)) : s); p.ton.push(a); wahl = a.id; }
  else { const c = Kern.neuerClip(id, d); p.clips.push(c); wahl = c.id; }
}
const TYPEN = { video: ['.mp4', '.m4v', '.mov', '.mkv', '.webm', '.ts'], bild: ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.avif'], ton: ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac'] };
async function waehle(arten = ['video', 'bild', 'ton'], mehrere = true) {
  if (window.showOpenFilePicker) {
    let g; try { g = await showOpenFilePicker({ multiple: mehrere, types: [{ description: arten.length > 1 ? 'Videos, Fotos und Musik' : ARTEN[arten[0]], accept: { [arten[0] === 'ton' ? 'audio/*' : 'video/*']: arten.flatMap(a => TYPEN[a]) } }] }); } catch { return []; }
    return Promise.all(g.map(async griff => ({ griff, file: await griff.getFile() })));
  }
  return new Promise(ja => { const i = document.createElement('input'); i.type = 'file'; i.multiple = mehrere; i.accept = arten.flatMap(a => TYPEN[a]).join(); i.onchange = () => ja([...i.files].map(file => ({ file }))); i.oncancel = () => ja([]); i.click(); });
}
let ziehTiefe = 0; const mitDatei = e => e.dataTransfer?.types.includes('Files');
addEventListener('dragenter', e => { if (mitDatei(e)) { ziehTiefe++; document.body.classList.add('zieh'); } });
addEventListener('dragleave', e => { if (mitDatei(e) && --ziehTiefe <= 0) document.body.classList.remove('zieh'); });
addEventListener('dragover', e => { if (mitDatei(e)) e.preventDefault(); });
addEventListener('drop', async e => {
  if (!mitDatei(e)) return; e.preventDefault(); ziehTiefe = 0; document.body.classList.remove('zieh'); if (exportiert) return;
  const x = [...e.dataTransfer.items].filter(i => i.kind === 'file').map(i => ({ file: i.getAsFile(), griff: i.getAsFileSystemHandle?.().catch(() => null) }));
  const r = []; for (const y of x) { const g = await y.griff; if (y.file && g?.kind !== 'directory') r.push({ file: y.file, griff: g }); }
  if (r.length) nimm(r); else melde('Bitte einzelne Dateien hineinziehen, keine Ordner.');
});

/* Vorschaubilder und Tonkurven, eine Datei nach der anderen im Hintergrund */
let reihe = Promise.resolve(); const pause = () => new Promise(r => setTimeout(r));
function vermesse(id) {
  const m = medien.get(id); reihe = reihe.then(async () => {
    if (medien.get(id) !== m) return;
    if (m.art === 'bild') { const c = document.createElement('canvas'); c.height = 54; c.width = Math.max(1, Math.round(54 * m.w / m.h)); c.getContext('2d').drawImage(m.bitmap, 0, 0, c.width, 54); m.daumen = [c]; m.schritt = 1e9; spaeter(); return; }
    if (m.bildspur) {
      const n = klemme(Math.ceil(m.dauer / 2), 6, 150); m.schritt = m.dauer / n; let i = 0;
      const sink = new Mediabunny.CanvasSink(m.bildspur, { width: Math.max(2, Math.round(54 * m.w / m.h)), height: 54, fit: 'fill' });
      for await (const x of sink.canvasesAtTimestamps(Array.from({ length: n }, (_, k) => Math.max(m.anfang, (k + .5) * m.schritt)))) { if (medien.get(id) !== m) return; m.daumen[i++] = x?.canvas; spaeter(); await pause(); }
    }
    if (m.tonspur) {
      const k = new Uint8Array(Math.ceil(m.dauer * 50) + 1); m.pegel = k; let zuletzt = performance.now();
      for await (const { buffer: b, timestamp } of new Mediabunny.AudioBufferSink(m.tonspur).buffers()) {
        if (medien.get(id) !== m) return; const d = b.getChannelData(0), f = 50 / b.sampleRate;
        for (let i = 0; i < d.length; i += 3) { const j = Math.floor(timestamp * 50 + i * f), v = Math.min(255, Math.abs(d[i]) * 255); if (v > k[j]) k[j] = v; }
        if (performance.now() - zuletzt > 40) { spaeter(); await pause(); zuletzt = performance.now(); }
      }
    }
    spaeter();
  }).catch(e => console.warn('Vorschaubilder', e));
}
let spZeit; function spaeter() { if (!spZeit) spZeit = setTimeout(() => { spZeit = 0; zeigeLeiste(); zeigeDateien(); }, 250); }

function zeigeDateien() {
  const d = $('#dateien'), ids = Object.keys(p.dateien);
  d.innerHTML = `<h2>Dateien</h2><button data-a="oeffnen">${ic('plus')}Öffnen</button>${laedt ? '<p class="leise">Dateien werden gelesen …</p>' : ''}` + (ids.length ? ids.map(id => { const x = p.dateien[id], m = medien.get(id);
    return `<div class="datei" data-datei="${id}">${x.art === 'ton' ? `<div class="tonbild">${ic('note')}</div>` : '<canvas width="144" height="82"></canvas>'}<div title="${esc(x.name)}"><b>${esc(x.name)}</b>${m ? `<small>${x.art === 'bild' ? 'Foto' : zeit(x.dauer, 0)}</small>` : '<small class="weg">Datei fehlt</small>'}</div>${m ? `<button class="ico" data-a="nochmal" data-id="${id}" title="Noch einmal einfügen" aria-label="${esc(x.name)} noch einmal einfügen">${ic('plus')}</button>` : `<button data-a="suchen" data-id="${id}" class="ico" title="Datei suchen" aria-label="${esc(x.name)} suchen">…</button>`}</div>`; }).join('') : laedt ? '' : '<p class="leise">Noch nichts geöffnet.</p>');
  d.querySelectorAll('.datei canvas').forEach(c => { const m = medien.get(c.parentNode.dataset.datei), b = m?.daumen[0]; if (b) decke(c.getContext('2d'), b, 0, 0, 144, 82); });
}
function decke(x, b, l, o, w, h) { const f = Math.max(w / b.width, h / b.height), sw = w / f, sh = h / f; x.drawImage(b, (b.width - sw) / 2, (b.height - sh) / 2, sw, sh, l, o, w, h); }

/* ---------- Vorschau ---------- */
const cv = $('#bild'), ctx = cv.getContext('2d', { alpha: false }); let W = 1280, H = 720;
function groesse() {
  ({ w: W, h: H } = Kern.masse(p.format, 720)); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const b = $('#buehne'), f = Math.min(b.clientWidth / W, b.clientHeight / H); cv.style.width = Math.floor(W * f) + 'px'; cv.style.height = Math.floor(H * f) + 'px'; dreckig = true;
}
new ResizeObserver(() => { groesse(); zeigeLeiste(); }).observe($('#buehne'));

let ak, summe; const pool = new Map(); // Abspieler je Stück
function klang() { if (!ak) { ak = new AudioContext({ latencyHint: 'interactive' }); summe = ak.createDynamicsCompressor(); summe.threshold.value = -1; summe.ratio.value = 20; summe.knee.value = 0; summe.attack.value = .001; summe.connect(ak.destination); for (const q of pool.values()) kabel(q); } ak.resume(); }
function kabel(q) { if (q.g || !ak) return; q.g = ak.createGain(); q.g.gain.value = 0; ak.createMediaElementSource(q.el).connect(q.g).connect(summe); }
function abspieler(c) {
  let q = pool.get(c.id); const m = medien.get(c.datei); if (!m) return null; if (q && q.url !== m.url) { raus(c.id); q = null; }
  if (!q) {
    const el = document.createElement(m.art === 'ton' ? 'audio' : 'video'); el.preload = 'auto'; el.playsInline = true; el.src = m.url; q = { el, url: m.url, wunsch: null };
    el.onseeked = () => { if (q.wunsch !== null) { const w = q.wunsch; q.wunsch = null; el.currentTime = w; } else dreckig = true; }; el.onloadeddata = () => dreckig = true;
    pool.set(c.id, q); kabel(q);
  }
  q.jung = performance.now(); return q;
}
function raus(id) { const q = pool.get(id); if (!q) return; q.el.pause(); q.g?.disconnect(); q.el.onseeked = q.el.onloadeddata = null; q.el.removeAttribute('src'); q.el.load(); pool.delete(id); }
function stelle(q, z) { if (q.el.seeking) { q.wunsch = z; return; } if (Math.abs(q.el.currentTime - z) > .002) q.el.currentTime = z; }
const istVideo = s => p.dateien[s.c.datei]?.art === 'video';

function gleiche(steht) { // Abspieler an die Filmzeit t angleichen
  const z = zeigeZeit(), an = aktive(l, z), dran = new Set();
  const lauf = (q, ziel, v, g, spiel) => {
    if (q.g) q.g.gain.setTargetAtTime(spiel ? g : 0, ak.currentTime, .008);
    if (!spiel) { if (!q.el.paused) q.el.pause(); stelle(q, ziel + .001); return; }
    if (q.el.playbackRate !== v) q.el.playbackRate = v;
    if (q.el.paused && !q.el.ended) { if (Math.abs(q.el.currentTime - ziel) > .08) stelle(q, ziel); if (!q.el.seeking) q.el.play().catch(() => {}); }
  };
  for (const s of an) if (istVideo(s)) { const q = abspieler(s.c); if (!q) continue; dran.add(s.c.id); lauf(q, quellzeit(s, z), s.c.tempo, Kern.pegel(s, z), spielt); }
  if (spielt) for (const s of l) if (istVideo(s) && s.start > z && s.start < z + 2.5) { const q = abspieler(s.c); if (!q) continue; dran.add(s.c.id); lauf(q, s.c.von, s.c.tempo, 0, false); }
  for (const a of p.ton) if (z >= a.start - 1 && z < Kern.tonEnde(a)) {
    const q = abspieler(a); if (!q) continue; dran.add(a.id); const ziel = a.von + Math.max(0, z - a.start), laeuft = spielt && !steht && z >= a.start;
    if (laeuft && !q.el.paused && !q.el.seeking && Math.abs(q.el.currentTime - ziel) > .15) q.el.currentTime = ziel; lauf(q, ziel, 1, Kern.tonPegel(a, z), laeuft);
  }
  for (const [id, q] of pool) if (!dran.has(id)) { if (!q.el.paused) q.el.pause(); q.g?.gain.setTargetAtTime(0, ak.currentTime, .005); }
  if (pool.size > 7) [...pool].filter(([id]) => !dran.has(id)).sort((a, b) => a[1].jung - b[1].jung).slice(0, pool.size - 7).forEach(([id]) => raus(id));
  return an;
}
const zeigeZeit = () => Math.min(t, Math.max(0, gesamt - .02));
let letzte = 0, hing = 0, wartet = 0;
function takt(jetzt) {
  requestAnimationFrame(takt); const dt = Math.min(.1, (jetzt - letzte) / 1000); letzte = jetzt; if (exportiert) return;
  if (spielt) {
    const v = aktive(l, t).filter(istVideo).pop(), q = v && pool.get(v.c.id); let z = t + dt;
    if (q) {
      if (q.el.readyState < 3 || q.el.seeking) { if (!q.el.ended) z = t; }
      else if (!q.el.paused && !q.el.ended) { const d = v.start + (q.el.currentTime - v.c.von) / v.c.tempo - z; z = Math.max(t, z + (Math.abs(d) > .25 ? d : d * .1)); }
    }
    hing = z === t ? hing + 1 : 0; t = z; if (t >= gesamt) { t = gesamt; halt(); }
  }
  if (!spielt && !dreckig) return;
  const an = gleiche(hing > 4), bilder = new Map(); let bereit = true;
  for (const s of an) {
    const m = medien.get(s.c.datei); if (!m) continue;
    if (m.art === 'bild') { bilder.set(s.c.id, { bild: m.bitmap, w: m.w, h: m.h }); continue; }
    const q = pool.get(s.c.id); if (q && q.el.readyState >= 2) bilder.set(s.c.id, { bild: q.el, w: q.el.videoWidth, h: q.el.videoHeight }); else bereit = false;
  }
  if (bereit) wartet = 0; else if (!wartet) wartet = jetzt;
  if (bereit || jetzt - wartet > 1500) { Bild.film(ctx, p, l, zeigeZeit(), W, H, bilder); dreckig = !bereit; }
  zeigeMarke();
}
function spiele() { if (!gesamt) return; klang(); if (t >= gesamt - .05) t = 0; spielt = true; hing = 0; zeigeSpiel(); }
function halt() { spielt = false; dreckig = true; zeigeSpiel(); }
function zeigeSpiel() { const b = $('#spiel'); b.innerHTML = ic(spielt ? 'halt' : 'spiel'); b.setAttribute('aria-label', spielt ? 'Anhalten' : 'Abspielen'); }
function gehe(z, folge) { t = klemme(z, 0, gesamt); if (spielt) for (const q of pool.values()) q.el.pause(); dreckig = true; zeigeMarke(); if (folge) sichtbar(); }

/* Text und Bildausschnitt direkt im Bild verschieben */
function zeigeRahmen() {
  const r = $('#rahmen'), f = wahl && finde(p, wahl), x = f?.x; if (!f || f.art !== 'texte' || spielt || t < x.start || t >= x.start + x.dauer) { r.hidden = true; return; }
  ctx.save(); const m = Bild.textBild(ctx, x, W, H); ctx.restore(); const k = cv.clientWidth / W;
  Object.assign(r.style, { left: cv.offsetLeft + m.l * k + 'px', top: cv.offsetTop + m.o * k + 'px', width: m.b * k + 'px', height: m.h * k + 'px' }); r.hidden = false;
}
$('#buehne').addEventListener('pointerdown', e => {
  if (e.target !== cv || e.button) return; if (spielt) return halt();
  const r = cv.getBoundingClientRect(), k = W / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k; ctx.save();
  const tx = p.texte.filter(q => t >= q.start && t < q.start + q.dauer).reverse().find(q => { const m = Bild.textBild(ctx, q, W, H); return x >= m.l && x <= m.l + m.b && y >= m.o && y <= m.o + m.h; }); ctx.restore();
  const s = aktive(l, zeigeZeit()).pop(); waehleStueck(tx ? tx.id : s?.c.id || null); const o = tx || s?.c; if (!o) return; const alt = { x: o.x, y: o.y }; cv.setPointerCapture(e.pointerId);
  cv.onpointermove = b => { let nx = alt.x + (b.clientX - e.clientX) / r.width, ny = alt.y + (b.clientY - e.clientY) / r.height; if (Math.hypot(b.clientX - e.clientX, b.clientY - e.clientY) < 4 && o.x === alt.x && o.y === alt.y) return;
    if (tx) { nx = klemme(nx, 0, 1); ny = klemme(ny, 0, 1); } const m = tx ? .5 : 0; if (Math.abs(nx - m) < .015) nx = m; if (Math.abs(ny - m) < .015) ny = m; o.x = nx; o.y = ny; dreckig = true; };
  cv.onpointerup = cv.onpointercancel = () => { cv.onpointermove = cv.onpointerup = cv.onpointercancel = null; merke(); };
});

/* ---------- Zeitleiste ---------- */
const leiste = $('#leiste'), bahn = $('#bahn'); let zug = null, baut = false;
const px = z => LINKS + z * pps, sek = x => (x - LINKS) / pps;
const minPps = () => klemme((leiste.clientWidth - 2 * LINKS - 60) / Math.max(gesamt, 1), .02, 60), MAX_PPS = 300;
function setzePps(v, bei) { const a = bei ?? px(t) - leiste.scrollLeft, z = sek(leiste.scrollLeft + a); pps = klemme(v, minPps(), MAX_PPS); zeigeLeiste(); leiste.scrollLeft = px(z) - a; zeigeLeiste(); }
function ganz() { pps = minPps(); leiste.scrollLeft = 0; zeigeLeiste(); }
function reihen(liste, ende) { const r = []; return liste.map(x => { let i = r.findIndex(e => e <= x.start + 1e-6); if (i < 0) i = r.length; r[i] = ende(x); return i; }); }
function zeigeLeiste() {
  if (pps < minPps()) pps = minPps();
  const breit = Math.max(leiste.clientWidth, px(Math.max(gesamt, ...p.ton.map(Kern.tonEnde), ...p.texte.map(x => x.start + x.dauer))) + leiste.clientWidth * .3);
  const sl = leiste.scrollLeft, sr = sl + leiste.clientWidth, fokus = document.activeElement?.dataset?.stueck;
  const sicht = (a, b) => b > sl - 50 && a < sr + 50;
  const zeile = (art, liste, vonBis, hoch, hinweis) => { const r = art === 'clips' ? liste.map(() => 0) : reihen(liste, x => vonBis(x)[1]), n = Math.max(1, ...r.map(i => i + 1));
    return `<div class="spur" data-spur="${art}" style="height:${n * (hoch + 3)}px">` + (liste.length ? liste.map((x, i) => { const [a, b, y, ueb] = vonBis(x), li = px(a), re = px(b); if (!sicht(li, re)) return '';
      const d = p.dateien[y.datei], name = art === 'texte' ? y.text : d?.name || '';
      return `<button class="stueck ${art}${y.id === wahl ? ' an' : ''}${d && !medien.has(y.datei) ? ' fehlt' : ''}${zug?.id === y.id && zug.reihen ? ' zug' : ''}" data-stueck="${y.id}" style="left:${li}px;width:${Math.max(4, re - li - (art === 'clips' ? 1 : 0))}px;top:${r[i] * (hoch + 3)}px;height:${hoch}px" aria-label="${ARTEN[d?.art] || 'Text'} ${esc(name)}, ${zeit(b - a)} lang" aria-pressed="${y.id === wahl}">${art === 'texte' ? '' : '<canvas></canvas>'}${ueb ? `<u style="width:${ueb * pps}px"></u>` : ''}<span>${esc(name)}${y.tempo && y.tempo !== 1 ? ` · ${String(y.tempo).replace('.', ',')}×` : ''}</span><i data-k="l"></i><i data-k="r"></i></button>`; }).join('') : `<div class="hinweis">${hinweis}</div>`) + '</div>'; };
  bahn.style.width = breit + 'px';
  bahn.innerHTML = '<canvas id="lineal"></canvas>' + zeile('texte', p.texte, x => [x.start, x.start + x.dauer, x], 28, l.length ? 'Texte und Titel' : '') + zeile('clips', l, s => [s.start, s.ende, s.c, s.ueb], 68, 'Videos und Fotos') + zeile('ton', p.ton, a => [a.start, Kern.tonEnde(a), a], 40, 'Musik und Sprache') + (l.length ? `<div id="danach" style="left:${px(gesamt)}px"></div>` : '') + '<div id="marke"></div>';
  if (zug?.reihen) { const c = bahn.querySelector('[data-spur=clips]'), m = document.createElement('div'); m.id = 'luecke'; m.style.cssText = `left:${px(zug.ziel < l.length ? l[zug.ziel].start : gesamt)}px;top:${c.offsetTop}px;height:${c.offsetHeight}px`; bahn.append(m); }
  lineal(sl); bahn.querySelectorAll('.stueck canvas').forEach(maleStueck); zeigeMarke();
  if (fokus) { baut = true; bahn.querySelector(`[data-stueck="${wahl || fokus}"]`)?.focus({ preventScroll: true }); baut = false; }
  const a = Math.log(minPps()), z = Math.log(MAX_PPS); $('#lupe').value = (Math.log(pps) - a) / (z - a) * 100;
}
function lineal(sl) {
  const c = $('#lineal'), w = leiste.clientWidth, r = devicePixelRatio; c.width = w * r; c.height = 28 * r; c.style.cssText = `width:${w}px;left:0;height:28px;position:sticky;`;
  const x = c.getContext('2d'); x.scale(r, r); x.font = '12px "Segoe UI",system-ui,sans-serif'; const s = [.1, .2, .5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600].find(q => q * pps >= 74) || 7200, k = s / 5;
  for (let i = Math.max(0, Math.floor(sek(sl) / k)); px(i * k) < sl + w; i++) { const X = px(i * k) - sl, g = i % 5 === 0; x.fillStyle = g ? '#8b9290' : '#4c5251'; x.fillRect(X, g ? 16 : 22, 1, 12); if (g) { x.fillStyle = '#b4bab8'; x.fillText(zeit(i * k, s < 1 ? 1 : 0), X + 4, 18); } }
}
function maleStueck(c) {
  const b = c.parentNode, f = finde(p, b.dataset.stueck), y = f.x, m = medien.get(y.datei); if (!m) return;
  const li = parseFloat(b.style.left), w = parseFloat(b.style.width), h = parseFloat(b.style.height), a = Math.max(0, leiste.scrollLeft - li - 80), z = Math.min(w, leiste.scrollLeft + leiste.clientWidth - li + 80); if (z <= a) return;
  const r = Math.min(2, devicePixelRatio); c.width = Math.ceil((z - a) * r); c.height = h * r; c.style.left = a + 'px'; c.style.width = z - a + 'px'; const x = c.getContext('2d'); x.scale(r, r); x.translate(-a, 0);
  const v = (y.tempo || 1) / pps; let oben = 0, hoch = h;
  if (f.art === 'clips') {
    const bh = m.pegel ? h - 18 : h, bw = Math.max(24, bh * Math.min(2, m.w / m.h));
    for (let i = Math.floor(a / bw); i * bw < z; i++) { const q = y.von + (i + .5) * bw * v, k = m.art === 'bild' ? 0 : klemme(Math.floor(q / m.schritt), 0, Math.max(0, m.daumen.length - 1)), d = m.daumen[k]; if (d) decke(x, d, i * bw, 0, bw, bh); }
    oben = bh; hoch = 18; if (m.pegel) { x.fillStyle = '#143f3a'; x.fillRect(a, oben, z - a, hoch); }
  }
  if (m.pegel) { x.fillStyle = y.stumm ? '#5a6462' : f.art === 'ton' ? '#a5e0d6' : '#5fc0b1'; for (let X = Math.floor(a); X < z; X++) { let i = Math.floor((y.von + X * v) * 50), e = Math.max(i + 1, Math.floor((y.von + (X + 1) * v) * 50)), g = 0; if (e - i > 40) i = e - 40; for (; i < e; i++) if (m.pegel[i] > g) g = m.pegel[i]; const H = Math.max(1, Math.min(1, g / 255 * (y.laut ?? 1)) * (hoch - 3)); x.fillRect(X, oben + (hoch - H) / 2, 1, H); } }
}
function zeigeMarke() { const m = $('#marke'); if (m) m.style.left = px(t) + 'px'; $('#uhr').textContent = `${zeit(t)} von ${zeit(gesamt)}`; if (spielt) sichtbar(true); zeigeRahmen(); }
function sichtbar(lauf) { const x = px(t) - leiste.scrollLeft, w = leiste.clientWidth; if (x > w - 40 || x < 0) leiste.scrollLeft = px(t) - (lauf ? 60 : w / 2); }
let rollt; leiste.addEventListener('scroll', () => { if (!rollt) rollt = requestAnimationFrame(() => { rollt = 0; zeigeLeiste(); }); });
leiste.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey) setzePps(pps * Math.exp(-klemme(e.deltaY, -120, 120) / 300), e.clientX - leiste.getBoundingClientRect().left); else if (e.shiftKey || leiste.scrollHeight <= leiste.clientHeight) leiste.scrollLeft += e.deltaY + e.deltaX; else { leiste.scrollTop += e.deltaY; leiste.scrollLeft += e.deltaX; } }, { passive: false });
$('#lupe').oninput = e => { const a = Math.log(minPps()), z = Math.log(MAX_PPS); setzePps(Math.exp(a + (z - a) * e.target.value / 100)); };

function raste(z, ohne) { // an Marke und Schnittkanten einrasten
  const k = [0, t, gesamt, ...l.map(s => s.start), ...p.ton.filter(a => a.id !== ohne).flatMap(a => [a.start, Kern.tonEnde(a)]), ...p.texte.filter(x => x.id !== ohne).flatMap(x => [x.start, x.start + x.dauer])];
  let b = z, d = 8 / pps; for (const x of k) if (Math.abs(x - z) < d) { d = Math.abs(x - z); b = x; } return b;
}
const beiMaus = e => sek(e.clientX - leiste.getBoundingClientRect().left + leiste.scrollLeft);
leiste.addEventListener('pointerdown', e => {
  if (e.button || exportiert) return; const r = leiste.getBoundingClientRect(); if (e.clientX - r.left > leiste.clientWidth || e.clientY - r.top > leiste.clientHeight) return; // Rollbalken
  const b = e.target.closest('.stueck'), k = e.target.dataset.k;
  if (!b) { if (spielt) halt(); zug = { marke: true }; if (!e.target.closest('#lineal')) waehleStueck(null); gehe(beiMaus(e)); }
  else { const id = b.dataset.stueck, f = finde(p, id); halt(); waehleStueck(id); const s = l.find(q => q.c.id === id); zug = { id, k, art: f.art, x: e.clientX, m0: beiMaus(e), alt: { ...f.x }, start: s?.start, los: false, t0: t }; }
  leiste.setPointerCapture(e.pointerId); e.preventDefault(); (b ? bahn.querySelector(`[data-stueck="${b.dataset.stueck}"]`) : leiste)?.focus({ preventScroll: true });
});
leiste.addEventListener('pointermove', e => {
  if (!zug) return; if (zug.marke) return gehe(beiMaus(e)); if (!zug.los && Math.abs(e.clientX - zug.x) < 4) return; zug.los = true;
  const f = finde(p, zug.id); if (!f) return; let d = beiMaus(e) - zug.m0; const y = f.x, alt = zug.alt;
  if (zug.k) {
    const links = zug.k === 'l', s0 = f.art === 'clips' ? zug.start : alt.start, lang = f.art === 'texte' ? alt.dauer : (alt.bis - alt.von) / (alt.tempo || 1), kantenzeit = links ? s0 : s0 + lang;
    if (!(f.art === 'clips' && links)) d = raste(kantenzeit + d, zug.id) - kantenzeit;
    Kern.kante(p, zug.id, zug.k, d, alt); l = lage(p); gesamt = laenge(p, l);
    const s = l.find(q => q.c.id === zug.id); t = f.art === 'clips' ? (links ? s.start + s.ueb : s.ende - .03) : t; dreckig = true; zeigeLeiste();
    // beim Kürzen am Anfang bleibt das rechte Ende unter der Maus stehen, erst danach rückt alles auf
    bahn.style.transform = f.art === 'clips' && links ? `translateX(${(lang - s.dauer) * pps}px)` : ''; $('#uhr').textContent = `${zeit(f.art === 'texte' ? y.dauer : (y.bis - y.von) / (y.tempo || 1))} lang`;
  } else if (zug.art === 'clips') {
    zug.reihen = true; const z = beiMaus(e); let g = l.findIndex(s => z < s.start + s.dauer / 2); if (g < 0) g = l.length; zug.ziel = g; zeigeLeiste();
  } else {
    const lang = zug.art === 'ton' ? alt.bis - alt.von : alt.dauer; let s = alt.start + d; const a = raste(s, zug.id), b = raste(s + lang, zug.id) - lang; s = Math.abs(a - s) > 1e-9 ? a : b; y.start = Math.max(0, s); l = lage(p); gesamt = laenge(p, l); dreckig = true; zeigeLeiste();
  }
});
function zugEnde(e) {
  if (!zug) return; const z = zug; zug = null; bahn.style.transform = ''; if (z.marke) return; if (!z.los) return;
  if (e.type === 'pointercancel') { Object.assign(finde(p, z.id).x, z.alt); neu(); return; }
  if (z.reihen) { Kern.schiebe(p, z.id, z.ziel); l = lage(p); t = l.find(s => s.c.id === z.id).start; } else if (!z.k) t = z.t0;
  merke();
}
leiste.addEventListener('pointerup', zugEnde); leiste.addEventListener('pointercancel', zugEnde);
bahn.addEventListener('focusin', e => { const id = e.target.dataset?.stueck; if (id && id !== wahl && !zug && !baut && e.target.matches(':focus-visible')) { waehleStueck(id); const s = l.find(q => q.c.id === id); gehe(s ? s.start + s.ueb : finde(p, id).x.start, true); } });
function waehleStueck(id) { if (wahl === id) return; wahl = id; knoepfe(); zeigeLeiste(); zeigeWerte(); }

/* ---------- Einstellungen rechts ---------- */
const komma = (x, n = 1) => x.toLocaleString('de-DE', { maximumFractionDigits: n }), prozent = x => Math.round(x * 100) + ' %', sekunden = x => x ? komma(x) + ' s' : 'aus';
const ANZEIGE = { laut: prozent, zoom: prozent, hell: prozent, kontrast: prozent, satt: prozent, tempo: x => komma(x, 2) + '×', ein: sekunden, aus: sekunden, ueb: sekunden, gr: x => komma(x) };
const regler = (x, k, name, a, z, s) => `<label class="feld"><span>${name}<output data-o="${k}">${ANZEIGE[k](x[k])}</output></span><input type="range" data-w="${k}" min="${a}" max="${z}" step="${s}" value="${x[k]}"></label>`;
const auswahl = (x, k, name, w) => `<label class="feld"><span>${name}</span><select data-w="${k}">${w.map(([v, n]) => `<option value="${esc(v)}"${x[k] === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
const haken = (x, k, name) => `<label class="haken"><input type="checkbox" data-w="${k}"${x[k] ? ' checked' : ''}>${name}</label>`;
const zahl = (k, name, v) => `<label class="feld"><span>${name}</span><input type="number" data-z="${k}" min="0" step="0.1" value="${Math.round(v * 100) / 100}"></label>`;
function zeigeWerte() {
  const w = $('#werte'), f = wahl && finde(p, wahl), oben = w.scrollTop; if (w.contains(document.activeElement) && document.activeElement.matches('textarea,input[type=range],input[type=number],input[type=color]') && f && w.dataset.fuer === wahl) return anzeigen(f.x);
  w.dataset.fuer = wahl || '';
  if (!f) { w.innerHTML = l.length ? `<h2>So geht es weiter</h2><ul class="tipps"><li><b>Schneiden:</b> Marke an die Stelle ziehen und „Teilen“ drücken. Den überflüssigen Teil anklicken und löschen.</li><li><b>Kürzen:</b> Ein Stück an seinem linken oder rechten Rand ziehen.</li><li><b>Umsortieren:</b> Ein Stück greifen und an eine andere Stelle ziehen.</li><li><b>Einstellen:</b> Ein Stück anklicken. Hier erscheinen dann Tempo, Lautstärke, Farben und Übergänge.</li></ul>` : ''; return; }
  const x = f.x, d = p.dateien[x.datei];
  if (f.art === 'texte') w.innerHTML = `<h2>Text</h2><section><label class="feld"><span>Inhalt</span><textarea data-w="text">${esc(x.text)}</textarea></label>${regler(x, 'gr', 'Größe', 2, 30, .5)}<div class="zwei"><label class="feld"><span>Farbe</span><input type="color" data-w="farbe" value="${x.farbe}"></label>${auswahl(x, 'grund', 'Hintergrund', [['schatten', 'Schatten'], ['dunkel', 'Dunkles Feld'], ['hell', 'Helles Feld'], ['ohne', 'Ohne']])}</div>${auswahl(x, 'schrift', 'Schrift', ['Segoe UI', 'Arial', 'Georgia', 'Impact', 'Comic Sans MS', 'Courier New', 'Segoe Script'].map(s => [s, s]))}${haken(x, 'fett', 'Fett')}${haken(x, 'blende', 'Weich ein- und ausblenden')}</section>
    <section><h3>Platz im Bild</h3><div class="reihe"><button data-a="lage" data-y=".14">Oben</button><button data-a="lage" data-y=".5">Mitte</button><button data-a="lage" data-y=".82">Unten</button></div><p class="leise">Oder den Text im Bild mit der Maus verschieben.</p></section><section><div class="zwei">${zahl('start', 'Beginn (s)', x.start)}${zahl('dauer', 'Dauer (s)', x.dauer)}</div></section>`;
  else if (f.art === 'ton') w.innerHTML = `<h2>Ton</h2><section>${regler(x, 'laut', 'Lautstärke', 0, 2, .05)}${regler(x, 'ein', 'Einblenden', 0, 10, .5)}${regler(x, 'aus', 'Ausblenden', 0, 10, .5)}</section><section>${zahl('start', 'Beginn im Film (s)', x.start)}<button data-a="bisende">Am Filmende abschneiden</button></section>`;
  else w.innerHTML = `<h2>${d.art === 'bild' ? 'Foto' : 'Video'}</h2>` + (d.art === 'bild' ? `<section>${zahl('dauer', 'Dauer (s)', x.bis - x.von)}</section>` : `<section><h3>Tempo</h3><div class="reihe">${[.5, 1, 1.5, 2, 4].map(v => `<button data-a="tempo" data-v="${v}" aria-pressed="${x.tempo === v}">${komma(v)}×</button>`).join('')}</div>${regler(x, 'tempo', 'Genau', .25, 4, .05)}</section>`) + (d.ton ? `<section><h3>Ton</h3>${regler(x, 'laut', 'Lautstärke', 0, 2, .05)}${haken(x, 'stumm', 'Stumm')}</section>` : '') +
    `<section><h3>Übergang</h3>${f.i ? regler(x, 'ueb', 'Aus dem vorigen Stück überblenden', 0, 3, .1) : ''}${regler(x, 'ein', 'Aus Schwarz einblenden', 0, 5, .1)}${regler(x, 'aus', 'Nach Schwarz ausblenden', 0, 5, .1)}</section>
    <section><h3>Bild</h3>${auswahl(x, 'passung', 'Ränder', [['ganz', 'Ganzes Bild, schwarze Ränder'], ['unscharf', 'Ganzes Bild, unscharfe Ränder'], ['fuellen', 'Bild füllen, Rand abschneiden']])}${regler(x, 'zoom', 'Vergrößern', 1, 4, .05)}<p class="leise" style="margin-bottom:10px">Den Ausschnitt im Bild mit der Maus verschieben.</p><div class="reihe"><button data-a="dreh">Drehen</button><button data-a="spiegel" aria-pressed="${x.spiegel}">Spiegeln</button></div></section>
    <section><h3>Farbe</h3>${auswahl(x, 'filter', 'Stimmung', Object.entries(FILTER).map(([k, v]) => [k, v[0]]))}${regler(x, 'hell', 'Helligkeit', .4, 1.8, .02)}${regler(x, 'kontrast', 'Kontrast', .4, 1.8, .02)}${regler(x, 'satt', 'Sättigung', 0, 2, .02)}</section><section><button data-a="grundwerte">Alles zurücksetzen</button></section>`;
  w.scrollTop = oben;
}
function anzeigen(x) { $('#werte').querySelectorAll('[data-o]').forEach(o => o.textContent = ANZEIGE[o.dataset.o](x[o.dataset.o])); $('#werte').querySelectorAll('[data-a=tempo]').forEach(b => b.setAttribute('aria-pressed', x.tempo === +b.dataset.v)); }
$('#werte').addEventListener('input', e => {
  const f = wahl && finde(p, wahl), k = e.target.dataset.w; if (!f || !k) return; const el = e.target; halt();
  f.x[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
  if (['ein', 'aus', 'ueb'].includes(k) && f.art === 'clips') { neu(); const s = l[f.i], o = f.x[k]; t = k === 'aus' ? Math.max(s.start, s.ende - o / 2) : s.start + (k === 'ueb' ? s.ueb : o) / 2; if (!o) t = s.start; }
  neu(); anzeigen(f.x);
});
$('#werte').addEventListener('change', e => {
  const f = wahl && finde(p, wahl), k = e.target.dataset.z;
  if (f && k) { const v = parseFloat(e.target.value); if (v >= 0) { if (k === 'start') f.x.start = v; else if (f.art === 'texte') f.x.dauer = Math.max(Kern.MIN, v); else f.x.bis = f.x.von + Math.max(Kern.MIN, v); } }
  merke();
});

/* ---------- Befehle ---------- */
function schneideWeg(seite) { // alles vor bzw. nach der Marke entfernen, bezogen auf das gewählte Stück
  let f = wahl && finde(p, wahl); const drin = f && (f.art === 'clips' ? t > l[f.i].start && t < l[f.i].ende : t > f.x.start && t < (f.art === 'ton' ? Kern.tonEnde(f.x) : f.x.start + f.x.dauer));
  const links = drin ? f.x.id : aktive(l, t).pop()?.c.id; if (!links) return melde('Stelle die Marke in das Stück, das du kürzen willst.');
  f = finde(p, links); const anfang = f.art === 'clips' ? l[f.i].start : f.x.start, rechts = Kern.teile(p, t, links); if (!rechts) return melde('Hier bleibt kein Stück zum Abschneiden übrig.');
  if (seite === 'vorn') { Kern.loesche(p, links); wahl = rechts; if (f.art === 'clips') t = anfang; } else { Kern.loesche(p, rechts); wahl = links; }
  merke(); if (f.art === 'clips') gehe(seite === 'vorn' ? anfang : l.find(s => s.c.id === links).ende);
}
const BEFEHL = {
  oeffnen: async () => { const x = await waehle(); if (x.length) nimm(x); },
  musik: async () => { const x = await waehle(['ton']); if (x.length) nimm(x); },
  nochmal: b => { einreihen(b.dataset.id); merke(); gehe(finde(p, wahl).art === 'clips' ? l.at(-1).start : finde(p, wahl).x.start, true); },
  suchen: async b => { const id = b.dataset.id, x = await waehle([p.dateien[id].art], false); if (x.length) nimm(x, id); },
  spiel: () => spielt ? halt() : spiele(), anfang: () => gehe(0, true), ende: () => gehe(gesamt, true),
  bildweg: () => { halt(); gehe(t - BILD, true); }, bildvor: () => { halt(); gehe(t + BILD, true); },
  teilen: () => { halt(); const r = Kern.teile(p, t, wahl); if (!r) return melde('Stelle die Marke mitten in ein Stück, um es zu teilen.'); wahl = r; merke(); },
  vornweg: () => { halt(); schneideWeg('vorn'); }, hintenweg: () => { halt(); schneideWeg('hinten'); },
  loeschen: () => { if (!wahl) return; halt(); const f = finde(p, wahl), s = f.art === 'clips' ? l[f.i].start : t; Kern.loesche(p, wahl); wahl = null; merke(); gehe(s, true); },
  verdoppeln: () => { if (wahl) { wahl = Kern.verdopple(p, wahl); merke(); } },
  text: () => { if (!l.length) return; halt(); const x = Kern.neuerText(Math.min(t, Math.max(0, gesamt - 1))); x.dauer = Math.min(4, Math.max(1, gesamt - x.start)); p.texte.push(x); wahl = x.id; merke(); gehe(x.start + Math.min(.5, x.dauer / 2), true); const a = $('#werte textarea'); a.focus(); a.select(); },
  lage: b => { const x = finde(p, wahl).x; x.x = .5; x.y = +b.dataset.y; merke(); },
  tempo: b => { finde(p, wahl).x.tempo = +b.dataset.v; merke(); },
  dreh: () => { const x = finde(p, wahl).x; x.dreh = (x.dreh + 90) % 360; merke(); }, spiegel: () => { const x = finde(p, wahl).x; x.spiegel = !x.spiegel; merke(); },
  grundwerte: () => { const x = finde(p, wahl).x, { id, datei, von, bis, ...rest } = Kern.neuerClip(x.datei, p.dateien[x.datei]); Object.assign(x, rest); merke(); },
  bisende: () => { const x = finde(p, wahl).x; if (l.length && Kern.tonEnde(x) > gesamt && gesamt - x.start > Kern.MIN) { x.bis = x.von + gesamt - x.start; merke(); } else melde('Der Ton endet schon vor dem Film.'); },
  zurueck: () => springeStand(vorher, nachher), vor: () => springeStand(nachher, vorher), ganz,
  standbild: () => { halt(); requestAnimationFrame(() => requestAnimationFrame(() => cv.toBlob(b => lade(b, `${dateiname()} ${zeit(t).replace(/[:,]/g, '-')}.png`), 'image/png'))); },
  projekte: zeigeProjekte, neuprojekt: async () => { await sichereJetzt(); wechsle({ id: Kern.neueId(), name: 'Mein Film', p: Kern.leer() }); zu(); },
  projekt: async b => { await sichereJetzt(); const x = await lager('projekte', 'readonly', s => s.get(b.dataset.id)); zu(); if (x && x.id !== pid) await oeffneProjekt(x); },
  projektweg: async b => { if (b.dataset.sicher) { const x = await lager('projekte', 'readonly', s => s.get(b.dataset.id)); await lager('projekte', 'readwrite', s => s.delete(b.dataset.id)); for (const id of Object.keys(x?.p.dateien || {})) await lager('dateien', 'readwrite', s => s.delete(id)); if (b.dataset.id === pid) wechsle({ id: Kern.neueId(), name: 'Mein Film', p: Kern.leer() }); zeigeProjekte(); } else { b.dataset.sicher = 1; b.textContent = 'Wirklich löschen?'; } },
  hilfe: () => auf(`<h2>Hilfe</h2><p>Deine Videos bleiben auf diesem PC. Der Filmsnieder ändert die Originaldateien nicht; „Film speichern“ schreibt eine neue MP4-Datei.</p><dl class="tasten">${[['Leertaste', 'Abspielen und anhalten'], ['S', 'An der Marke teilen'], ['Q / W', 'Alles vor / nach der Marke abschneiden'], ['Entf', 'Auswahl löschen'], ['← / →', 'Ein Bild zurück / vor'], ['Umschalt + ← / →', 'Eine Sekunde zurück / vor'], ['↑ / ↓', 'Zum vorigen / nächsten Schnitt'], ['T', 'Text einfügen'], ['Strg + D', 'Verdoppeln'], ['Strg + Z / Y', 'Rückgängig / wiederholen'], ['Strg + Mausrad', 'Zeitleiste vergrößern'], ['Strg + S', 'Film speichern']].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><p class="leise" style="margin:18px 0 0">Der Filmsnieder nutzt <a href="https://github.com/Vanilagy/mediabunny" target="_blank" rel="noopener">mediabunny</a> (MPL 2.0) und den AAC-Encoder aus <a href="https://ffmpeg.org" target="_blank" rel="noopener">FFmpeg</a> (LGPL 2.1).</p><div class="knoepfe"><button data-a="zu">Schließen</button></div>`),
  zu, export: zeigeExport, exportlos: exportiere, exporthalt: () => abbruch?.abort(new DOMException('', 'AbortError')),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; if (e.detail && !fenster.contains(b)) b.blur(); BEFEHL[b.dataset.a]?.(b); });
const TASTEN = { ' ': 'spiel', s: 'teilen', q: 'vornweg', w: 'hintenweg', t: 'text', Delete: 'loeschen', Backspace: 'loeschen', Home: 'anfang', End: 'ende' };
addEventListener('keydown', e => {
  if (fenster.open || exportiert) return; const z = e.target, tippt = z.matches?.('textarea,select,input:not([type=range]):not([type=checkbox])'), k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (e.ctrlKey || e.metaKey) { if (k === 's') { e.preventDefault(); if (l.length) zeigeExport(); } if (tippt) return; const a = k === 'z' ? (e.shiftKey ? 'vor' : 'zurueck') : { y: 'vor', d: 'verdoppeln', o: 'oeffnen' }[k]; if (a) { e.preventDefault(); BEFEHL[a](); } return; }
  if (tippt || e.altKey) return; if (k === ' ' && z.closest?.('button:not(.stueck),input')) return;
  if (k.startsWith('Arrow') || k === 'Home' || k === 'End') { if (z.matches?.('input[type=range]')) return; e.preventDefault(); if (k === 'ArrowLeft' || k === 'ArrowRight') { halt(); return gehe(t + (k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : BILD), true); }
    if (k === 'ArrowUp' || k === 'ArrowDown') { const s = [...new Set([0, ...l.map(q => q.start), gesamt])]; const n = k === 'ArrowUp' ? s.filter(q => q < t - .01).pop() : s.find(q => q > t + .01); if (n !== undefined) gehe(n, true); return; } }
  const a = TASTEN[k]; if (a) { e.preventDefault(); if (gesamt) BEFEHL[a](); }
});
$('#format').onchange = e => { p.format = e.target.value; groesse(); merke(); e.target.blur(); };
$('#name').oninput = e => { pname = e.target.value.trim() || 'Mein Film'; sichere(); }; $('#name').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };

/* ---------- Projekte ---------- */
function wechsle(x) { halt(); for (const id of [...pool.keys()]) raus(id); for (const m of medien.values()) { URL.revokeObjectURL(m.url); m.ein?.dispose(); } medien.clear(); pid = x.id; pname = x.name; p = x.p; t = 0; wahl = null; vorher = []; nachher = []; gespeichert = JSON.stringify(p); groesse(); neu(); zeigeWerte(); zeigeDateien(); ganz(); }
async function oeffneProjekt(x) { // braucht einen Klick, weil der Browser nach dem Zugriff auf die Dateien fragt
  wechsle(x); laedt++; zeigeDateien(); let fehlt = 0;
  for (const id of Object.keys(p.dateien)) {
    const g = await lager('dateien', 'readonly', s => s.get(id)).catch(() => null); let file = g?.file;
    try { if (g?.griff && (await g.griff.queryPermission({ mode: 'read' }) === 'granted' || await g.griff.requestPermission({ mode: 'read' }) === 'granted')) file = await g.griff.getFile(); if (!file) throw 0; const m = await lies(file); if (pid !== x.id) break; medien.set(id, m); vermesse(id); } catch { fehlt++; }
    neu(); zeigeDateien();
  }
  laedt--; zeigeDateien(); ganz(); if (fehlt && pid === x.id) melde(`${fehlt === 1 ? 'Eine Datei wurde' : fehlt + ' Dateien wurden'} nicht gefunden. Klicke links bei „Datei fehlt“ auf „…“ und wähle sie neu aus.`, true);
}
const datum = z => new Date(z).toLocaleString('de-DE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
async function zeigeProjekte() {
  halt(); await sichereJetzt(); const x = (await lager('projekte', 'readonly', s => s.getAll()).catch(() => [])).sort((a, b) => b.zeit - a.zeit);
  auf(`<h2>Projekte</h2><p class="leise">Jede Änderung wird von selbst auf diesem PC gesichert.</p>${x.map(y => `<div class="projekt"><div><b>${esc(y.name)}</b><span class="leise">${y.id === pid ? 'Gerade offen' : datum(y.zeit)}</span></div>${y.id === pid ? '' : `<button data-a="projekt" data-id="${y.id}">Öffnen</button>`}<button data-a="projektweg" data-id="${y.id}">Löschen</button></div>`).join('') || '<p>Noch keine Projekte.</p>'}<div class="knoepfe"><button data-a="zu">Schließen</button><button class="haupt" data-a="neuprojekt">Neues Projekt</button></div>`);
}
async function leerbild() {
  const x = (await lager('projekte', 'readonly', s => s.getAll()).catch(() => [])).sort((a, b) => b.zeit - a.zeit)[0], geht = window.VideoEncoder && window.VideoDecoder;
  $('#leer').innerHTML = geht ? `<h1>Zieh deine Videos hierher</h1><p class="leise">Auch Fotos und Musik. Alles bleibt auf deinem PC, nichts wird hochgeladen.</p><button class="haupt" data-a="oeffnen">Videos öffnen</button>${x ? `<button data-a="projekt" data-id="${x.id}">„${esc(x.name)}“ weiterbearbeiten</button>` : ''}` : '<h1>Dieser Browser kann keine Videos schneiden</h1><p class="leise">Öffne den Filmsnieder am PC mit Microsoft Edge oder Google Chrome.</p>';
}

/* ---------- Film speichern ---------- */
const dateiname = () => pname.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Mein Film';
function lade(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
const mb = b => b > 9.5e8 ? komma(b / 1e9) + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB';
let wahlEx = {}, abbruch = null;
function zeigeExport() {
  halt(); const fehlt = p.clips.concat(p.ton).some(c => !medien.has(c.datei)); if (fehlt) return melde('Es fehlen noch Dateien. Wähle sie links neu aus oder lösche die rot gestreiften Stücke.', true); if (laedt) return melde('Einen Moment, die Dateien werden noch gelesen.');
  const q = l.map(s => p.dateien[s.c.datei]), kurz = Math.max(...q.map(d => Math.min(d.w, d.h))), fps = Math.max(0, ...q.map(d => d.fps || 0)) || 30, rat = [25, 30, 50, 60];
  const o = { kurz: wahlEx.kurz || (kurz >= 1000 ? 1080 : 720), fps: wahlEx.fps || rat.reduce((a, b) => Math.abs(b - fps) < Math.abs(a - fps) ? b : a), quali: wahlEx.quali || 'gut' };
  const s = (k, name, w) => `<label class="feld"><span>${name}</span><select data-e="${k}">${w.map(([v, n]) => `<option value="${v}"${o[k] == v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
  auf(`<h2>Film speichern</h2>${s('kurz', 'Auflösung', [[720, 'HD (720p)'], [1080, 'Full HD (1080p)'], [1440, 'WQHD (1440p)'], [2160, '4K (2160p)']])}${s('fps', 'Bilder pro Sekunde', rat.map(x => [x, x]))}${s('quali', 'Qualität', [['klein', 'Kleine Datei, zum Verschicken'], ['gut', 'Gut'], ['sehrgut', 'Sehr gut, große Datei']])}<p id="exinfo" class="leise"></p><div class="knoepfe"><button data-a="zu">Abbrechen</button><button class="haupt" data-a="exportlos">Speichern unter …</button></div>`);
  const zeig = () => { fenster.querySelectorAll('[data-e]').forEach(e => o[e.dataset.e] = isNaN(e.value) ? e.value : +e.value); wahlEx = { ...o }; const m = Kern.masse(p.format, o.kurz); $('#exinfo').textContent = `MP4, ${m.w} × ${m.h}, ${zeit(gesamt, 0)} lang, ungefähr ${mb(Export.groesse({ ...o, ...m }, gesamt))}.` + (o.kurz > kurz * 1.2 ? ' Deine Aufnahmen sind kleiner; der Film wird dadurch nicht schärfer.' : ''); };
  fenster.onchange = zeig; zeig();
}
async function exportiere() {
  if (exportiert) return; const o = { ...wahlEx, ...Kern.masse(p.format, wahlEx.kurz) }, name = dateiname() + '.mp4'; let griff = null, ziel = null; fenster.onchange = null;
  if (window.showSaveFilePicker) {
    try { griff = await showSaveFilePicker({ suggestedName: name, types: [{ description: 'MP4-Video', accept: { 'video/mp4': ['.mp4'] } }] }); } catch (e) { if (e.name === 'AbortError') return; griff = null; }
    if (griff) {
      for (const id of Object.keys(p.dateien)) { const g = await lager('dateien', 'readonly', s => s.get(id)).catch(() => null); if (g?.griff && await griff.isSameEntry(g.griff)) return melde('Unter diesem Namen liegt eine Datei, die im Film vorkommt. Wähle einen anderen Namen.', true); }
      try { ziel = await griff.createWritable(); } catch { return melde('In diesen Ordner darf ich nicht schreiben. Wähle einen anderen, zum Beispiel „Videos“.', true); }
    }
  }
  exportiert = true; abbruch = new AbortController(); for (const q of pool.values()) q.el.pause();
  auf(`<h2 id="extitel">Film wird gespeichert</h2><canvas id="exbild" width="${W}" height="${H}"></canvas><progress max="1" value="0" aria-label="Fortschritt"></progress><p id="exinfo" class="leise" style="margin:8px 0 0">Vorbereitung …</p><div class="knoepfe"><button data-a="exporthalt">Abbrechen</button></div>`);
  let sperre; try { sperre = await navigator.wakeLock?.request('screen'); } catch { /* geht auch ohne */ }
  const beginn = performance.now(), titel = document.title, x = $('#exbild').getContext('2d');
  try {
    const r = await Export.los(structuredClone(p), medien, o, ziel, (a, c) => {
      const s = (performance.now() - beginn) / 1000, rest = s / a - s; x.drawImage(c, 0, 0, W, H); fenster.querySelector('progress').value = a; document.title = `${Math.floor(a * 100)} % – Filmsnieder`;
      $('#exinfo').textContent = a >= 1 ? 'Datei wird fertiggestellt …' : `${Math.floor(a * 100)} %` + (s > 3 ? `, noch ${rest > 90 ? `ungefähr ${Math.round(rest / 60)} Minuten` : `${Math.max(1, Math.round(rest))} Sekunden`}` : '');
    }, abbruch.signal);
    if (r.daten) lade(r.daten, name); const g = griff ? (await griff.getFile()).size : r.daten.size;
    auf(`<h2>Film ist fertig</h2><p>„${esc(griff?.name || name)}“, ${mb(g)}${griff ? '' : ', liegt im Ordner Downloads'}.</p>${r.codec === 'avc' ? '' : '<p class="leise">Dieser PC kann kein H.264 schreiben. Der Film ist deshalb im Format VP9 oder AV1 und läuft nicht auf jedem älteren Fernseher.</p>'}<div class="knoepfe"><button class="haupt" data-a="zu">Weiter</button></div>`);
  } catch (e) {
    try { await ziel?.abort(); } catch { /* schon geschlossen */ } try { if (griff && !(await griff.getFile()).size) await griff.remove?.(); } catch { /* leere Datei bleibt liegen */ }
    zu(); if (e.name === 'AbortError') melde('Speichern abgebrochen.'); else { console.error(e); melde(e.name === 'QuotaExceededError' ? 'Auf dem Laufwerk ist nicht genug Platz.' : `Der Film konnte nicht gespeichert werden. ${e.message || ''} Versuche es mit einer kleineren Auflösung.`, true); }
  } finally { exportiert = false; abbruch = null; document.title = titel; sperre?.release().catch(() => {}); dreckig = true; }
}
fenster.addEventListener('cancel', e => { if (exportiert) e.preventDefault(); });
addEventListener('beforeunload', e => { if (exportiert) e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!exportiert && spielt) halt(); sichereJetzt(); } });

gespeichert = JSON.stringify(p); zeigeSpiel(); groesse(); neu(); zeigeWerte(); zeigeDateien(); leerbild(); requestAnimationFrame(takt);
window.launchQueue?.setConsumer(async x => { if (x.files?.length) nimm(await Promise.all(x.files.map(async griff => ({ griff, file: await griff.getFile() })))); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
