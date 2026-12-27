/* Flott: Oberfläche und Speicher. Formeln in rechnen.js, Listen in daten.js. */
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (x, st = 0) => (Number(x) || 0).toLocaleString('de-DE', { maximumFractionDigits: st });
const lies = v => { const x = parseFloat(String(v ?? '').trim().replace(',', '.')); return Number.isFinite(x) ? x : NaN; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ic = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { plus: 'M12 5v14M5 12h14', zu: 'M6 6l12 12M18 6 6 18', links: 'm14.5 5-7 7 7 7', rechts: 'm9.5 5 7 7-7 7', haken: 'm5 12.5 4.5 4.5L19 7.5', scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 8v8M12 8v8M16 8v8', stern: 'm12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.500L4 9.700 9.600 9z', info: 'M12 11v6M12 7.500v.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', minus: 'M5 12h14', hoch: 'm6 14 6-6 6 6', papier: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13' };

/* ---------- Datum ---------- */
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const vonYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const plusTage = (s, n) => { const d = vonYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
const heute = () => ymd(new Date());
const tagName = s => s === heute() ? 'Heute' : s === plusTage(heute(), -1) ? 'Gestern' : s === plusTage(heute(), 1) ? 'Morgen' : vonYmd(s).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
const datumKurz = s => vonYmd(s).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
const montag = s => plusTage(s, -((vonYmd(s).getDay() + 6) % 7));

/* ---------- Speicher (IndexedDB, ein Datensatz) ---------- */
const LEER = () => ({ v: 1, profil: null, tage: {}, gewicht: {}, eigene: [], fav: [], zuletzt: [], vorlagen: [], plan: [], naechstes: 0, laufend: null, fasten: { art: 16, start: null, log: [] },
  start: null, kurs: null, kursFav: [], pausen: {}, schritt: {}, eigeneUe: [], ohne: [], entl: { bis: null, aus: null }, masse: {}, health: { gesendet: {}, wartet: null } });
let Z = LEER(), dbP;
const db = () => dbP ||= new Promise((ok, no) => { const r = indexedDB.open('flott', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const laden = async () => { const d = await db(); return new Promise((ok, no) => { const r = d.transaction('s').objectStore('s').get('z'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
let schreibt = 0;
async function sichern() {
  schreibt++;
  try { const d = await db(); await new Promise((ok, no) => { const t = d.transaction('s', 'readwrite'); t.objectStore('s').put(Z, 'z'); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); }
  catch (e) { console.error(e); toast('Speichern hat nicht geklappt. Ist der Speicher voll oder der private Modus an?'); }
  finally { schreibt--; }
}
const TAG = d => Z.tage[d] ||= { e: [], a: [], w: 0 };
const lese = d => Z.tage[d] || { e: [], a: [], w: 0 };

/* ---------- Abgeleitete Werte ---------- */
const MAHL = { f: ['Frühstück', .25], m: ['Mittagessen', .35], a: ['Abendessen', .3], s: ['Snacks', .1] };
const wert = e => ({ k: e.k * e.g / 100, p: e.p * e.g / 100, c: e.c * e.g / 100, f: e.f * e.g / 100 });
const summe = es => es.reduce((s, e) => { const w = wert(e); for (const x in s) s[x] += w[x]; return s; }, { k: 0, p: 0, c: 0, f: 0 });
const gewichtAm = d => { const ds = Object.keys(Z.gewicht).sort(); let g = Z.gewicht[ds[0]]; for (const x of ds) if (x <= d) g = Z.gewicht[x]; return g; };
const planAm = d => tagesplan(Z.profil, gewichtAm(d), vonYmd(d).getFullYear());
const sportAm = d => lese(d).a.reduce((s, a) => s + a.k, 0);
const zielAm = d => planAm(d).kcal + (Z.profil.sportZaehlt ? sportAm(d) : 0);
const PLANHILFE = { gruppeVon, HALB, pauseFuer };
const alleUe = () => [...Z.eigeneUe, ...UEBUNGEN];
const uebung = id => alleUe().find(u => u.id === id);
const letzteSaetze = id => { for (const d of Object.keys(Z.tage).sort().reverse()) for (const a of [...lese(d).a].reverse()) { const x = (a.u || []).find(u => u.id === id); if (x && x.s.length) return { d, s: x.s }; } };

/* ---------- Oberfläche: Grundlagen ---------- */
let tab = 'tagebuch', tag = heute(), stand = heute(), zeitraum = 90;
const dlg = $('#blatt'), toastEl = $('#toast');
let toastT, rueck, beimSchliessen, zurueckFn;
toastEl.hidden = true;
function toast(text, undo) {
  (dlg.open ? dlg : document.body).append(toastEl);
  toastEl.innerHTML = `<span>${esc(text)}</span>${undo ? '<button data-a="undo">Rückgängig</button>' : ''}`;
  rueck = undo; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => toastEl.hidden = true, undo ? 6000 : 3200);
}
function blatt(titel, html, { voll, zurueck, ende } = {}) {
  aufraeumen(); document.body.append(toastEl); toastEl.hidden = true;
  zurueckFn = zurueck; beimSchliessen = ende;
  dlg.className = voll ? 'voll' : '';
  dlg.innerHTML = `<header>${zurueck ? `<button data-a="zurueck" aria-label="Zurück">${ic(I.links)}</button>` : ''}<h2 id="blattTitel" tabindex="-1" autofocus>${esc(titel)}</h2><button data-a="zu" aria-label="Schließen">${ic(I.zu)}</button></header><div class="leib">${html}</div>`;
  if (!dlg.open) dlg.showModal(); else $('#blattTitel').focus();
}
function aufraeumen() { const f = beimSchliessen; beimSchliessen = null; f?.(); }
dlg.addEventListener('close', () => { aufraeumen(); document.body.append(toastEl); });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
const wahl = (name, opts, wertJetzt, eng) => `<div class="wahl${eng ? ' eng' : ''}">${opts.map(([v, t, k]) => `<label><input type="radio" name="${name}" value="${v}"${String(v) === String(wertJetzt) ? ' checked' : ''} required><span>${t}${k ? `<small>${k}</small>` : ''}</span></label>`).join('')}</div>`;
const gruppe = (t, inhalt, k) => `<fieldset><legend>${t}${k ? `<small>${k}</small>` : ''}</legend>${inhalt}</fieldset>`;
const zahlfeld = (id, t, v, k, extra = '') => `<label class="feld"><span>${t}</span><input id="${id}" name="${id}" inputmode="decimal" autocomplete="off" value="${v == null || Number.isNaN(v) ? '' : esc(String(v).replace('.', ','))}" ${extra}>${k ? `<small>${k}</small>` : ''}</label>`;
const daten = form => Object.fromEntries(new FormData(form));
const fehler = (form, t) => { let p = form.querySelector('.fehler'); if (!p) { p = document.createElement('p'); p.className = 'fehler'; p.setAttribute('role', 'alert'); form.querySelector('.knopfende').before(p); } p.textContent = t; p.scrollIntoView({ block: 'nearest' }); return false; };

function zeichnen() {
  if (stand !== heute()) { if (tag === stand) tag = heute(); stand = heute(); }
  if (!Z.profil) return startSeite();
  if ((tab === 'live' && !Z.laufend) || (tab === 'kurs' && !Z.kurs)) tab = 'training';
  const live = tab === 'live' || tab === 'kurs';
  $('#leiste').hidden = !!live; document.body.classList.toggle('mitleiste', !live);
  for (const b of document.querySelectorAll('#leiste [data-tab]')) b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  $('#app').innerHTML = { tagebuch: seiteTagebuch, training: seiteTraining, fortschritt: seiteVerlauf, profil: seiteProfil, live: seiteLive, kurs: seiteKurs }[tab]();
  if (tab === 'fortschritt') diagramme();
  ticken();
}
const fertig = async () => { zeichnen(); await sichern(); };

/* ---------- Tagebuch ---------- */
function oval(ist, soll, unterschied) {
  const cx = 180, cy = 108, L = 70;
  const pfad = r => `M${cx + L} ${cy + r}A${r} ${r} 0 0 0 ${cx + L} ${cy - r}L${cx - L} ${cy - r}A${r} ${r} 0 0 0 ${cx - L} ${cy + r}Z`;
  const spuren = [[95, 20, ist.k, soll.kcal], [77, 11, ist.c, soll.c], [63.5, 11, ist.p, soll.p], [50, 11, ist.f, soll.f]];
  return `<svg viewBox="0 0 360 216" role="img" aria-label="${nf(ist.k)} von ${nf(soll.kcal)} Kilokalorien gegessen">
  <path class="platz" d="${pfad(43)}"/><rect class="streif" x="110" y="65" width="28" height="86"/><rect class="streif" x="166" y="65" width="28" height="86"/><rect class="streif" x="222" y="65" width="28" height="86"/>
  ${spuren.map(([r, w, a, b], i) => { const t = Math.max(0, Math.min(1, b > 0 ? a / b : 0)); return `<path class="spur" d="${pfad(r)}" stroke-width="${w}"/><path class="lauf" d="${pfad(r)}" stroke-width="${w}" pathLength="100" stroke-dasharray="${t * 100} 200"${t ? '' : ' stroke-opacity="0"'}/><text class="nr" x="${cx + L - 6}" y="${cy + r + 4}" text-anchor="middle"${t > .97 ? ' style="fill:#7d2516"' : ''}>${i + 1}</text>`; }).join('')}
  ${[106, 84, 70.3, 56.7, 43].map(r => `<path class="rand" d="${pfad(r)}"/>`).join('')}<path d="M${cx + L} ${cy + 43}V${cy + 106}" stroke="#fff" stroke-width="3"/>
  <text class="gross" x="180" y="122" text-anchor="middle">${nf(Math.abs(unterschied))}</text><text class="unter" x="180" y="142" text-anchor="middle">${unterschied < 0 ? 'kcal über dem Ziel' : 'kcal übrig'}</text></svg>`;
}
function seiteTagebuch() {
  const t = lese(tag), p = planAm(tag), s = summe(t.e), sport = sportAm(tag), ziel = zielAm(tag), rest = Math.round(ziel - s.k), gestern = lese(plusTage(tag, -1));
  const F = Z.fasten, wz = Z.profil.wasser || 2000;
  return `<section class="bahnfeld"><div class="innen">
  <div class="datum"><button data-a="tag" data-n="-1" aria-label="Tag zurück">${ic(I.links)}</button><button class="tag" data-a="heute" aria-label="${tagName(tag)}, zu heute springen">${tagName(tag)}</button><button data-a="tag" data-n="1" aria-label="Tag vor"${tag > heute() ? ' disabled' : ''}>${ic(I.rechts)}</button></div>
  <div class="oval">${oval(s, { ...p, kcal: ziel }, rest)}</div>
  <div class="rechnung"><span>Ziel <b>${nf(p.kcal)}</b></span><span>Gegessen <b>${nf(s.k)}</b></span><span>Sport <b>${nf(sport)}</b></span></div>
  <div class="makros">${[['Kohlenhydrate', s.c, p.c], ['Eiweiß', s.p, p.p], ['Fett', s.f, p.f]].map(([n, a, b], i) => `<div><span><i>${i + 2}</i>${n}</span><b>${nf(a)} / ${nf(b)} g</b></div>`).join('')}</div>
  </div></section>
  <div class="innen">
  ${Z.laufend ? `<button class="taste breit" style="margin-top:18px" data-a="weiterTraining">Laufendes Training fortsetzen</button>` : ''}
  <section class="teil" aria-label="Mahlzeiten">${Object.entries(MAHL).map(([m, [name, anteil]]) => {
    const es = t.e.filter(e => e.m === m), k = summe(es).k;
    return `<div class="mahl"><header><div><h3>${name}</h3><p class="leise klein zahl">${es.length ? nf(k) + ' von ' : 'etwa '}${nf(Math.round(p.kcal * anteil / 10) * 10)} kcal</p></div>
    ${!es.length && gestern.e.some(e => e.m === m) ? `<button class="text" data-a="wieGestern" data-m="${m}">Wie gestern</button>` : ''}${es.length > 1 ? `<button class="text" data-a="vorlageNeu" data-m="${m}">Merken</button>` : ''}
    <button class="rund" data-a="essen" data-m="${m}" aria-label="${name}: Lebensmittel hinzufügen">${ic(I.plus)}</button></header>
    ${es.length ? `<ul class="liste">${es.map(e => `<li><button class="zeile" data-a="eintrag" data-id="${esc(e.id)}"><span>${esc(e.n)}<small>${e.schnell ? 'Schnelleintrag' : nf(e.g, 1) + (e.ml ? ' ml' : ' g')}</small></span><span class="wert">${nf(wert(e).k)} kcal</span></button></li>`).join('')}</ul>` : ''}</div>`;
  }).join('')}</section>
  <section class="teil"><header><h2>Bewegung</h2><button class="text" data-a="sport">Eintragen</button></header>
  ${t.a.length ? `<ul class="liste">${t.a.map(aktZeile).join('')}</ul>` : '<p class="leise">Noch nichts eingetragen. Joggen, Wandern oder Training zählt hier dazu.</p>'}</section>
  <section class="teil paar">
    <div class="kasten"><h3>Wasser</h3><p><span class="gz">${nf(t.w / 1000, 2)} l</span> <span class="leise">von ${nf(wz / 1000, 2)} l</span></p><div class="balken"><i style="width:${Math.min(100, t.w / wz * 100)}%"></i></div>
      <div class="reihe"><button class="taste hell" data-a="wasser" data-n="-250" aria-label="250 ml abziehen"${t.w ? '' : ' disabled'}>${ic(I.minus)}</button><button class="taste hell" data-a="wasser" data-n="250">250 ml</button><button class="taste hell" data-a="wasser" data-n="500">500 ml</button></div></div>
    ${p.alter >= 18 ? `<div class="kasten"><h3>Intervallfasten</h3>${F.start ? `<p><span class="gz" id="fastZeit"></span> <span class="leise" id="fastRest"></span></p><div class="balken gruen"><i id="fastBalken"></i></div><button class="taste hell breit" data-a="fastenEnde">Fasten beenden</button>`
      : `<p class="leise klein" style="margin-block:4px 12px">${F.log.length ? 'Zuletzt ' + dauer(F.log.at(-1)[1] - F.log.at(-1)[0]) + ' gefastet.' : 'Wähle, wie viele Stunden du fasten möchtest.'}</p><div class="reihe">${[14, 16, 18].map(h => `<button class="taste hell" data-a="fastenStart" data-n="${h}">${h}:${24 - h}</button>`).join('')}</div>`}</div>` : ''}
  </section>
  <section class="teil"><button class="zeile" data-a="gewicht"><span><b>Gewicht</b><small>${Z.gewicht[tag] ? 'An diesem Tag eingetragen' : 'Letzter Stand'}</small></span><span class="wert">${nf(gewichtAm(tag), 1)} kg</span>${ic(I.rechts)}</button>${t.s ? `<div class="zeile"><span><b>Schritte</b><small>Aus Apple Health, nur zur Information</small></span><span class="wert">${nf(t.s)}</span></div>` : ''}</section>
  </div>`;
}
const dauer = ms => { const m = Math.max(0, Math.floor(ms / 60000)); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} Std.`; };
const aktZeile = a => `<li><button class="zeile" data-a="aktivitaet" data-id="${esc(a.id)}"><span>${esc(a.n)}<small>${[nf(a.min) + ' Min.', a.km && nf(a.km, 2) + ' km', a.hm && nf(a.hm) + ' hm', a.vol && nf(a.vol) + ' kg bewegt'].filter(Boolean).join(', ')}</small></span><span class="wert">${nf(a.k)} kcal</span></button></li>`;

/* ---------- Lebensmittel ---------- */
const norm = s => s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
let S = { m: 'f', q: '', r: 'zuletzt' }, off = null;
const alleLm = () => [...Z.eigene, ...LEBENSMITTEL];
function finde(q) {
  const w = norm(q).split(/\s+/).filter(Boolean);
  return alleLm().map(l => { const n = norm(l.n + ' ' + (l.marke || '')); if (!w.every(x => n.includes(x))) return null; const erst = n.split(/[\s,/]+/); return [erst[0] === w[0] ? 0 : n.startsWith(w[0]) ? 1 : erst.some(x => x.startsWith(w[0])) ? 2 : 3, n.length, l]; }).filter(Boolean).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 40).map(x => x[2]);
}
const stdMenge = l => Z.zuletzt.find(z => z.l.id === l.id)?.g || l.po?.[0]?.[1] || 100;
let treffer = new Map();
function lmZeile(l) {
  treffer.set(l.id, l); const g = stdMenge(l);
  return `<li style="display:flex;align-items:center;gap:8px"><button class="zeile" data-a="lm" data-id="${esc(l.id)}"><span>${esc(l.n)}<small>${l.marke ? esc(l.marke) + ', ' : ''}${nf(g, 1)} ${l.ml ? 'ml' : 'g'}</small></span><span class="wert">${nf(l.k * g / 100)} kcal</span></button><button class="rund hell" data-a="lmSchnell" data-id="${esc(l.id)}" aria-label="${esc(l.n)} direkt eintragen">${ic(I.plus)}</button></li>`;
}
function essenBlatt() {
  blatt(MAHL[S.m][0], `<div class="suche"><input id="suche" type="search" placeholder="Lebensmittel suchen" aria-label="Lebensmittel suchen" autocomplete="off" enterkeyhint="search" value="${esc(S.q)}"><button class="rund" data-a="scan" aria-label="Barcode scannen">${ic(I.scan)}</button></div><div id="ergebnis"></div>`, { voll: true });
  essenListe();
}
function essenListe() {
  const el = $('#ergebnis'); if (!el) return; treffer = new Map();
  const q = S.q.trim();
  if (q) {
    const l = finde(q);
    el.innerHTML = `${l.length ? `<ul class="liste">${l.map(lmZeile).join('')}</ul>` : '<p class="leise">In der eingebauten Liste nicht gefunden.</p>'}
    <div id="off" class="knopfende">${offHtml(q)}</div><div class="reihe" style="margin-top:12px"><button class="taste hell" data-a="lmNeu">Selbst anlegen</button><button class="taste hell" data-a="schnell">Nur Kalorien</button></div>`;
    return;
  }
  const R = { zuletzt: 'Zuletzt', fav: 'Favoriten', eigene: 'Eigene', vorlagen: 'Mahlzeiten', alle: 'Alle' };
  let inhalt;
  if (S.r === 'vorlagen') inhalt = Z.vorlagen.length ? `<ul class="liste">${Z.vorlagen.map(v => `<li style="display:flex;gap:8px;align-items:center"><button class="zeile" data-a="vorlage" data-id="${esc(v.id)}"><span>${esc(v.n)}<small>${v.e.length} Lebensmittel</small></span><span class="wert">${nf(summe(v.e).k)} kcal</span></button><button class="rund hell" data-a="vorlageWeg" data-id="${esc(v.id)}" aria-label="${esc(v.n)} löschen">${ic(I.papier)}</button></li>`).join('')}</ul>` : '<p class="leise">Trage eine Mahlzeit ein und tippe im Tagebuch auf „Merken“. Dann kannst du sie hier komplett übernehmen.</p>';
  else {
    const l = S.r === 'zuletzt' ? Z.zuletzt.map(z => z.l) : S.r === 'fav' ? Z.fav : S.r === 'eigene' ? Z.eigene : [...LEBENSMITTEL].sort((a, b) => a.n.localeCompare(b.n, 'de'));
    inhalt = l.length ? `<ul class="liste">${l.map(lmZeile).join('')}</ul>` : `<p class="leise">${{ zuletzt: 'Suche oben nach einem Lebensmittel. Was du einträgst, steht danach hier.', fav: 'Tippe bei einem Lebensmittel auf den Stern, um es hier abzulegen.', eigene: 'Hier landen selbst angelegte und gescannte Produkte.' }[S.r]}</p>`;
  }
  el.innerHTML = `<div class="reiter">${Object.entries(R).map(([k, t]) => `<button data-a="reiter" data-r="${k}" aria-pressed="${S.r === k}">${t}</button>`).join('')}</div><div style="margin-top:10px">${inhalt}</div><div class="reihe knopfende"><button class="taste hell" data-a="lmNeu">Lebensmittel anlegen</button><button class="taste hell" data-a="schnell">Nur Kalorien</button></div>`;
}
/* Open Food Facts: nur auf Tastendruck, damit nichts ungefragt übertragen wird */
const OFF_FELDER = 'code,product_name,product_name_de,brands,nutriments,serving_quantity,product_quantity,product_quantity_unit';
function ausOff(p) {
  const n = p.nutriments || {}, z = k => { const x = Number(n[k]); return Number.isFinite(x) && x >= 0 ? x : 0; };
  const k = z('energy-kcal_100g') || z('energy_100g') / 4.184, name = p.product_name_de || p.product_name;
  if (!name || (n['energy-kcal_100g'] == null && n['energy_100g'] == null)) return null;
  const po = [], sv = Number(p.serving_quantity), gz = Number(p.product_quantity);
  if (sv > 0 && sv < 2000) po.push(['Portion', sv]); if (gz > 0 && gz < 5000 && gz !== sv) po.push(['Packung', gz]);
  return { id: 'o:' + p.code, code: String(p.code), n: String(name).slice(0, 90), marke: String(Array.isArray(p.brands) ? p.brands[0] || '' : p.brands || '').split(',')[0].replace(/^[a-z]{2}:(.*)/, (_, m) => m.replace(/(^|[\s-])\p{L}/gu, x => x.toUpperCase())).slice(0, 40), k: Math.round(k), p: +z('proteins_100g').toFixed(1), c: +z('carbohydrates_100g').toFixed(1), f: +z('fat_100g').toFixed(1), ml: p.product_quantity_unit === 'ml', po };
}
async function holen(url) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
  try { const r = await fetch(url, { signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.status === 404) return null; if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); }
}
function offHtml(q) {
  if (off?.q !== q) return `<button class="taste breit" data-a="offSuche">Markenprodukte online suchen</button><p class="leise klein" style="margin-top:6px">Sendet den Suchbegriff an Open Food Facts.</p>`;
  if (off.laedt) return '<p class="leise">Suche läuft …</p>';
  if (off.fehler) return `<p>Open Food Facts antwortet gerade nicht. Prüfe deine Internetverbindung oder versuche es gleich noch einmal.</p><button class="taste breit" style="margin-top:10px" data-a="offSuche">Noch einmal suchen</button>`;
  return `<h3>Markenprodukte</h3>${off.l.length ? `<ul class="liste">${off.l.map(lmZeile).join('')}</ul><p class="leise klein">Quelle: Open Food Facts (ODbL). Vergleiche die Werte im Zweifel mit der Packung.</p>` : '<p class="leise">Auch online nichts gefunden.</p>'}`;
}
async function offSuche() {
  const q = S.q.trim(), auf = off = { q, laedt: true }; $('#off').innerHTML = offHtml(q);
  try {
    const p = (await holen(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&langs=de&page_size=24&fields=${OFF_FELDER}`))?.hits; if (!Array.isArray(p)) throw new Error('Antwort ohne Treffer');
    const da = new Set(); auf.l = p.map(ausOff).filter(x => x && !da.has(x.id) && da.add(x.id));
  } catch (e) { console.warn(e); auf.fehler = true; }
  auf.laedt = false; if (off === auf && S.q.trim() === q && $('#off')) $('#off').innerHTML = offHtml(q);
}
/* Detailansicht: neu eintragen oder bestehenden Eintrag ändern */
function lmBlatt(l, eintrag) {
  const g = eintrag ? eintrag.g : stdMenge(l), einheit = l.ml ? 'ml' : 'g', m = eintrag ? eintrag.m : S.m, istFav = Z.fav.some(f => f.id === l.id), eigen = Z.eigene.some(x => x.id === l.id);
  aktLm = { l, eintrag };
  blatt(l.n, `<form data-f="lm"><p class="leise">${l.marke ? esc(l.marke) + ', ' : ''}${nf(l.k)} kcal je 100 ${einheit}</p>
  ${zahlfeld('menge', `Menge in ${einheit}`, Math.round(g * 10) / 10, '', 'required')}
  <div class="chips">${[...(l.po || []), ['100 ' + einheit, 100]].map(([n, x]) => `<button type="button" data-a="menge" data-n="${x}">${esc(n)}${/^\d/.test(n) ? '' : ` (${nf(x, 1)} ${einheit})`}</button>`).join('')}</div>
  <div class="naehr" id="naehr"></div>
  ${gruppe('Mahlzeit', wahl('m', Object.entries(MAHL).map(([k, v]) => [k, v[0]]), m, true))}
  <div class="reihe knopfende"><button class="taste">${eintrag ? 'Speichern' : 'Eintragen'}</button>${eintrag ? '<button type="button" class="taste hell" data-a="eintragWeg">Löschen</button>' : ''}</div>
  <div class="reihe" style="margin-top:8px"><button type="button" class="text" data-a="fav" aria-pressed="${istFav}">${istFav ? 'Aus Favoriten entfernen' : 'Zu Favoriten'}</button>${eigen && !eintrag ? '<button type="button" class="text" data-a="lmBearbeiten">Bearbeiten</button><button type="button" class="text" data-a="lmLoeschen">Produkt löschen</button>' : ''}</div></form>`, { zurueck: eintrag ? null : essenBlatt });
  naehrZeigen();
}
let aktLm;
function naehrZeigen() { const g = lies($('#menge').value) || 0, w = wert({ ...aktLm.l, g }); $('#naehr').innerHTML = [['kcal', w.k, 0], ['Kohlenh. g', w.c, 1], ['Eiweiß g', w.p, 1], ['Fett g', w.f, 1]].map(([n, x, s]) => `<div><b>${nf(x, x >= 100 ? 0 : s)}</b><span>${n}</span></div>`).join(''); }
function eintragen(l, g, m = S.m) {
  TAG(tag).e.push({ id: uid(), i: l.id, m, n: l.n, marke: l.marke, g, k: l.k, p: l.p, c: l.c, f: l.f, ml: l.ml, po: l.po });
  Z.zuletzt = [{ l, g }, ...Z.zuletzt.filter(z => z.l.id !== l.id)].slice(0, 50);
}
function lmFormular(l = {}, code) {
  blatt(l.id ? 'Lebensmittel bearbeiten' : 'Lebensmittel anlegen', `<form data-f="lmNeu" data-id="${esc(l.id || '')}" data-code="${esc(code || l.code || '')}">
  ${code ? `<p>Barcode ${esc(code)} ist noch nicht bekannt. Übernimm die Werte von der Packung, dann erkennt Flott das Produkt beim nächsten Mal.</p>` : ''}
  <label class="feld"><span>Name</span><input name="n" id="lmName" required maxlength="80" value="${esc(l.n || S.q)}"></label>
  ${gruppe('Angaben je', wahl('ml', [['', '100 g'], ['1', '100 ml']], l.ml ? '1' : '', true))}
  <div class="zwei">${zahlfeld('k', 'Kalorien (kcal)', l.k, '', 'required')}${zahlfeld('c', 'Kohlenhydrate (g)', l.c)}${zahlfeld('p', 'Eiweiß (g)', l.p)}${zahlfeld('f', 'Fett (g)', l.f)}</div>
  ${zahlfeld('po', 'Eine Portion (g oder ml)', l.po?.[0]?.[1], 'Freiwillig, zum Beispiel ein Stück oder ein Becher.')}
  <button class="taste breit knopfende">Speichern</button></form>`, { zurueck: essenBlatt });
}
/* Barcode */
let zxing;
const ladeZxing = () => zxing ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/zxing-reader.js'; s.onload = () => { ZXingWASM.prepareZXingModule({ overrides: { locateFile: d => d.endsWith('.wasm') ? 'vendor/' + d : d } }); ok(ZXingWASM); }; s.onerror = () => { zxing = null; no(new Error('zxing')); }; document.head.append(s); });
const eanOk = c => /^(\d{8}|\d{12,14})$/.test(c) && [...c].reverse().reduce((s, z, i) => s + z * (i % 2 ? 3 : 1), 0) % 10 === 0;
function scanBlatt() {
  let strom, aus = false;
  blatt('Barcode scannen', `<video id="kamera" playsinline muted aria-label="Kamerabild"></video><p id="scanText" class="leise" role="status" style="margin-top:10px">Kamera startet …</p>
  <form data-f="code">${zahlfeld('code', 'Oder Nummer eintippen', '', 'Beim Nachschlagen geht die Nummer an Open Food Facts.', 'maxlength="14"')}<button class="taste breit knopfende">Nachschlagen</button></form>`, { voll: true, zurueck: essenBlatt, ende: () => { aus = true; strom?.getTracks().forEach(t => t.stop()); } });
  $('#code').inputMode = 'numeric';
  (async () => {
    const v = $('#kamera'), melde = t => { if (!aus) $('#scanText').textContent = t; };
    try {
      strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
      if (aus) return strom.getTracks().forEach(t => t.stop());
      v.srcObject = strom; await v.play(); const zx = await ladeZxing(); melde('Halte den Strichcode ruhig ins Bild.');
      const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
      while (!aus) {
        if (v.videoWidth) {
          c.width = v.videoWidth; c.height = v.videoHeight; x.drawImage(v, 0, 0);
          const r = await zx.readBarcodes(x.getImageData(0, 0, c.width, c.height), { formats: ['EAN-13', 'EAN-8', 'UPC-A', 'UPC-E'], maxNumberOfSymbols: 1 });
          if (!aus && r[0]?.isValid !== false && r[0]?.text) { navigator.vibrate?.(60); return nachschlagen(r[0].text); }
        }
        await new Promise(r => setTimeout(r, 180));
      }
    } catch (e) { console.warn(e); melde(e.name === 'NotAllowedError' ? 'Flott darf die Kamera nicht nutzen. Erlaube sie in den Browser-Einstellungen oder tippe die Nummer ein.' : 'Die Kamera lässt sich hier nicht öffnen. Tippe die Nummer unter dem Strichcode ein.'); }
  })();
}
async function nachschlagen(code) {
  code = code.replace(/\D/g, '');
  const da = Z.eigene.find(l => l.code && l.code.replace(/^0+/, '') === code.replace(/^0+/, '')); if (da) return lmBlatt(da);
  let weg = false; blatt('Produkt suchen', '<p class="leise">Barcode ' + esc(code) + ' wird bei Open Food Facts nachgeschlagen …</p>', { zurueck: scanBlatt, ende: () => weg = true });
  try {
    const j = await holen(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FELDER}`); if (weg) return;
    const l = j?.product && ausOff({ ...j.product, code }); if (!l) return lmFormular({}, code);
    Z.eigene.unshift(l); sichern(); lmBlatt(l);
  } catch (e) { console.warn(e); if (!weg) blatt('Keine Verbindung', `<p>Open Food Facts ist nicht erreichbar. Versuche es später noch einmal oder lege das Produkt selbst an.</p><div class="reihe knopfende"><button class="taste" data-a="codeNochmal" data-c="${code}">Noch einmal</button><button class="taste hell" data-a="codeNeu" data-c="${code}">Selbst anlegen</button></div>`, { zurueck: essenBlatt }); }
}

/* ---------- Bewegung ---------- */
function sportBlatt() {
  const oft = {}; for (const d in Z.tage) for (const a of Z.tage[d].a) if (AKTIVITAETEN.some(x => x.id === a.t)) oft[a.t] = (oft[a.t] || 0) + 1;
  const top = Object.keys(oft).sort((a, b) => oft[b] - oft[a]).slice(0, 4), gr = [...new Set(AKTIVITAETEN.map(a => a.g))];
  const chip = a => `<button data-a="akt" data-t="${a.id}">${a.n}</button>`;
  blatt('Bewegung eintragen', `${top.length ? `<h3>Oft gemacht</h3><div class="chips">${top.map(t => chip(AKTIVITAETEN.find(a => a.id === t))).join('')}</div>` : ''}${gr.map((g, i) => `<h3 style="margin-top:${i || top.length ? 24 : 0}px">${g}</h3><div class="chips">${AKTIVITAETEN.filter(a => a.g === g).map(chip).join('')}</div>`).join('')}`);
}
let aktSport;
function aktBlatt(akt, a) {
  aktSport = { akt, a, hand: a?.hand }; const strecke = akt.art || ['ebike', 'mtb', 'inliner', 'ski', 'paddeln', 'schwimmen'].includes(akt.id), berg = ['berg', 'rad', 'lauf', 'geh'].includes(akt.art) || akt.id === 'mtb';
  blatt(a?.u ? a.n : akt.n, `<form data-f="akt">
  ${akt.id === 'anderes' ? `<label class="feld"><span>Name</span><input name="n" maxlength="40" value="${esc(a?.n || '')}" placeholder="Zum Beispiel Holz hacken"></label>` : ''}
  <div class="drei">${zahlfeld('min', 'Minuten', a?.min, '', 'required')}${strecke ? zahlfeld('km', 'Kilometer', a?.km) : ''}${berg ? zahlfeld('hm', 'Höhenmeter', a?.hm) : ''}</div>
  ${gruppe('Wie anstrengend war es?', wahl('stufe', [[0, 'Locker'], [1, 'Mittel'], [2, 'Hart']], a?.stufe ?? 1, true))}
  ${zahlfeld('kc', 'Verbrauch in kcal', a?.k ?? '', 'Geschätzt aus deinem Gewicht. Du kannst den Wert deiner Uhr eintragen.')}
  <p id="tempo" class="leise zahl" style="margin-top:10px"></p>
  ${a?.u ? `<h3 style="margin-top:22px">Übungen</h3><ul class="liste">${a.u.map(u => `<li class="zeile"><span>${esc(uebung(u.id)?.n || u.id)}<small>${saetzeText(u)}</small></span></li>`).join('')}</ul>` : ''}
  <div class="reihe knopfende"><button class="taste">${a ? 'Speichern' : 'Eintragen'}</button>${a ? '<button type="button" class="taste hell" data-a="aktWeg">Löschen</button>' : ''}</div></form>`, { zurueck: a ? null : sportBlatt });
  aktRechnen();
}
const saetzeText = u => u.s.map(([kg, w]) => (kg ? nf(kg, 2) + ' kg × ' : '') + nf(w) + (uebung(u.id)?.e === 's' ? ' s' : '')).join(', ');
function aktRechnen() {
  const f = $('[data-f=akt]'), d = daten(f), min = lies(d.min), km = lies(d.km), hm = lies(d.hm), { akt, hand } = aktSport;
  if (!hand) f.kc.value = min > 0 ? sportKcal(akt, +d.stufe, min, gewichtAm(tag), km, hm) : '';
  $('#tempo').textContent = km > 0 && min > 0 ? (['lauf', 'geh', 'berg'].includes(akt.art) ? (() => { const s = Math.round(min * 60 / km); return `Tempo ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} Min. je km, `; })() : '') + `Schnitt ${nf(km / min * 60, 1)} km/h` : '';
}

/* ---------- Training ---------- */
const trainingAn = d => lese(d).a.length > 0;
function serie() { let n = 0, m = montag(heute()); const ziel = Math.min(Z.profil.tage, 7), zaehl = m => Array.from({ length: 7 }, (_, i) => plusTage(m, i)).filter(trainingAn).length; if (zaehl(m) >= ziel) n++; for (m = plusTage(m, -7); zaehl(m) >= ziel; m = plusTage(m, -7)) n++; return n; }
function seiteTraining() {
  const m = montag(heute()), tage = Array.from({ length: 7 }, (_, i) => plusTage(m, i)), n = tage.filter(trainingAn).length, P = Z.plan, i = P.length ? Z.naechstes % P.length : -1, sw = serie(), ph = phaseJetzt();
  const letzte = Object.keys(Z.tage).sort().reverse().flatMap(d => lese(d).a.map(a => ({ d, a }))).slice(0, 8);
  return `<section class="bahnfeld"><div class="innen"><h1>Training</h1><p>${n} von ${Z.profil.tage} aktiven Tagen diese Woche${sw > 1 ? `, Ziel ${sw} Wochen in Folge erreicht` : ''}</p>
  <div class="woche">${tage.map((d, j) => `<div>${'Mo Di Mi Do Fr Sa So'.split(' ')[j]}<i class="${trainingAn(d) ? 'an' : ''}"${trainingAn(d) ? ' aria-label="aktiv"' : ''}>${vonYmd(d).getDate()}</i></div>`).join('')}</div>
  ${i >= 0 ? `<div class="naechste"><h2 style="margin-top:22px">${Z.laufend ? 'Läuft gerade: ' + esc(Z.laufend.n) : 'Als Nächstes: ' + esc(P[i].n)}</h2>${Z.laufend ? '' : `<p>${esc(P[i].ort)}, etwa ${dauerPlan(P[i])} Minuten. ${PHASE(ph)}</p><ul>${P[i].u.map(u => { const p = coachPlan(u, 'gut', ph); return `<li><span>${esc(uebung(u.id)?.n || '')}</span><b>${kurzPlan(p)}</b></li>`; }).join('')}</ul>`}
  <button class="taste weiss breit" style="margin-top:${Z.laufend ? 14 : 0}px" data-a="${Z.laufend ? 'weiterTraining' : 'starten'}" data-i="${i}">${Z.laufend ? 'Training fortsetzen' : 'Training starten'}</button>${Z.laufend || !kraftTage().length ? '' : `<div class="reihe" style="margin-top:8px">${ph.modus === 'entl' ? '<button class="text weiss" data-a="entlAus">Leichte Woche überspringen</button>' : ph.modus ? '' : '<button class="text weiss" data-a="entlAn">Leichte Woche einlegen</button>'}<button class="text weiss" data-a="coachInfo">So rechnet der Coach</button></div>`}</div>` : ''}</div></section>
  <div class="innen"><section class="teil"><div class="reihe"><button class="taste" data-a="aktDirekt" data-t="joggen">Joggen</button><button class="taste" data-a="aktDirekt" data-t="wandern">Wandern</button><button class="taste hell" data-a="sport">Andere Sportart</button></div>
  <p class="klein leise" style="margin-top:12px">Eine Route suchen oder aufzeichnen? Das kann <a href="../">Paddsööker</a>.</p></section>
  ${kurseTeil()}
  <section class="teil"><header><h2>Dein Plan</h2><button class="text" data-a="einheitNeu">Einheit hinzufügen</button></header>
  ${P.length ? `<ul class="liste">${P.map((e, j) => `<li><button class="zeile" data-a="einheit" data-i="${j}"><span><b>${esc(e.n)}</b><small>${esc(e.ort)}, ${e.u.length} Übungen, etwa ${dauerPlan(e)} Min.</small></span>${ic(I.rechts)}</button></li>`).join('')}</ul>` : '<p class="leise">Dein Plan ist leer. Füge eine Einheit hinzu oder lass Flott im Profil einen neuen Plan erstellen.</p>'}</section>
  <section class="teil"><header><h2>Letzte Einheiten</h2>${letzte.length > 7 ? '<button class="text" data-a="alleTrainings">Alle</button>' : ''}</header>${letzte.length ? `<ul class="liste">${letzte.map(({ d, a }) => aktZeile({ ...a, n: `${a.n}, ${tagName(d)}` }).replace('data-id', `data-d="${d}" data-id`)).join('')}</ul>` : '<p class="leise">Hier siehst du später deine Trainings, Läufe und Wanderungen.</p>'}</section></div>`;
}
const PAUSEN = { pauseFuer: (x, r, n) => pauseVon(x.id, r, n) };
const dauerPlan = e => Math.max(5, Math.round(minuten(e, uebung, PAUSEN) / 5) * 5);
/* Heute weniger Zeit: nur diese Einheit kürzen, der Plan bleibt. Betonte Muskeln fallen zuletzt weg. */
const heuteKurz = (e, min) => min ? kuerzen(e.u.map(u => ({ ...u, f: (Z.profil.fokus || []).includes(gruppeVon(uebung(u.id)?.m || '')) })), min, uebung, PAUSEN).map(({ f, ...u }) => u) : e.u;
let entwurf;
function einheitBlatt(i) { entwurf = { i, e: structuredClone(Z.plan[i]) }; einheitZeigen(); }
function einheitZeigen() {
  const { e, i } = entwurf;
  blatt(e.n || 'Neue Einheit', `<form data-f="einheit"><button type="button" class="taste breit" data-a="starten" data-i="${i}"${e.u.length && i < Z.plan.length ? '' : ' hidden'}>Training starten</button>
  <label class="feld"><span>Name</span><input name="n" required maxlength="40" value="${esc(e.n)}"></label>${gruppe('Wo?', wahl('ort', [['Studio', 'Studio'], ['Zu Hause', 'Zu Hause']], e.ort, true))}
  <h3 style="margin-top:22px">Übungen</h3>${e.u.map((u, j) => { const x = uebung(u.id); return `<div class="uebung"><header><div><b>${esc(x.n)}</b><p class="leise klein">${x.m}</p></div><button type="button" class="rund hell" data-a="uHoch" data-j="${j}" aria-label="${esc(x.n)} nach oben"${j ? '' : ' disabled style="visibility:hidden"'}>${ic(I.hoch)}</button><button type="button" class="rund hell" data-a="uWeg" data-j="${j}" aria-label="${esc(x.n)} entfernen">${ic(I.papier)}</button></header><div class="zwei">${zahlfeld('s' + j, 'Sätze', u.s)}${zahlfeld('r' + j, x.e === 's' ? 'Sekunden' : 'Wiederholungen', u.r)}</div></div>`; }).join('') || '<p class="leise">Noch keine Übungen.</p>'}
  <button type="button" class="taste hell breit" data-a="uNeu">Übung hinzufügen</button><div class="reihe knopfende"><button class="taste">Speichern</button>${i < Z.plan.length ? '<button type="button" class="taste hell" data-a="einheitWeg">Einheit löschen</button>' : ''}</div></form>`, { voll: true });
}
function entwurfLesen() { const f = $('[data-f=einheit]'); if (!f) return; const d = daten(f); entwurf.e.n = d.n.trim(); entwurf.e.ort = d.ort; entwurf.e.u.forEach((u, j) => { u.s = Math.min(10, Math.max(1, Math.round(lies(d['s' + j])) || 3)); u.r = Math.min(600, Math.max(1, Math.round(lies(d['r' + j])) || 10)); }); }
let nachEigen;
function uebungWaehlen(ort, aktion, zurueck) {
  const l = alleUe().filter(u => ort === 'Studio' ? u.ort.includes('S') : /[HK]/.test(u.ort)), ms = [...new Set(l.map(u => u.m))];
  blatt('Übung wählen', ms.map(m => `<h3 style="margin-top:16px">${m}</h3><ul class="liste">${l.filter(u => u.m === m).map(u => `<li><button class="zeile" data-a="${aktion}" data-id="${u.id}">${u.eigen ? '' : bildchen(u.id)}<span style="flex:1">${esc(u.n)}<small>${esc(u.tipp)}</small></span></button></li>`).join('')}</ul>`).join('') + `<button class="taste hell breit knopfende" data-a="eigeneNeu">Eigene Übung anlegen</button>`, { voll: true, zurueck });
  nachEigen = () => uebungWaehlen(ort, aktion, zurueck);
}
/* ---------- Coach: Verlauf aus dem Tagebuch, Berechnung in coach.js ---------- */
const kraftTage = () => Object.keys(Z.tage).sort().flatMap(d => Z.tage[d].a.filter(a => a.u?.length).map(a => ({ d, a })));
const verlaufVon = id => kraftTage().flatMap(({ d, a }) => a.u.filter(u => u.id === id && u.s.length).map(u => ({ d, s: u.s, modus: a.modus || '', form: a.form || 'gut', satzNeu: u.satzNeu })));
const alterJetzt = () => new Date().getFullYear() - Z.profil.jahrgang;
const phaseJetzt = () => phase(kraftTage().map(({ d, a }) => ({ d, modus: a.modus || '' })), heute(), { erfahrung: Z.profil.erfahrung, jung: alterJetzt() < 18, entlBis: Z.entl.bis, entlAus: Z.entl.aus });
const schrittVon = x => Z.schritt[x.id] || (/_kh$|^goblet$|^seitheben$|curls/.test(x.id) ? 1 : 2.5);
const lastVon = x => x.hilfe ? (k, d) => gewichtAm(d) - k : k => k;
const coachPlan = (u, form = 'gut', ph = phaseJetzt()) => { const x = uebung(u.id); return uebungPlanen(x, u, verlaufVon(u.id), { heute: heute(), ph, form, schritt: schrittVon(x), erfahrung: Z.profil.erfahrung, last: lastVon(x) }); };
const pauseVon = (id, r, s) => Z.pausen[id]?.s || (Z.profil.pauseArt === 'fest' ? Z.profil.pause || 90 : pauseFuer(uebung(id), r, s));
const kurzPlan = p => { const s = p.s[0], z = s.kg === '' || s.kg == null ? '' : ` × ${nf(s.kg, 2)} kg`; return `${p.s.length} × ${s.w}${z}`; };
const PHASE = p => p.modus === 'entl' ? 'Leichte Woche: weniger Sätze, damit Muskeln und Gelenke sich erholen.' : p.modus === 'wieder' ? 'Wiedereinstieg nach einer Pause: bewusst leichter.' : `Aufbauwoche ${p.woche} von ${p.lang}, Ziel: ${p.rir} Wiederholungen in Reserve.`;

let heuteMin = 0;
const zeitWahl = i => { const voll = dauerPlan(Z.plan[i]), w = [20, 30, 45, 60].filter(m => m < voll); return w.length ? `<h3 style="margin:0 0 8px">Wie viel Zeit hast du heute?</h3><div class="reihe">${[[0, `Volle ${voll} Min.`], ...w.map(m => [m, m + ' Min.'])].map(([m, t]) => `<button class="taste${heuteMin === m ? '' : ' hell'}" data-a="heuteZeit" data-i="${i}" data-n="${m}" aria-pressed="${heuteMin === m}">${t}</button>`).join('')}</div><p class="leise klein" style="margin:8px 0 22px">${heuteMin ? `Heute ${heuteKurz(Z.plan[i], heuteMin).length} von ${Z.plan[i].u.length} Übungen, dein Plan bleibt gleich.` : 'Du kannst das Training nur für heute kürzen.'}</p>` : ''; };
function formBlatt(i, neu) {
  if (Z.laufend) { tab = 'live'; if (dlg.open) dlg.close(); return zeichnen(); }
  if (neu !== false) heuteMin = 0;
  blatt('Training heute', `${zeitWahl(i)}<h3 style="margin:0 0 4px">Wie erholt bist du?</h3><p class="leise">Der Coach passt Gewichte und Sätze daran an.</p><div class="wahl" style="margin-top:14px">${[['gut', 'Gut erholt', 'Volles Programm'], ['mittel', 'Geht so', 'Etwas leichter'], ['schlecht', 'Müde oder schlecht geschlafen', 'Leichter und ein Satz weniger']].map(([f, t, k]) => `<button class="taste hell links" data-a="los" data-i="${i}" data-form="${f}"><span>${t}<small>${k}</small></span></button>`).join('')}</div>`);
}
function starten(i, form) {
  const e = Z.plan[i], ph = phaseJetzt();
  Z.laufend = { n: e.n, ort: e.ort, i, start: Date.now(), pause: null, form, modus: ph.modus, u: heuteKurz(e, heuteMin).map(u => satzPlan(u, form, ph)) }; heuteMin = 0;
  tab = 'live'; if (dlg.open) dlg.close(); fertig(); scrollTo(0, 0); wach();
}
function satzPlan(u, form, ph) { const p = coachPlan(u, form, ph); return { id: u.id, r: u.r, rir: p.rir, neu: !!p.neu, grund: p.grund || '', s: p.s }; }
const einheitWort = x => x.e === 's' ? 'Sekunden' : 'Wdh.';
function satzZeilen(u, j) {
  const x = uebung(u.id), E = einheitWort(x), sek = x.e === 's';
  return `<div class="satz kopf${x.kg ? '' : ' ohne'}" aria-hidden="true"><span></span>${x.kg ? `<span class="mitte">${x.hilfe ? 'Hilfe kg' : 'kg'}</span>` : ''}<span class="mitte">${E}</span><span class="mitte">Reserve</span><span></span></div>
  ${u.s.map((s, k) => `<div class="satz${s.ok ? ' fertig' : ''}${x.kg ? '' : ' ohne'}"><b>${k + 1}</b>${x.kg ? `<input inputmode="decimal" data-j="${j}" data-k="${k}" data-was="kg" id="kg-${j}-${k}" value="${esc(String(s.kg ?? '').replace('.', ','))}" placeholder="0" aria-label="Satz ${k + 1}, Kilogramm">` : ''}<input inputmode="numeric" data-j="${j}" data-k="${k}" data-was="w" id="w-${j}-${k}" value="${esc(s.w)}" aria-label="Satz ${k + 1}, ${E}">${sek ? '<span></span>' : `<select data-j="${j}" data-k="${k}" data-was="rr" id="rr-${j}-${k}" aria-label="Satz ${k + 1}: Wie viele Wiederholungen wären noch gegangen?"><option value="">?</option>${[0, 1, 2, 3, 4, 5].map(n => `<option value="${n}"${s.rr === n ? ' selected' : ''}>${n === 5 ? '5+' : n}</option>`).join('')}</select>`}<button class="ok" data-a="satz" data-j="${j}" data-k="${k}" aria-pressed="${s.ok}" aria-label="Satz ${k + 1} fertig">${ic(I.haken)}</button></div>`).join('')}`;
}
const liveZahl = () => { const s = Z.laufend.u.flatMap(u => u.s); return `${s.filter(x => x.ok).length} von ${s.length} Sätzen geschafft`; };
function seiteLive() {
  const L = Z.laufend;
  return `<section class="bahnfeld"><div class="innen"><div class="datum"><button data-a="liveZu" aria-label="Zur Übersicht, das Training läuft weiter">${ic(I.links)}</button><span class="tag" id="uhr"></span><button data-a="liveAbbruch" style="padding-inline:8px;font-weight:600">Abbrechen</button></div>
  <h1>${esc(L.n)}</h1><p id="liveStand">${liveZahl()}</p></div></section>
  <div class="innen">${L.modus ? `<p class="hinweis">${PHASE({ modus: L.modus })}</p>` : ''}${L.u.map((u, j) => { const x = uebung(u.id), warm = x.kg && !x.hilfe && !u.s.some(s => s.ok) && u.s[0]?.kg > 0 && /knie|huefte|druck|zug/.test(x.muster) ? aufwaermen(+u.s[0].kg, schrittVon(x)) : [];
    return `<section class="uebung${j && L.u[j - 1].ss ? ' verbunden' : ''}" id="ue-${j}"><header><button data-a="uInfo" data-id="${x.id}" aria-label="${esc(x.n)}: Video und Anleitung">${x.eigen ? `<span class="bildchen">${ic(I.info)}</span>` : bildchen(x.id)}</button><div><h3>${esc(x.n)}</h3><p class="leise klein">${esc(x.m)}${x.e === 's' ? '' : `, Ziel ${u.rir} in Reserve`}</p></div><button class="rund hell" data-a="liveMehr" data-j="${j}" aria-label="${esc(x.n)}: tauschen, verschieben, Pause">${ic('M5 12h.01M12 12h.01M19 12h.01')}</button></header>
  <p class="klein grund" id="grund-${j}">${esc(j && u.neu && L.u[0].neu && /^Kennenlernen: W/.test(u.grund) ? `Kennenlernen: Wähle ein Gewicht, mit dem noch etwa ${u.rir} gehen würden.` : u.grund)}</p>${warm.length ? `<p class="klein leise">Aufwärmen: ${warm.map(([k, w]) => `${w} × ${nf(k, 1)} kg`).join(', ')}</p>` : ''}<div id="saetze-${j}">${satzZeilen(u, j)}</div>
  ${x.eigen && !x.tipp ? "" : `<details class="mehr"><summary>Anleitung und Tipps</summary>${anleitungHtml(x.id, esc(x.tipp))}</details>`}<div class="reihe"><button class="text" data-a="satzMehr" data-j="${j}">Satz dazu</button>${u.s.length > 1 ? `<button class="text" data-a="satzWeniger" data-j="${j}">Letzten Satz entfernen</button>` : ''}</div>${u.ss && L.u[j + 1] ? `<p class="klein ssband">Im Wechsel mit ${esc(uebung(L.u[j + 1].id).n)}</p>` : ''}</section>`; }).join('')}
  <p class="leise klein" style="margin-top:10px">Reserve: Wie viele saubere Wiederholungen wären noch gegangen? Daraus berechnet der Coach den nächsten Satz.</p>
  <div class="reihe" style="margin-top:12px"><button class="taste hell" data-a="liveUNeu">Übung hinzufügen</button><button class="taste" data-a="liveFertig">Training beenden</button></div></div>`;
}
/* Offene Sätze an den erledigten Satz anpassen und anzeigen */
function anpassen(j, k) {
  const u = Z.laufend.u[j], x = uebung(u.id), s = u.s[k], ziel = s.rir; if (!s.ok) return;
  if (s.rr != null) s.rir = s.rr; const anders = nachSatz(x, u, k, { heute: heute(), schritt: schrittVon(x), last: lastVon(x) }); s.rir = ziel;
  const n = u.s.slice(k + 1).find(t => !t.ok); if (anders && n && s.rr != null) u.grund = `Angepasst: Nächster Satz ${n.w}${x.kg ? ` × ${nf(n.kg, 2)} kg` : ''}, weil ${s.rr >= 5 ? 'noch 5 oder mehr' : `noch ${s.rr}`} gegangen ${s.rr === 1 ? 'wäre' : 'wären'}.`;
  const g = $('#grund-' + j), z = $('#saetze-' + j), f = document.activeElement?.id; if (g) g.textContent = u.grund; if (z) { z.innerHTML = satzZeilen(u, j); if (f) document.getElementById(f)?.focus({ preventScroll: true }); }
}
function pauseStarten(j) {
  const L = Z.laufend, u = L.u[j], vor = j && L.u[j - 1].ss, partner = u.ss ? L.u[j + 1] : null, offenP = partner?.s.some(s => !s.ok);
  const s = offenP && partner.s.filter(x => x.ok).length < u.s.filter(x => x.ok).length ? 20 : pauseVon(u.id, u.r, u.s.length);
  const next = offenP ? partner : u.s.some(x => !x.ok) ? (vor && L.u[j - 1].s.some(x => !x.ok) ? L.u[j - 1] : u) : L.u.find(y => y.s.some(x => !x.ok));
  L.pause = Date.now() + s * 1000; L.pauseU = u.id; L.pauseN = next ? uebung(next.id).n : ''; pausenSpur(s, 'Pause, danach ' + L.pauseN, () => A.pauseAus()); gegongt = false;
}
let gegongt = false, sperre; const wach = async () => { try { sperre = await navigator.wakeLock?.request('screen'); } catch { /* nicht erlaubt */ } };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function ticken() {
  const L = Z.laufend, P = $('#pause'), u = $('#uhr'); if (u && L) u.textContent = mmss((Date.now() - L.start) / 1000);
  if (L?.pause) {
    const r = Math.ceil((L.pause - Date.now()) / 1000);
    if (r <= 0) { const spaet = r < -3; L.pause = null; P.hidden = true; if (!spaet) { navigator.vibrate?.([200, 100, 200]); if (!Klang.hatGong()) Klang.gong(); toast(`Pause vorbei. Weiter mit ${L.pauseN}.`); } sichern(); }
    else { if (P.hidden) { P.innerHTML = '<button data-a="pauseMinus" aria-label="10 Sekunden kürzer">−10</button><b></b><button data-a="pausePlus" aria-label="10 Sekunden länger">+10</button><button class="weiter" data-a="pauseAus">Weiter</button>'; P.hidden = false; } P.querySelector('b').textContent = mmss(r); P.classList.toggle('gleich', r <= 10); }
  } else P.hidden = true;
  kursTicken();
  const F = Z.fasten, z = $('#fastZeit'); if (z && F.start) { const v = Date.now() - F.start, r = F.art * 36e5 - v; z.textContent = dauer(v); $('#fastRest').textContent = r > 0 ? `noch ${dauer(r)}` : 'geschafft'; $('#fastBalken').style.width = Math.min(100, v / F.art / 36e3) + '%'; }
}
setInterval(ticken, 1000);
/* ±10 s gilt ab jetzt für diese Übung */
function pauseAendern(d) {
  const L = Z.laufend, u = L.u.find(x => x.id === L.pauseU); if (!L.pause || !u) return; const alt = pauseVon(u.id, u.r, u.s.length), neu = Math.max(20, Math.min(420, alt + d)); Z.pausen[u.id] = { s: neu, hand: true };
  L.pause = Math.max(Date.now() + 1000, L.pause + d * 1000); pausenSpur(Math.max(1, (L.pause - Date.now()) / 1000), 'Pause, danach ' + L.pauseN, () => A.pauseAus()); ticken(); sichern(); toast(`Pause bei ${uebung(u.id).n}: ab jetzt ${neu} Sekunden`);
}
function liveMehr(j) {
  const L = Z.laufend, u = L.u[j], x = uebung(u.id), k = (a, t, kl, extra = '') => `<li><button class="zeile" data-a="${a}" data-j="${j}" ${extra}><span><b>${t}</b>${kl ? `<small>${kl}</small>` : ''}</span></button></li>`;
  blatt(x.n, `<ul class="liste">${k('tauschen', 'Übung tauschen', 'Gegen eine ähnliche, nur heute oder dauerhaft')}${j ? k('liveHoch', 'Weiter nach oben') : ''}${j < L.u.length - 1 ? k('superSatz', u.ss ? 'Wechsel auflösen' : 'Im Wechsel mit der nächsten Übung', u.ss ? '' : `Supersatz mit ${esc(uebung(L.u[j + 1].id).n)}, spart Zeit`) : ''}${k('liveUWeg', 'Heute weglassen')}${x.eigen ? '' : k('nieMehr', 'Nie mehr vorschlagen', 'Lässt sich im Profil zurücknehmen')}</ul>
  <form data-f="pauseU" data-id="${x.id}">${zahlfeld('s', 'Pause nach jedem Satz in Sekunden', pauseVon(x.id, u.r, u.s.length), Z.pausen[x.id] ? 'Für diese Übung gemerkt.' : 'Vom Coach passend zur Übung gewählt.')}<div class="reihe knopfende"><button class="taste">Merken</button>${Z.pausen[x.id] ? `<button type="button" class="taste hell" data-a="pauseAuto" data-id="${x.id}">Automatisch</button>` : ''}</div></form>`);
}
const aehnlich = (x, ort) => alleUe().filter(y => y.id !== x.id && !Z.ohne.includes(y.id) && (HALB(y.muster) === HALB(x.muster) || y.m === x.m) && (ort === 'Studio' ? y.ort.includes('S') : /[HK]/.test(y.ort)));
let liveErg;
function liveFertig() {
  const L = Z.laufend, us = L.u.map(u => ({ id: u.id, s: u.s.filter(s => s.ok).map(s => [lies(s.kg) || 0, lies(s.w) || 0, s.rr ?? null]) })).filter(u => u.s.length);
  if (!us.length) return toast('Hake zuerst mindestens einen Satz ab.');
  const min = Math.min(180, Math.max(1, Math.round((Date.now() - L.start) / 60000))), vol = us.reduce((s, u) => s + (uebung(u.id).hilfe ? 0 : u.s.reduce((t, [k, w]) => t + k * w, 0)), 0);
  const rek = us.map(u => { const x = uebung(u.id); if (!x.kg || x.hilfe) return null; const alt = bestes(u.id), neu = Math.max(...u.s.map(s => s[0])); return alt && neu > alt.kg ? `${x.n}: ${nf(neu, 1)} kg` : null; }).filter(Boolean);
  liveErg = { us, vol: Math.round(vol) };
  blatt('Training geschafft', `<form data-f="live"><div class="kenn"><div><b>${us.reduce((s, u) => s + u.s.length, 0)}</b>Sätze</div>${vol ? `<div><b>${nf(vol)} kg</b>bewegt</div>` : ''}</div>${rek.length ? `<div class="hinweis"><b>Neue Bestwerte</b><br>${rek.map(esc).join('<br>')}</div>` : ''}
  ${zahlfeld('min', 'Dauer in Minuten', min, '', 'required')}${gruppe('Wie anstrengend war es?', wahl('stufe', [[0, 'Locker'], [1, 'Mittel'], [2, 'Hart']], 1, true))}<button class="taste breit knopfende">Speichern</button></form>`);
}
/* Nach dem Speichern: Pausen lernen, Umfang prüfen. Gibt lesbare Änderungen zurück */
function lernen(a, L) {
  const text = [];
  for (const u of a.u) {
    const x = uebung(u.id), l = L.u.find(y => y.id === u.id), alt = pauseVon(u.id, l.r, l.s.length);
    if (Z.profil.pauseArt !== 'fest' && !Z.pausen[u.id]?.hand && x.e !== 's') { const neu = pauseLernen(alt, u.s); if (neu !== alt) { Z.pausen[u.id] = { s: neu }; text.push(`${x.n}: Pause ${neu > alt ? 'länger' : 'kürzer'}, jetzt ${neu} Sekunden.`); } }
    const p = Z.plan[L.i]?.u.find(y => y.id === u.id); if (!p || a.modus) continue;
    const d = umfang(x, verlaufVon(u.id), p.s, heute(), lastVon(x), Z.profil.erfahrung); if (d) { p.s += d; u.satzNeu = true; text.push(d > 0 ? `${x.n}: ein Satz mehr, weil die Kraft zuletzt stehen blieb.` : `${x.n}: ein Satz weniger, damit du dich besser erholst.`); }
  }
  return text;
}
const bestes = id => { let b = null; for (const { d, a } of kraftTage()) for (const u of a.u) if (u.id === id) for (const [kg, w] of u.s) if (!b || kg > b.kg || (kg === b.kg && w > b.w)) b = { kg, w, d }; return b; };
function uInfoBlatt(x, zurueck) {
  const be = bestes(x.id), l = letzteSaetze(x.id), v = verlaufVon(x.id), K = x.kg && v.length > 1 ? kraft(v, heute(), lastVon(x), Z.profil.erfahrung) : null;
  blatt(x.n, `${x.eigen ? '' : clipHtml(x.id)}<p class="leise" style="margin-top:12px">${esc(x.m)}</p>${anleitungHtml(x.id, esc(x.tipp))}${l ? `<ul class="liste" style="margin-top:14px"><li class="zeile"><span>Letztes Mal<small>${tagName(l.d)}</small></span><span style="font-weight:600">${saetzeText({ id: x.id, s: l.s })}</span></li>${x.kg && be?.kg && !x.hilfe ? `<li class="zeile"><span>Bestwert<small>${tagName(be.d)}</small></span><span class="wert">${nf(be.kg, 1)} kg × ${nf(be.w)}</span></li>` : ''}</ul>` : ''}
  ${K?.obs.length > 1 ? '<h3 style="margin-top:18px">Deine Kraft</h3><p class="leise klein">Geschätztes Gewicht für eine einzige Wiederholung, in kg.</p><div class="diagramm" id="dKraft"></div>' : ''}
  ${x.kg ? `<label class="feld"><span>Kleinster Gewichtsschritt</span><select data-schritt="${x.id}">${[.5, 1, 1.25, 2, 2.5, 5, 10].map(s => `<option value="${s}"${s === schrittVon(x) ? ' selected' : ''}>${nf(s, 2)} kg</option>`).join('')}</select><small>So steigert der Coach nur um Gewichte, die es bei dir gibt.</small></label>` : ''}
  <p class="hinweis">Bei stechendem Schmerz sofort aufhören. Lass dir neue Übungen im Studio einmal zeigen.</p>${x.eigen ? `<button class="text" data-a="eigeneWeg" data-id="${x.id}">Eigene Übung löschen</button>` : ''}`, { zurueck });
  if ($('#dKraft')) linie($('#dKraft'), K.obs.map(o => ({ d: o.d, y: Math.round(o.y * 10) / 10 })), null, 'Kraft');
}

/* ---------- Verlauf ---------- */
function seiteVerlauf() {
  const ds = Object.keys(Z.gewicht).sort(), jetzt = gewichtAm(heute()), P = Z.profil, p = planAm(heute()), diff = jetzt - P.startGewicht;
  const nw = ['Untergewicht', 'Normalbereich', 'Übergewicht', 'Adipositas'][p.bmi < 18.5 ? 0 : p.bmi < 25 ? 1 : p.bmi < 30 ? 2 : 3];
  const best = alleUe().filter(u => u.kg && !u.hilfe).map(u => ({ u, b: bestes(u.id) })).filter(x => x.b?.kg);
  return `<section class="bahnfeld"><div class="innen"><h1>Verlauf</h1><div class="kenn"><div><b>${nf(jetzt, 1)} kg</b>jetzt</div><div><b>${diff > 0 ? '+' : diff < 0 ? '−' : ''}${nf(Math.abs(diff), 1)} kg</b>seit Start</div>${P.ziel !== 'halt' ? `<div><b>${nf(P.zielGewicht, 1)} kg</b>Ziel</div>` : ''}<div><b>${nf(p.bmi, 1)}</b>BMI${p.alter >= 18 ? ', ' + nw : ''}</div></div>
  ${p.wochen ? `<p style="margin-top:14px">Nach Plan erreichst du dein Ziel um den ${vonYmd(plusTage(heute(), Math.round(p.wochen * 7))).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>` : ''}</div></section>
  <div class="innen"><section class="teil"><header><h2>Gewicht</h2><div class="zeitraum">${[[30, '1 Mon.'], [90, '3 Mon.'], [365, '1 Jahr']].map(([n, t]) => `<button data-a="zeitraum" data-n="${n}" aria-pressed="${zeitraum === n}">${t}</button>`).join('')}</div></header>
  <div class="diagramm" id="dGewicht"></div><button class="taste breit" style="margin-top:14px" data-a="gewicht">Gewicht eintragen</button>
  <details><summary>Alle Werte</summary><table><tbody>${ds.reverse().map(d => `<tr><td>${vonYmd(d).toLocaleDateString('de-DE')}</td><td><button class="text" data-a="gewicht" data-d="${d}">${nf(Z.gewicht[d], 1)} kg</button></td></tr>`).join('')}</tbody></table></details></section>
  ${masseTeil()}<section class="teil"><header><h2>Kalorien, letzte 14 Tage</h2></header><p class="leise" id="tKcal"></p><div class="diagramm" id="dKcal"></div></section>
  <section class="teil"><header><h2>Bewegung in Minuten je Woche</h2></header><p class="leise">Die WHO empfiehlt Erwachsenen mindestens 150 Minuten mäßige Bewegung in der Woche.</p><div class="diagramm" id="dSport"></div></section>
  <section class="teil"><header><h2>Bestwerte im Krafttraining</h2></header>${best.length ? `<ul class="liste">${best.map(({ u, b }) => `<li><button class="zeile" data-a="uInfo" data-id="${u.id}"><span>${u.n}<small>${tagName(b.d)}</small></span><span class="wert">${nf(b.kg, 1)} kg × ${nf(b.w)}</span></button></li>`).join('')}</ul>` : '<p class="leise">Nach deinem ersten Training mit Gewichten stehen hier deine Bestwerte.</p>'}</section></div>`;
}
function diagramme() {
  const h = heute(), ab = plusTage(h, -zeitraum), P = Z.profil;
  const g = Object.keys(Z.gewicht).sort().filter(d => d >= ab && d <= h).map(d => ({ d, y: Z.gewicht[d] }));
  linie($('#dGewicht'), g, P.ziel !== 'halt' ? P.zielGewicht : null);
  const t14 = Array.from({ length: 14 }, (_, i) => plusTage(h, i - 13)), werte = t14.map(d => ({ n: datumKurz(d), y: summe(lese(d).e).k, t: `${tagName(d)}: ${nf(summe(lese(d).e).k)} kcal` })), da = werte.filter(w => w.y);
  $('#tKcal').textContent = da.length ? `Im Schnitt ${nf(da.reduce((s, w) => s + w.y, 0) / da.length)} kcal an ${da.length} eingetragenen ${da.length === 1 ? 'Tag' : 'Tagen'}.` : 'Noch keine Mahlzeiten eingetragen.';
  saeulen($('#dKcal'), werte, planAm(h).kcal, 'Ziel');
  const w8 = Array.from({ length: 8 }, (_, i) => plusTage(montag(h), (i - 7) * 7));
  saeulen($('#dSport'), w8.map(m => { const s = Array.from({ length: 7 }, (_, i) => lese(plusTage(m, i)).a.reduce((x, a) => x + a.min, 0)).reduce((a, b) => a + b); return { n: datumKurz(m), y: s, t: `Woche ab ${datumKurz(m)}: ${nf(s)} Min.` }; }), 150, '150 Min.');
}
const schoen = max => { const e = 10 ** Math.floor(Math.log10(max)); return [1, 2, 2.5, 5, 10].map(x => x * e).find(x => x >= max); };
function saeulen(el, w, ziel, zt) {
  const B = el.clientWidth, H = 190, u = 26, o = 24, max = Math.max(ziel * 1.15, ...w.map(x => x.y)), y = v => H - u - v / max * (H - u - o), s = B / w.length, b = Math.min(24, s - 2);
  const jede = w.length * 42 > B ? 2 : 1;
  el.innerHTML = `<svg height="${H}" viewBox="0 0 ${B} ${H}" role="img" aria-label="${esc(w.filter(x => x.y).map(x => x.t).join('; ') || 'Noch keine Werte')}"><path class="gitter" d="M0 ${H - u + .5}H${B}"/>${w.map((x, i) => { const X = i * s + (s - b) / 2, yy = y(x.y), h = H - u - yy, r = Math.min(4, h); return (h > .5 ? `<path class="saeule" d="M${X} ${H - u}V${yy + r}q0 ${-r} ${r} ${-r}H${X + b - r}q${r} 0 ${r} ${r}V${H - u}Z"/>` : '') + ((w.length - 1 - i) % jede ? '' : `<text x="${i * s + s / 2}" y="${H - 6}" text-anchor="middle">${x.n}</text>`); }).join('')}<path class="ziellinie" d="M0 ${y(ziel)}H${B}"/><text class="stark" x="0" y="${y(ziel) - 7}" paint-order="stroke" stroke="var(--bg)" stroke-width="4">${zt === 'Ziel' ? 'Ziel ' + nf(ziel) : zt}</text></svg><div class="tipp" hidden></div>`;
  zeiger(el, x => { const i = Math.max(0, Math.min(w.length - 1, Math.floor(x / s))); return [w[i].t, i * s + s / 2]; });
}
function linie(el, g, ziel, was = 'Gewicht') {
  if (!g.length) { el.innerHTML = '<p class="leise">In diesem Zeitraum gibt es keine Werte.</p>'; return; }
  const B = el.clientWidth, H = 230, l = 38, r = 16, u = 26, o = 14, ys = [...g.map(x => x.y), ...(ziel ? [ziel] : [])]; let a = Math.min(...ys), z = Math.max(...ys); const sp = Math.max(1, Math.ceil((z - a + 1) / 4)); a = Math.floor((a - .5) / sp) * sp; z = Math.ceil((z + .5) / sp) * sp;
  const t = d => vonYmd(d).getTime(), t1 = t(heute()), t0 = Math.min(t(g[0].d), t1 - 7 * 864e5), X = d => l + (t(d) - t0) / (t1 - t0) * (B - l - r), Y = v => H - u - (v - a) / (z - a) * (H - u - o);
  let gi = ''; for (let v = a; v <= z + .01; v += sp) gi += `<path class="gitter" d="M${l} ${Y(v)}H${B - r}"/><text x="${l - 8}" y="${Y(v) + 5}" text-anchor="end">${v}</text>`;
  const last = g.at(-1);
  el.innerHTML = `<svg height="${H}" viewBox="0 0 ${B} ${H}" role="img" aria-label="${was} von ${nf(g[0].y, 1)} auf ${nf(last.y, 1)} kg">${gi}<text x="${l}" y="${H - 5}">${datumKurz(ymd(new Date(t0)))}</text><text x="${B - r}" y="${H - 5}" text-anchor="end">heute</text>${ziel ? `<path class="ziellinie" d="M${l} ${Y(ziel)}H${B - r}"/><text class="stark" x="${l + 4}" y="${Y(ziel) - 7}" paint-order="stroke" stroke="var(--bg)" stroke-width="4">Ziel ${nf(ziel, 1)} kg</text>` : ''}<path class="kurve" d="M${g.map(p => `${X(p.d)} ${Y(p.y)}`).join('L')}"/>${(g.length > 40 ? [last] : g).map(p => `<circle class="punkt" cx="${X(p.d)}" cy="${Y(p.y)}" r="5"/>`).join('')}</svg><div class="tipp" hidden></div>`;
  zeiger(el, x => { const p = g.reduce((b, q) => Math.abs(X(q.d) - x) < Math.abs(X(b.d) - x) ? q : b); return [`${tagName(p.d)}: ${nf(p.y, 1)} kg`, X(p.d)]; });
}
function zeiger(el, f) { const s = el.querySelector('svg'), t = el.querySelector('.tipp'), z = e => { const [txt, x] = f(e.clientX - s.getBoundingClientRect().left); t.textContent = txt; t.hidden = false; const h = t.offsetWidth / 2; t.style.left = Math.max(h, Math.min(el.clientWidth - h, x)) + 'px'; }; s.onpointermove = s.onpointerdown = z; s.onpointerleave = () => t.hidden = true; }
let breite = innerWidth; addEventListener('resize', () => { if (innerWidth !== breite) { breite = innerWidth; if (tab === 'fortschritt' && Z.profil) diagramme(); } });

/* ---------- Profil und Start ---------- */
const ZIEL = [['ab', 'Abnehmen', 'Mit einem maßvollen Kaloriendefizit'], ['halt', 'Gewicht halten', 'Fit bleiben und gesund essen'], ['zu', 'Zunehmen und Muskeln aufbauen', 'Mit einem kleinen Überschuss']];
const ALLTAG = [[1.25, 'Meist sitzend', 'Büro, Auto, Sofa'], [1.4, 'Gemischt', 'Sitzen, Stehen und Gehen'], [1.55, 'Meist auf den Beinen', 'Verkauf, Pflege, Werkstatt'], [1.75, 'Körperlich schwer', 'Bau, Landwirtschaft']];
const SCHRITTE = {
  ziel: p => gruppe('Was möchtest du erreichen?', wahl('ziel', ZIEL, p.ziel)),
  koerper: p => gruppe('Geschlecht', wahl('geschlecht', [['w', 'Weiblich'], ['m', 'Männlich'], ['d', 'Divers']], p.geschlecht, true), 'Geht in die Berechnung des Grundumsatzes ein.') + `<div class="zwei">${zahlfeld('jahrgang', 'Geburtsjahr', p.jahrgang, '', 'required placeholder="1985"')}${zahlfeld('groesse', 'Größe in cm', p.groesse, '', 'required placeholder="175"')}</div>${zahlfeld('gewicht', 'Aktuelles Gewicht in kg', p.gewicht, '', 'required placeholder="80"')}`,
  tempo: p => { const z = p.ziel === 'zu', kg = p.gewicht; return zahlfeld('zielGewicht', 'Zielgewicht in kg', p.zielGewicht, `Normalbereich für deine Größe: ${nf(Math.ceil(kgBeiBmi(18.5, p.groesse)))} bis ${nf(Math.floor(kgBeiBmi(25, p.groesse)))} kg`, 'required') + gruppe('Wie schnell?', wahl('tempo', z ? [[.1, 'Langsam', '0,1 kg je Woche'], [.25, 'Normal', '0,25 kg je Woche, für die meisten gut'], [.5, 'Schnell', '0,5 kg je Woche']] : [[.25, 'Sanft', '0,25 kg je Woche'], [.5, 'Normal', '0,5 kg je Woche, für die meisten gut'], [.75, 'Zügig', '0,75 kg je Woche'], ...(kg >= 90 ? [[1, 'Schnell', '1 kg je Woche']] : [])], p.tempo ?? (z ? .25 : .5))); },
  alltag: p => gruppe('Wie sieht dein Alltag aus?', wahl('alltag', ALLTAG, p.alltag ?? 1.4), 'Ohne Sport, den trägst du extra ein.') + gruppe('Ernährung', wahl('makro', [['normal', 'Ausgewogen'], ['eiweiss', 'Eiweißreich'], ['lowcarb', 'Wenig Kohlenhydrate']], p.makro ?? 'normal')),
  training: p => gruppe('Wo trainierst du?', wahl('ort', [['studio', 'Fitnessstudio'], ['zuhause', 'Zu Hause'], ['beides', 'Beides im Wechsel']], p.ort)) + gruppe('Was hast du zu Hause?', wahl('geraete', [['ohne', 'Keine Geräte'], ['hantel', 'Kurzhanteln']], p.geraete ?? 'ohne', true)) + gruppe('Krafttraining an wie vielen Tagen?', wahl('tage', [1, 2, 3, 4, 5, 6].map(n => [n, n]), p.tage ?? 3).replace('class="wahl"', 'class="wahl eng" style="grid-template-columns:repeat(6,1fr)"')) + gruppe('Erfahrung', wahl('erfahrung', [['neu', 'Neu dabei'], ['mittel', 'Etwas'], ['fit', 'Viel']], p.erfahrung ?? 'neu', true)) + gruppe('Zeit je Training', wahl('dauer', [[30, '30 Min.'], [45, '45 Min.'], [60, '60 Min.'], [90, 'Mehr']], p.dauer ?? 60, true))
};
/* Prüft die Angaben eines Abschnitts und schreibt sie in p. Gibt sonst einen Fehlertext zurück. */
function uebernehmen(p, d) {
  if (d.ziel) p.ziel = d.ziel; if (d.geschlecht) p.geschlecht = d.geschlecht;
  if ('jahrgang' in d) {
    const j = Math.round(lies(d.jahrgang)), a = new Date().getFullYear() - j, g = lies(d.groesse), w = lies(d.gewicht);
    if (!(a >= 14 && a <= 100)) return 'Gib dein Geburtsjahr vierstellig ein. Flott ist für Menschen ab 14 Jahren.';
    if (!(g >= 120 && g <= 230)) return 'Gib deine Größe in Zentimetern ein, zum Beispiel 175.';
    if (!(w >= 30 && w <= 350)) return 'Gib dein Gewicht in Kilogramm ein, zum Beispiel 80,5.';
    Object.assign(p, { jahrgang: j, groesse: g, gewicht: w });
    if (p.ziel === 'ab' && a < 18) return 'Unter 18 plant Flott kein Abnehmen. Wähle „Gewicht halten“ und sprich mit deiner Kinder- oder Hausarztpraxis.';
    if (p.ziel === 'ab' && bmi(w, g) < 18.5) return 'Dein Gewicht liegt schon unter dem Normalbereich. Abnehmen wäre nicht gesund, bitte wähle ein anderes Ziel.';
  }
  if ('zielGewicht' in d && p.ziel !== 'halt') {
    const z = lies(d.zielGewicht), min = Math.ceil(kgBeiBmi(18.5, p.groesse) * 10) / 10;
    if (!(z > 0)) return 'Gib dein Zielgewicht ein.';
    if (p.ziel === 'ab' && z < min) return `Das wäre Untergewicht. Wähle mindestens ${nf(min, 1)} kg.`;
    if (p.ziel === 'ab' && z >= p.gewicht) return 'Zum Abnehmen muss das Zielgewicht unter deinem jetzigen Gewicht liegen.';
    if (p.ziel === 'zu' && (z <= p.gewicht || z > 350)) return 'Zum Zunehmen muss das Zielgewicht über deinem jetzigen Gewicht liegen.';
    p.zielGewicht = z; p.tempo = +d.tempo;
  }
  if (d.alltag) { p.alltag = +d.alltag; p.makro = d.makro; }
  if (d.ort) Object.assign(p, { ort: d.ort, geraete: d.geraete, tage: +d.tage, erfahrung: d.erfahrung, dauer: +d.dauer || 60 });
  return '';
}
let neu = {}, schritt = 0;
/* Angaben beim Einrichten sofort merken, auch wenn die App zwischendurch geschlossen wird */
function startMerken(f) { const zahl = ['jahrgang', 'groesse', 'gewicht', 'zielGewicht', 'tempo', 'alltag', 'tage', 'dauer']; if (f) for (const [k, v] of Object.entries(daten(f))) { if (k === 'ziel' && neu.ziel && neu.ziel !== v) { delete neu.zielGewicht; delete neu.tempo; } neu[k] = zahl.includes(k) ? (Number.isNaN(lies(v)) ? undefined : lies(v)) : v; } Z.start = { neu, schritt }; sichern(); }
const folge = () => ['ziel', 'koerper', ...(neu.ziel === 'halt' ? [] : ['tempo']), 'alltag', 'training', 'ergebnis'];
function startSeite() {
  $('#leiste').hidden = true; const f = folge(), s = f[schritt];
  let inhalt, titel = { ziel: 'Kalorien, Gewicht und Training an einem Ort', koerper: 'Ein paar Angaben zu dir', tempo: 'Dein Zielgewicht', alltag: 'Alltag und Essen', training: 'Dein Training', ergebnis: 'Dein Tagesziel' }[s], kopf = '';
  if (s === 'ergebnis') {
    const p = tagesplan(neu, neu.gewicht, new Date().getFullYear()), pl = trainingsplan(neu, UEBUNGEN, PLANHILFE);
    kopf = `<p class="ergebnis zahl">${nf(p.kcal)} <small>kcal am Tag</small></p><p>${nf(p.c)} g Kohlenhydrate, ${nf(p.p)} g Eiweiß, ${nf(p.f)} g Fett</p>`;
    inhalt = `${p.wochen ? `<p style="margin-top:18px">Dein Körper braucht etwa ${nf(p.bedarf)} kcal am Tag. Mit diesem Ziel ${neu.ziel === 'ab' ? 'nimmst du ungefähr' : 'nimmst du ungefähr'} ${nf(Math.abs(p.jeWoche), 2)} kg je Woche ${neu.ziel === 'ab' ? 'ab' : 'zu'} und erreichst ${nf(neu.zielGewicht, 1)} kg in rund ${nf(Math.ceil(p.wochen))} Wochen.</p>` : `<p style="margin-top:18px">Damit hältst du dein Gewicht. Sport kommt oben drauf.</p>`}${p.hinweise.map(h => `<p class="hinweis">${h}</p>`).join('')}
    <h2 style="margin-top:26px">Dein Trainingsplan</h2><ul class="liste">${pl.map(e => `<li class="zeile"><span><b>${e.n}</b><small>${e.ort}, ${e.u.length} Übungen</small></span></li>`).join('')}</ul>
    <p class="hinweis">Die Werte sind Schätzungen und ersetzen keine ärztliche Beratung. Bei Schwangerschaft, Stillzeit, Essstörung oder Vorerkrankungen kläre Ernährung und Training bitte zuerst ärztlich.</p>`;
  } else inhalt = SCHRITTE[s](neu);
  $('#app').innerHTML = `<div class="start"><section class="bahnfeld"><div class="innen"><div class="name"><span>Flott</span>${schritt ? '<button data-a="schrittZurueck" style="font:600 17px Barlow,sans-serif;min-height:44px">Zurück</button>' : ''}</div><div class="schritte" aria-label="Schritt ${schritt + 1} von ${f.length}">${f.map((_, i) => `<i class="${i <= schritt ? 'an' : ''}"></i>`).join('')}</div><h1>${titel}</h1>${kopf}</div></section>
  <form class="innen" data-f="start" novalidate>${inhalt}<button class="taste breit knopfende">${s === 'ergebnis' ? 'Los geht’s' : 'Weiter'}</button>${schritt ? '' : '<p class="leise klein mitte" style="margin-top:14px">Kein Konto nötig. Deine Angaben bleiben auf diesem Gerät.</p><div class="reihe" style="justify-content:center"><button type="button" class="text" data-a="importieren">Sicherung laden</button><a class="text" style="line-height:44px" href="impressum.html">Impressum und Datenschutz</a></div>'}</form></div>`;
  scrollTo(0, 0);
}
function seiteProfil() {
  const P = Z.profil, p = planAm(heute()), z = (a, t, w) => `<li><button class="zeile" data-a="profil" data-s="${a}"><span><b>${t}</b><small>${w}</small></span>${ic(I.rechts)}</button></li>`;
  return `<section class="bahnfeld"><div class="innen"><h1>Profil</h1><p class="ergebnis zahl" style="font-size:60px">${nf(p.kcal)} <small>kcal am Tag</small></p><p>Grundumsatz ${nf(p.bmr)} kcal, Bedarf mit Alltag ${nf(p.bedarf)} kcal${P.kcalManuell ? ', Ziel von dir festgelegt' : ''}</p></div></section>
  <div class="innen">${p.hinweise.map(h => `<p class="hinweis">${h}</p>`).join('')}<section class="teil"><ul class="liste">
  ${z('ziel', 'Ziel', ZIEL.find(x => x[0] === P.ziel)[1] + (P.ziel === 'halt' ? '' : `: ${nf(P.zielGewicht, 1)} kg, ${nf(P.tempo, 2)} kg je Woche`))}
  ${z('koerper', 'Körper', `${nf(P.groesse, 1)} cm, ${nf(gewichtAm(heute()), 1)} kg, Jahrgang ${P.jahrgang}`)}
  ${z('alltag', 'Alltag und Ernährung', `${ALLTAG.find(x => x[0] === P.alltag)?.[1] || ''}, ${{ normal: 'ausgewogen', eiweiss: 'eiweißreich', lowcarb: 'wenig Kohlenhydrate' }[P.makro]}`)}
  ${z('training', 'Training', `${{ studio: 'Fitnessstudio', zuhause: 'Zu Hause', beides: 'Studio und zu Hause' }[P.ort]}, ${P.tage}× in der Woche`)}
  ${z('mehr', 'Kalorienziel, Wasser, Pause', `Sport ${P.sportZaehlt ? 'erhöht' : 'erhöht nicht'} dein Tagesziel, ${nf((P.wasser || 2000) / 1000, 2)} l Wasser, Pause ${P.pauseArt === 'fest' ? `${P.pause || 90} s` : 'automatisch'}`)}
  <li><button class="zeile" data-a="health"><span><b>Apple Health</b><small>Gewicht, Energie, Wasser und Schritte austauschen</small></span>${ic(I.rechts)}</button></li></ul>${bedarfHinweis(p)}</section>
  <section class="teil"><header><h2>Deine Daten</h2></header><p>Alles liegt nur auf diesem Gerät. Löschst du die Browserdaten, ist es weg. Speichere deshalb ab und zu eine Sicherung.</p><div class="reihe" style="margin-top:14px"><button class="taste" data-a="exportieren">Sicherung speichern</button><button class="taste hell" data-a="importieren">Sicherung laden</button></div>
  <button class="text" style="margin-top:12px" data-a="allesLoeschen">Alle Daten löschen</button></section>
  <section class="teil"><p class="klein leise">Alle Werte sind Schätzungen und ersetzen keine ärztliche Beratung. Bei Schwangerschaft, Stillzeit, Essstörung oder Vorerkrankungen kläre Ernährung und Training zuerst ärztlich.</p><p style="margin-top:8px"><a href="impressum.html">Impressum, Datenschutz und Quellen</a></p></section></div>`;
}
const haken = (name, t, an = [], k = '') => gruppe(t, `<div class="wahl eng">${GRUPPEN.map(g => `<label><input type="checkbox" name="${name}" value="${g}"${an.includes(g) ? ' checked' : ''}><span>${g}</span></label>`).join('')}</div>`, k);
function profilBlatt(s) {
  const p = { ...Z.profil, gewicht: gewichtAm(heute()) };
  const inhalt = s === 'mehr' ? `<label class="schalter"><input type="checkbox" name="sportZaehlt" ${p.sportZaehlt ? 'checked' : ''}><span>Verbrauch durch Sport zum Tagesziel dazurechnen</span></label>${zahlfeld('kcalManuell', 'Eigenes Kalorienziel', p.kcalManuell || '', `Leer lassen, dann rechnet Flott. Mindestens ${nf(mindestKcal(p.geschlecht))} kcal.`)}<div class="zwei">${zahlfeld('wasser', 'Wasser am Tag in ml', p.wasser || 2000)}${zahlfeld('pause', 'Feste Pause in s', p.pause || 90)}</div>${gruppe('Satzpause', wahl('pauseArt', [['auto', 'Automatisch', 'Passend zur Übung, lernt mit'], ['fest', 'Immer gleich', 'Die Sekunden von oben']], p.pauseArt || 'auto'))}${gruppe('Gong', wahl('ton', [['hinter', 'Auch bei gesperrtem Bildschirm', 'Musik aus anderen Apps kann dabei stoppen'], ['mit', 'Zusammen mit Musik', 'Gong nur, solange Flott offen ist'], ['aus', 'Kein Ton']], p.ton || 'hinter'))}<button type="button" class="text" data-a="gongTest">Gong anhören</button>`
    : s === 'ziel' ? SCHRITTE.ziel(p) + `<div id="tempoTeil"${p.ziel === 'halt' ? ' hidden' : ''}>${SCHRITTE.tempo(p)}</div>` : SCHRITTE[s](p) + (s === 'training' ? gruppe('Schwerpunkt', wahl('schwerpunkt', [['muskel', 'Muskeln und Figur'], ['kraft', 'Maximale Kraft']], p.schwerpunkt ?? 'muskel', true)) + haken('fokus', 'Besonders betonen', p.fokus, 'Höchstens zwei. Dafür gibt es einen Satz mehr.') + haken('auslassen', 'Weglassen', p.auslassen, 'Zum Beispiel bei einer Verletzung.') + (Z.ohne.length ? `<div class="hinweis"><b>Nie mehr vorschlagen</b><div class="chips">${Z.ohne.map(id => `<button type="button" data-a="wiederVor" data-id="${esc(id)}">${esc(uebung(id)?.n || id)} zurückholen</button>`).join('')}</div></div>` : '') + '<p class="hinweis">Wenn du hier etwas änderst, erstellt Flott deinen Plan neu. Eigene Anpassungen am Plan gehen dabei verloren.</p>' : '');
  blatt({ ziel: 'Ziel', koerper: 'Körper', alltag: 'Alltag und Ernährung', training: 'Training', mehr: 'Einstellungen' }[s], `<form data-f="profil" data-s="${s}" novalidate>${inhalt}<button class="taste breit knopfende">Speichern</button></form>`);
}
/* Bedarf aus Gewichtsverlauf und Tagebuch der letzten vier Wochen */
function bedarfJetzt() {
  const ab = plusTage(heute(), -28), ds = Array.from({ length: 28 }, (_, i) => plusTage(ab, i)), voll = ds.filter(d => summe(lese(d).e).k >= 800 && new Set(lese(d).e.map(e => e.m)).size > 1);
  const formel = planAm(heute()).bedarf - (Z.profil.bedarfPlus || 0), n = bedarfLernen(Object.keys(Z.gewicht).sort().filter(d => d >= ab).map(d => ({ d, y: Z.gewicht[d] })), voll.map(d => summe(lese(d).e).k), voll.length ? voll.reduce((s, d) => s + sportAm(d), 0) / voll.length : 0, formel);
  return n && { n, plus: n - Math.round(formel) };
}
function bedarfHinweis(p) {
  const b = bedarfJetzt(); if (Z.profil.bedarfPlus) return `<div class="hinweis">Dein Bedarf ist an deinen echten Verlauf angepasst (${Z.profil.bedarfPlus > 0 ? '+' : '−'}${nf(Math.abs(Z.profil.bedarfPlus))} kcal).<br>${b && Math.abs(b.plus - Z.profil.bedarfPlus) >= 60 ? `<button class="text" data-a="bedarfAn" data-n="${b.plus}">Auf ${nf(b.n)} kcal anpassen</button>` : ''}<button class="text" data-a="bedarfAn" data-n="0">Wieder nach Formel rechnen</button></div>`;
  return b && Math.abs(b.plus) >= 60 ? `<div class="hinweis"><b>Dein Bedarf liegt eher bei ${nf(b.n)} kcal</b><br>Das ergibt sich aus deinem Gewicht und Tagebuch der letzten vier Wochen. Bisher rechnet Flott mit ${nf(p.bedarf)} kcal.<br><button class="text" data-a="bedarfAn" data-n="${b.plus}">Übernehmen</button></div>` : '';
}
const MASSE = { taille: 'Taille', huefte: 'Hüfte', brust: 'Brust', arm: 'Oberarm', bein: 'Oberschenkel' };
function masseTeil() {
  const ds = Object.keys(Z.masse).sort(), l = ds.at(-1);
  return `<section class="teil"><header><h2>Körpermaße</h2><button class="text" data-a="masse">Eintragen</button></header>${l ? `<ul class="liste">${Object.entries(MASSE).map(([k, n]) => { const w = ds.filter(d => Z.masse[d][k]).map(d => Z.masse[d][k]); if (!w.length) return ''; const d = w.at(-1) - w[0]; return `<li class="zeile"><span>${n}${w.length > 1 ? `<small>${d ? `${d > 0 ? '+' : '−'}${nf(Math.abs(d), 1)} cm seit der ersten Messung` : 'unverändert'}</small>` : ''}</span><span class="wert">${nf(w.at(-1), 1)} cm</span></li>`; }).join('')}</ul>` : '<p class="leise">Miss alle zwei bis vier Wochen. Oft ändert sich der Umfang, bevor die Waage es zeigt.</p>'}</section>`;
}
function gewichtBlatt(d = tag > heute() ? heute() : tag) { blatt('Gewicht', `<form data-f="gewicht"><label class="feld"><span>Datum</span><input type="date" name="d" id="gwDatum" max="${heute()}" value="${d}" required></label>${zahlfeld('kg', 'Gewicht in kg', gewichtAm(d), 'Am besten morgens vor dem Frühstück wiegen. Schwankungen von ein bis zwei Kilo sind normal.', 'required')}<div class="reihe knopfende"><button class="taste">Speichern</button>${Z.gewicht[d] && Object.keys(Z.gewicht).length > 1 ? '<button type="button" class="taste hell" data-a="gewichtWeg">Löschen</button>' : ''}</div></form>`); }

/* ---------- Aktionen ---------- */
const wechsle = t => { tab = t; zeichnen(); scrollTo(0, 0); };
const findeE = id => lese(tag).e.find(e => e.id === id);
const A = {
  undo: () => { const f = rueck; rueck = null; toastEl.hidden = true; f?.(); fertig(); },
  zu: () => dlg.close(), zurueck: () => zurueckFn?.(),
  tag: b => { tag = plusTage(tag, +b.dataset.n); zeichnen(); }, heute: () => { tag = heute(); zeichnen(); },
  plus: () => { const h = new Date().getHours(); S.m = h < 11 ? 'f' : h < 15 ? 'm' : h < 18 ? 's' : 'a'; if (tab !== 'tagebuch') tag = heute(); blatt('Eintragen', `<p class="leise">${tagName(tag)}</p><div class="paar" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:12px">${Object.entries(MAHL).map(([k, v]) => `<button class="taste${k === S.m ? '' : ' hell'}" data-a="essen" data-m="${k}">${v[0]}</button>`).join('')}</div><ul class="liste" style="margin-top:16px">${[['sport', 'Bewegung', 'Joggen, Wandern, Rad und mehr'], ['scanDirekt', 'Barcode scannen', 'Für verpackte Lebensmittel'], ['gewicht', 'Gewicht', nf(gewichtAm(tag), 1) + ' kg zuletzt']].map(([a, t, k]) => `<li><button class="zeile" data-a="${a}"><span><b>${t}</b><small>${k}</small></span>${ic(I.rechts)}</button></li>`).join('')}</ul>`); },
  essen: b => { S = { m: b.dataset.m, q: '', r: S.r }; essenBlatt(); }, reiter: b => { S.r = b.dataset.r; essenListe(); },
  scan: scanBlatt, scanDirekt: () => { S.q = ''; scanBlatt(); }, offSuche, codeNochmal: b => nachschlagen(b.dataset.c), codeNeu: b => lmFormular({}, b.dataset.c),
  lm: b => lmBlatt(treffer.get(b.dataset.id)), lmNeu: () => lmFormular(), lmBearbeiten: () => lmFormular(aktLm.l),
  lmSchnell: b => { const l = treffer.get(b.dataset.id), g = stdMenge(l), d = tag; eintragen(l, g); const id = TAG(d).e.at(-1).id; fertig(); toast(`${l.n} eingetragen`, () => { TAG(d).e = TAG(d).e.filter(e => e.id !== id); }); },
  lmLoeschen: () => { const id = aktLm.l.id; for (const k of ['eigene', 'fav']) Z[k] = Z[k].filter(l => l.id !== id); Z.zuletzt = Z.zuletzt.filter(z => z.l.id !== id); fertig(); essenBlatt(); },
  menge: b => { $('#menge').value = String(b.dataset.n).replace('.', ','); naehrZeigen(); },
  fav: b => { const l = aktLm.l, da = Z.fav.some(f => f.id === l.id); Z.fav = da ? Z.fav.filter(f => f.id !== l.id) : [l, ...Z.fav]; b.textContent = da ? 'Zu Favoriten' : 'Aus Favoriten entfernen'; b.setAttribute('aria-pressed', !da); sichern(); },
  eintrag: b => { const e = findeE(b.dataset.id); if (e.schnell) return schnellBlatt(e); lmBlatt({ id: e.i, n: e.n, marke: e.marke, k: e.k, p: e.p, c: e.c, f: e.f, ml: e.ml, po: e.po }, e); },
  eintragWeg: () => { const e = aktLm.eintrag, d = tag, i = TAG(d).e.indexOf(e); TAG(d).e.splice(i, 1); dlg.close(); fertig(); toast(`${e.n} gelöscht`, () => TAG(d).e.splice(i, 0, e)); },
  schnell: () => schnellBlatt(),
  wieGestern: b => { const d = tag, m = b.dataset.m, neuE = lese(plusTage(d, -1)).e.filter(e => e.m === m).map(e => ({ ...e, id: uid() })); TAG(d).e.push(...neuE); fertig(); toast(`${MAHL[m][0]} von gestern übernommen`, () => { TAG(d).e = TAG(d).e.filter(e => !neuE.includes(e)); }); },
  vorlageNeu: b => blatt('Mahlzeit merken', `<form data-f="vorlage" data-m="${b.dataset.m}"><label class="feld"><span>Name</span><input name="n" required maxlength="50" placeholder="Zum Beispiel Müsli mit Obst"></label><button class="taste breit knopfende">Speichern</button></form>`),
  vorlage: b => { const v = Z.vorlagen.find(x => x.id === b.dataset.id), d = tag, neuE = v.e.map(e => ({ ...e, id: uid(), m: S.m })); TAG(d).e.push(...neuE); dlg.close(); fertig(); toast(`${v.n} eingetragen`, () => { TAG(d).e = TAG(d).e.filter(e => !neuE.includes(e)); }); },
  vorlageWeg: b => { const alt = Z.vorlagen; Z.vorlagen = alt.filter(v => v.id !== b.dataset.id); essenListe(); sichern(); toast('Mahlzeit gelöscht', () => { Z.vorlagen = alt; essenListe(); }); },
  wasser: b => { const t = TAG(tag); t.w = Math.max(0, t.w + +b.dataset.n); fertig(); },
  fastenStart: b => { Z.fasten.art = +b.dataset.n; Z.fasten.start = Date.now(); fertig(); },
  fastenEnde: () => { const F = Z.fasten, s = F.start; F.log = [...F.log, [s, Date.now()]].slice(-60); F.start = null; fertig(); toast('Fasten beendet', () => { F.start = s; F.log.pop(); }); },
  gewicht: b => gewichtBlatt(b.dataset.d),
  gewichtWeg: () => { const d = $('#gwDatum').value, v = Z.gewicht[d]; if (!v) return; delete Z.gewicht[d]; dlg.close(); fertig(); toast('Gewicht gelöscht', () => Z.gewicht[d] = v); },
  sport: () => { if (tab !== 'tagebuch') tag = heute(); sportBlatt(); }, akt: b => aktBlatt(AKTIVITAETEN.find(a => a.id === b.dataset.t)), aktDirekt: b => { tag = heute(); A.akt(b); },
  aktivitaet: b => { if (b.dataset.d) tag = b.dataset.d; const a = lese(tag).a.find(x => x.id === b.dataset.id); aktBlatt(AKTIVITAETEN.find(x => x.id === a.t) || AKTIVITAETEN.at(-1), a); },
  aktWeg: () => { const a = aktSport.a, d = tag, i = TAG(d).a.indexOf(a); TAG(d).a.splice(i, 1); dlg.close(); fertig(); toast(`${a.n} gelöscht`, () => TAG(d).a.splice(i, 0, a)); },
  einheit: b => einheitBlatt(+b.dataset.i), einheitNeu: () => { entwurf = { i: Z.plan.length, e: { n: 'Meine Einheit', ort: Z.profil.ort === 'zuhause' ? 'Zu Hause' : 'Studio', u: [] } }; einheitZeigen(); },
  einheitWeg: () => { const alt = Z.plan; Z.plan = alt.filter((_, i) => i !== entwurf.i); dlg.close(); fertig(); toast('Einheit gelöscht', () => Z.plan = alt); },
  uHoch: b => { entwurfLesen(); const j = +b.dataset.j, u = entwurf.e.u; [u[j - 1], u[j]] = [u[j], u[j - 1]]; einheitZeigen(); }, uWeg: b => { entwurfLesen(); entwurf.e.u.splice(+b.dataset.j, 1); einheitZeigen(); },
  uNeu: () => { entwurfLesen(); uebungWaehlen(entwurf.e.ort, 'uDazu', einheitZeigen); }, uDazu: b => { const x = uebung(b.dataset.id); entwurf.e.u.push({ id: x.id, s: 3, r: x.e === 's' ? 30 : 10 }); einheitZeigen(); },
  starten: b => formBlatt(+b.dataset.i), heuteZeit: b => { heuteMin = +b.dataset.n; formBlatt(+b.dataset.i, false); }, los: b => starten(+b.dataset.i, b.dataset.form), weiterTraining: () => { wechsle('live'); wach(); }, liveZu: () => { sperre?.release(); wechsle('training'); },
  liveAbbruch: () => blatt('Training abbrechen?', '<p>Die abgehakten Sätze werden nicht gespeichert.</p><div class="reihe knopfende"><button class="taste" data-a="liveWeg">Abbrechen</button><button class="taste hell" data-a="zu">Weiter trainieren</button></div>'),
  liveWeg: () => { const L = Z.laufend; Z.laufend = null; sperre?.release(); Klang.stopp(); dlg.close(); tab = 'training'; fertig(); toast('Training abgebrochen', () => { L.pause = null; Z.laufend = L; tab = 'live'; }); },
  satz: b => { const L = Z.laufend, j = +b.dataset.j, k = +b.dataset.k, s = L.u[j].s[k]; if (!s.ok && !(lies(s.w) > 0)) return toast('Trage zuerst die Wiederholungen ein.'); s.ok = !s.ok; if (s.ok) anpassen(j, k); $('#saetze-' + j).innerHTML = satzZeilen(L.u[j], j); $(`#saetze-${j} [data-k="${k}"].ok`)?.focus({ preventScroll: true }); $('#liveStand').textContent = liveZahl(); if (s.ok && L.u.some(u => u.s.some(x => !x.ok))) pauseStarten(j); else { L.pause = null; Klang.stopp(); } ticken(); sichern(); },
  satzMehr: b => { const s = Z.laufend.u[+b.dataset.j].s, l = s.at(-1); s.push({ kg: l.kg, w: l.w, rir: l.rir, ok: false }); fertig(); }, satzWeniger: b => { Z.laufend.u[+b.dataset.j].s.pop(); fertig(); },
  liveMehr: b => liveMehr(+b.dataset.j), liveHoch: b => { const u = Z.laufend.u, j = +b.dataset.j; for (const x of u) x.ss = false; [u[j - 1], u[j]] = [u[j], u[j - 1]]; dlg.close(); fertig(); },
  superSatz: b => { const u = Z.laufend.u, j = +b.dataset.j; u[j].ss = !u[j].ss; if (u[j].ss) { u[j + 1].ss = false; if (j) u[j - 1].ss = false; } dlg.close(); fertig(); },
  tauschen: b => { const j = +b.dataset.j, L = Z.laufend, x = uebung(L.u[j].id), l = aehnlich(x, L.ort); blatt('Womit tauschen?', `${l.length ? `<label class="schalter"><input type="checkbox" id="dauerhaft"><span>Auch im Plan dauerhaft tauschen</span></label><ul class="liste">${l.map(y => `<li><button class="zeile" data-a="tauschJa" data-j="${j}" data-id="${y.id}">${y.eigen ? '' : bildchen(y.id)}<span style="flex:1">${esc(y.n)}<small>${esc(y.m)}</small></span></button></li>`).join('')}</ul>` : '<p class="leise">Dafür gibt es keine ähnliche Übung. Du kannst die Übung weglassen und eine andere hinzufügen.</p>'}`, { voll: true, zurueck: () => liveMehr(j) }); },
  tauschJa: b => { const j = +b.dataset.j, L = Z.laufend, alt = L.u[j], y = uebung(b.dataset.id), n = { id: y.id, s: alt.s.length, r: y.e === 's' ? 30 : uebung(alt.id).e === 's' ? 10 : alt.r }; if ($('#dauerhaft')?.checked) { const p = Z.plan[L.i]?.u.find(u => u.id === alt.id); if (p) { p.id = y.id; p.r = n.r; } } L.u[j] = satzPlan(n, L.form, phaseJetzt()); dlg.close(); fertig(); toast(`${y.n} statt ${uebung(alt.id).n}`); },
  nieMehr: b => { const j = +b.dataset.j, L = Z.laufend, alt = L.u[j], x = uebung(alt.id), y = aehnlich(x, L.ort).find(z => !L.u.some(u => u.id === z.id)); Z.ohne.push(x.id); for (const e of Z.plan) { const ers = aehnlich(x, e.ort).find(z => !e.u.some(u => u.id === z.id)); e.u = e.u.flatMap(u => u.id !== x.id ? [u] : ers ? [{ ...u, id: ers.id, r: ers.e === 's' ? 30 : x.e === 's' ? 10 : u.r }] : []); } if (y) L.u[j] = satzPlan({ id: y.id, s: alt.s.length, r: y.e === 's' ? 30 : x.e === 's' ? 10 : alt.r }, L.form, phaseJetzt()); else L.u.splice(j, 1); dlg.close(); fertig(); toast(`${x.n} kommt nicht mehr vor`); },
  wiederVor: b => { Z.ohne = Z.ohne.filter(id => id !== b.dataset.id); b.remove(); sichern(); }, pauseAuto: b => { delete Z.pausen[b.dataset.id]; dlg.close(); sichern(); toast('Pause wieder automatisch'); },
  liveUWeg: b => { const L = Z.laufend, j = +b.dataset.j, u = L.u.splice(j, 1)[0]; if (dlg.open) dlg.close(); fertig(); toast('Übung weggelassen', () => L.u.splice(j, 0, u)); },
  liveUNeu: () => uebungWaehlen(Z.laufend.ort, 'liveUDazu'), liveUDazu: b => { const x = uebung(b.dataset.id), L = Z.laufend; L.u.push(satzPlan({ id: x.id, s: 3, r: x.e === 's' ? 30 : 10 }, L.form, phaseJetzt())); dlg.close(); fertig(); },
  liveFertig, pausePlus: () => pauseAendern(10), pauseMinus: () => pauseAendern(-10), pauseAus: () => { if (Z.laufend) Z.laufend.pause = null; Klang.stopp(); ticken(); sichern(); }, gongTest: () => { const t = $('[name=ton]:checked')?.value, P = Z.profil, alt = P.ton; P.ton = t; Klang.gong(); P.ton = alt; },
  uInfo: b => uInfoBlatt(uebung(b.dataset.id)),
  eigeneNeu: () => blatt('Eigene Übung', `<form data-f="eigeneUe"><label class="feld"><span>Name</span><input name="n" required maxlength="50"></label><label class="feld"><span>Muskelgruppe</span><select name="m">${GRUPPEN.map(g => `<option>${g}</option>`).join('')}</select></label>${gruppe('Gemessen in', wahl('e', [['w', 'Wiederholungen'], ['s', 'Sekunden']], 'w', true))}<label class="schalter"><input type="checkbox" name="kg" checked><span>Mit Gewicht</span></label><label class="feld"><span>Notiz</span><input name="tipp" maxlength="200" placeholder="Zum Beispiel Sitzhöhe 4"></label><button class="taste breit knopfende">Speichern</button></form>`, { zurueck: nachEigen }),
  eigeneWeg: b => { const id = b.dataset.id; if (Z.laufend?.u.some(u => u.id === id)) return toast('Die Übung gehört zum laufenden Training.'); if (kraftTage().some(({ a }) => a.u.some(u => u.id === id))) { Z.eigeneUe.find(u => u.id === id).ort = ''; for (const e of Z.plan) e.u = e.u.filter(u => u.id !== id); toast('Übung ausgeblendet, dein Verlauf bleibt'); } else { Z.eigeneUe = Z.eigeneUe.filter(u => u.id !== id); for (const e of Z.plan) e.u = e.u.filter(u => u.id !== id); toast('Übung gelöscht'); } dlg.close(); fertig(); },
  entlAn: () => { Z.entl = { bis: plusTage(heute(), 6), aus: null }; fertig(); toast('Leichte Woche bis ' + datumKurz(Z.entl.bis)); }, entlAus: () => { Z.entl = { bis: null, aus: heute() }; fertig(); toast('Weiter mit dem Aufbau'); },
  coachInfo: () => blatt('So rechnet der Coach', `<p>Der Coach ist ein lernendes Rechenmodell. Es läuft kostenlos und nur auf deinem Gerät, nichts wird übertragen.</p><ul class="punkte"><li>Aus Gewicht, Wiederholungen und Reserve schätzt es für jede Übung deine Kraft und wie schnell du stärker wirst.</li><li>Daraus wählt es das nächste Gewicht. Nach jedem Satz passt es die restlichen Sätze an.</li><li>Du steigerst dich ${phaseJetzt().lang} Wochen lang, dann folgt eine leichte Woche.</li><li>Bleibt die Kraft stehen, kommt ein Satz dazu. Bist du oft müde, fällt einer weg.</li><li>Pausen richten sich nach der Übung und danach, wie stark du von Satz zu Satz nachlässt.</li><li>Nach mehr als zehn Tagen ohne Training steigst du leichter wieder ein.</li></ul><p class="hinweis">Je genauer du die Reserve angibst, desto besser passt der Vorschlag. Im Zweifel nimm weniger Gewicht.</p>`),
  alleTrainings: () => { const m = {}; for (const d of Object.keys(Z.tage).sort().reverse()) for (const a of Z.tage[d].a) (m[d.slice(0, 7)] ||= []).push([d, a]); blatt('Alle Einheiten', Object.entries(m).map(([k, l]) => `<h3 style="margin-top:18px">${vonYmd(k + '-01').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</h3><ul class="liste">${l.map(([d, a]) => aktZeile({ ...a, n: `${a.n}, ${tagName(d)}` }).replace('data-id', `data-d="${d}" data-id`)).join('')}</ul>`).join(''), { voll: true }); },
  bedarfAn: b => { Z.profil.bedarfPlus = +b.dataset.n; fertig(); toast('Tagesziel neu berechnet'); },
  masse: () => { const h = Z.masse[heute()] || {}; blatt('Körpermaße', `<form data-f="masse"><p class="leise">In Zentimetern. Trage nur ein, was du messen möchtest.</p><div class="zwei">${Object.entries(MASSE).map(([k, n]) => zahlfeld(k, n, h[k])).join('')}</div><button class="taste breit knopfende">Speichern</button></form>`); },
  zeitraum: b => { zeitraum = +b.dataset.n; for (const x of document.querySelectorAll('.zeitraum button')) x.setAttribute('aria-pressed', x === b); diagramme(); },
  profil: b => profilBlatt(b.dataset.s), schrittZurueck: () => { schritt--; startMerken(); startSeite(); },
  exportieren: async () => { const n = `flott-sicherung-${heute()}.json`, f = new File([JSON.stringify(Z)], n, { type: 'application/json' }); if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } } const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); toast('Sicherung gespeichert'); },
  importieren: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const n = pruefen(JSON.parse(await i.files[0].text())); if (!Z.profil) { Z = n; tab = 'tagebuch'; fertig(); return toast('Sicherung geladen'); } wartet = n; blatt('Sicherung laden?', `<p>Die Datei enthält ${Object.keys(n.tage).length} Tage. Sie ersetzt alles, was jetzt in Flott steht.</p><div class="reihe knopfende"><button class="taste" data-a="importJa">Ersetzen</button><button class="taste hell" data-a="zu">Nicht laden</button></div>`); } catch (e) { console.warn(e); toast('Diese Datei ist keine Flott-Sicherung.'); } }; i.click(); },
  importJa: () => { const alt = Z; Z = wartet; dlg.close(); wechsle('tagebuch'); sichern(); toast('Sicherung geladen', () => Z = alt); },
  allesLoeschen: () => blatt('Alle Daten löschen?', '<p>Profil, Tagebuch, Gewicht und Training werden von diesem Gerät entfernt. Das lässt sich nicht rückgängig machen.</p><div class="reihe knopfende"><button class="taste" data-a="allesJa">Alles löschen</button><button class="taste hell" data-a="zu">Behalten</button></div>'),
  allesJa: () => { Klang.stopp(); Z = LEER(); neu = {}; schritt = 0; tab = 'tagebuch'; dlg.close(); fertig(); },
  ...KURS_A
};
let wartet;
/* Sicherungsdatei prüfen: nur bekannte Felder, Zahlen als Zahlen */
function pruefen(j) {
  if (j?.v !== 1 || !j.profil || typeof j.tage !== 'object') throw new Error('Format');
  const z = LEER(), N = x => Number.isFinite(+x) ? +x : 0, T = x => String(x ?? '').slice(0, 100), dt = d => /^\d{4}-\d\d-\d\d$/.test(d), arr = x => Array.isArray(x) ? x : [];
  const lm = l => ({ id: T(l.id), n: T(l.n), marke: T(l.marke), code: l.code ? T(l.code) : undefined, k: N(l.k), p: N(l.p), c: N(l.c), f: N(l.f), ml: !!l.ml, po: arr(l.po).map(([n, g]) => [T(n), N(g)]) });
  const es = e => ({ ...lm(e), i: T(e.i), m: MAHL[e.m] ? e.m : 's', g: N(e.g), schnell: !!e.schnell }), kennt = id => UEBUNGEN.some(u => u.id === id) || z.eigeneUe.some(u => u.id === id), us = u => arr(u).filter(x => kennt(x.id));
  const P = j.profil, wahlAus = (v, l) => l.includes(v) ? v : l[0];
  z.profil = { ziel: wahlAus(P.ziel, ['halt', 'ab', 'zu']), geschlecht: wahlAus(P.geschlecht, ['d', 'w', 'm']), jahrgang: N(P.jahrgang), groesse: N(P.groesse), startGewicht: N(P.startGewicht), zielGewicht: N(P.zielGewicht) || undefined, tempo: N(P.tempo) || .25, alltag: N(P.alltag) || 1.4, makro: wahlAus(P.makro, ['normal', 'eiweiss', 'lowcarb']), ort: wahlAus(P.ort, ['studio', 'zuhause', 'beides']), geraete: wahlAus(P.geraete, ['ohne', 'hantel']), tage: wahlAus(P.tage, [3, 1, 2, 4, 5, 6]), erfahrung: wahlAus(P.erfahrung, ['neu', 'mittel', 'fit']), sportZaehlt: P.sportZaehlt !== false, kcalManuell: N(P.kcalManuell) || null, wasser: N(P.wasser) || 2000, pause: N(P.pause) || 90, pauseArt: wahlAus(P.pauseArt, ['auto', 'fest']), ton: wahlAus(P.ton, ['hinter', 'mit', 'aus']), dauer: wahlAus(P.dauer, [60, 30, 45, 90]), schwerpunkt: wahlAus(P.schwerpunkt, ['muskel', 'kraft']), fokus: arr(P.fokus).filter(g => GRUPPEN.includes(g)).slice(0, 2), auslassen: arr(P.auslassen).filter(g => GRUPPEN.includes(g)), bedarfPlus: Math.max(-800, Math.min(800, N(P.bedarfPlus))) };
  z.eigeneUe = arr(j.eigeneUe).filter(x => /^u[a-z0-9]+$/.test(x.id)).map(x => ({ id: x.id, n: T(x.n), m: wahlAus(x.m, GRUPPEN), ort: x.ort === '' ? '' : 'SHK', e: wahlAus(x.e, ['w', 's']), kg: !!x.kg, muster: 'eigen', tipp: String(x.tipp ?? '').slice(0, 200), eigen: true }));
  for (const [d, g] of Object.entries(j.gewicht || {})) if (dt(d) && N(g) > 0) z.gewicht[d] = N(g);
  if (!Object.keys(z.gewicht).length || !(z.profil.groesse > 0) || !z.profil.jahrgang) throw new Error('Profil');
  if (z.profil.ziel !== 'halt' && !z.profil.zielGewicht) z.profil.ziel = 'halt';
  for (const [d, t] of Object.entries(j.tage)) if (dt(d)) z.tage[d] = { e: arr(t.e).map(es), a: arr(t.a).map(a => ({ id: T(a.id), t: T(a.t), n: T(a.n), min: N(a.min), km: N(a.km), hm: N(a.hm), stufe: wahlAus(a.stufe, [1, 0, 2]), k: N(a.k), hand: !!a.hand, vol: N(a.vol), ...(a.u ? { u: us(a.u).map(u => ({ id: u.id, s: arr(u.s).map(([k, w, r]) => [N(k), N(w), r == null ? null : Math.max(0, Math.min(5, N(r)))]), ...(u.satzNeu ? { satzNeu: true } : {}) })), modus: ['entl', 'wieder'].includes(a.modus) ? a.modus : '', form: wahlAus(a.form, ['gut', 'mittel', 'schlecht']) } : {}) })), w: N(t.w), ...(N(t.s) ? { s: N(t.s) } : {}) };
  z.eigene = arr(j.eigene).map(lm); z.fav = arr(j.fav).map(lm); z.zuletzt = arr(j.zuletzt).map(x => ({ l: lm(x.l), g: N(x.g) })); z.vorlagen = arr(j.vorlagen).map(v => ({ id: T(v.id), n: T(v.n), e: arr(v.e).map(es) }));
  z.plan = arr(j.plan).map(e => ({ n: T(e.n), ort: wahlAus(e.ort, ['Studio', 'Zu Hause']), u: us(e.u).map(u => ({ id: u.id, s: N(u.s) || 3, r: N(u.r) || 10 })) })); z.naechstes = N(j.naechstes);
  for (const [k, v] of Object.entries(j.pausen || {})) if (kennt(k) && N(v?.s) >= 10) z.pausen[k] = { s: Math.min(600, N(v.s)), ...(v.hand ? { hand: true } : {}) };
  for (const [k, v] of Object.entries(j.schritt || {})) if (kennt(k) && N(v) > 0) z.schritt[k] = Math.min(20, N(v));
  z.ohne = arr(j.ohne).filter(kennt); z.kursFav = arr(j.kursFav).filter(id => PROGRAMME.some(p => p.id === id)); z.entl = { bis: dt(j.entl?.bis) ? j.entl.bis : null, aus: dt(j.entl?.aus) ? j.entl.aus : null };
  for (const [d, m] of Object.entries(j.masse || {})) if (dt(d)) z.masse[d] = Object.fromEntries(Object.keys(MASSE).filter(k => N(m?.[k]) > 0).map(k => [k, N(m[k])]));
  if (j.fasten) z.fasten = { art: N(j.fasten.art) || 16, start: N(j.fasten.start) || null, log: arr(j.fasten.log).map(([a, b]) => [N(a), N(b)]) };
  return z;
}
function schnellBlatt(e) { aktLm = { eintrag: e }; blatt('Nur Kalorien eintragen', `<form data-f="schnell"><label class="feld"><span>Bezeichnung</span><input name="n" maxlength="60" value="${esc(e?.n || '')}" placeholder="Zum Beispiel Restaurant"></label>${zahlfeld('k', 'Kalorien (kcal)', e?.k, '', 'required')}<div class="drei">${zahlfeld('c', 'Kohlenh. (g)', e?.c || '')}${zahlfeld('p', 'Eiweiß (g)', e?.p || '')}${zahlfeld('f', 'Fett (g)', e?.f || '')}</div><div class="reihe knopfende"><button class="taste">Speichern</button>${e ? '<button type="button" class="taste hell" data-a="eintragWeg">Löschen</button>' : ''}</div></form>`, { zurueck: e ? null : essenBlatt }); }

const F = {
  start: f => {
    if (folge()[schritt] === 'ergebnis') {
      const g = neu.gewicht, p = { ...neu, startGewicht: g, sportZaehlt: true, wasser: 2000, pause: 90, pauseArt: 'auto', ton: 'hinter' }; delete p.gewicht;
      Z = LEER(); Z.profil = p; Z.gewicht[heute()] = g; Z.plan = trainingsplan(p, UEBUNGEN, PLANHILFE); tab = 'tagebuch'; tag = heute(); fertig(); scrollTo(0, 0); navigator.storage?.persist?.(); return;
    }
    const s = folge()[schritt], d = daten(f), offen = { ziel: ['ziel'], koerper: ['geschlecht'], tempo: ['tempo'], alltag: ['alltag', 'makro'], training: ['ort', 'geraete', 'tage', 'erfahrung', 'dauer'] }[s].some(k => !d[k]);
    if (offen) return fehler(f, 'Bitte wähle überall eine Möglichkeit aus.');
    const altZiel = neu.ziel, m = uebernehmen(neu, d); if (m) return fehler(f, m); if (altZiel !== neu.ziel) { delete neu.zielGewicht; delete neu.tempo; } schritt++; startMerken(); startSeite();
  },
  profil: f => {
    const d = daten(f), P = { ...Z.profil, gewicht: gewichtAm(heute()) }, s = f.dataset.s;
    if (s === 'mehr') { const k = lies(d.kcalManuell); if (d.kcalManuell.trim() && !(k >= mindestKcal(P.geschlecht) && k <= 7000)) return fehler(f, `Wähle ein Ziel zwischen ${nf(mindestKcal(P.geschlecht))} und 7.000 kcal.`); P.sportZaehlt = !!d.sportZaehlt; P.kcalManuell = k || null; P.wasser = Math.min(6000, Math.max(500, lies(d.wasser) || 2000)); P.pause = Math.min(600, Math.max(10, Math.round(lies(d.pause)) || 90)); P.pauseArt = d.pauseArt; P.ton = d.ton; }
    else {
      const m = uebernehmen(P, d); if (m) return fehler(f, m);
      if (s === 'ziel' && P.ziel !== 'halt') { const a = new Date().getFullYear() - P.jahrgang; if (P.ziel === 'ab' && (a < 18 || bmi(P.gewicht, P.groesse) < 18.5)) return fehler(f, a < 18 ? 'Unter 18 plant Flott kein Abnehmen.' : 'Dein Gewicht liegt schon unter dem Normalbereich.'); }
      if (s === 'ziel' && (P.ziel !== Z.profil.ziel || P.zielGewicht !== Z.profil.zielGewicht)) P.startGewicht = P.gewicht;
      if (s === 'koerper' && P.gewicht !== gewichtAm(heute())) Z.gewicht[heute()] = P.gewicht;
      if (s === 'koerper' && P.ziel === 'ab' && P.zielGewicht < kgBeiBmi(18.5, P.groesse)) P.zielGewicht = Math.ceil(kgBeiBmi(18.5, P.groesse) * 10) / 10;
      if (s === 'training') { const fd = new FormData(f); P.schwerpunkt = d.schwerpunkt; P.fokus = fd.getAll('fokus'); P.auslassen = fd.getAll('auslassen'); if (P.fokus.length > 2) return fehler(f, 'Wähle höchstens zwei Bereiche zum Betonen.'); if (P.fokus.some(g => P.auslassen.includes(g))) return fehler(f, 'Ein Bereich kann nicht gleichzeitig betont und weggelassen werden.'); if (P.auslassen.length > 5) return fehler(f, 'Lass mindestens drei Bereiche übrig.'); }
      if (s === 'training' && ['ort', 'geraete', 'tage', 'erfahrung', 'dauer', 'schwerpunkt', 'fokus', 'auslassen'].some(k => String(P[k] ?? '') !== String(Z.profil[k] ?? ''))) { Z.plan = trainingsplan({ ...P, ohne: Z.ohne }, UEBUNGEN, PLANHILFE); Z.naechstes = 0; }
    }
    delete P.gewicht; Z.profil = P; dlg.close(); fertig(); toast('Gespeichert');
  },
  gewicht: f => { const d = daten(f), k = lies(d.kg); if (!(k >= 30 && k <= 350)) return fehler(f, 'Gib dein Gewicht in Kilogramm ein, zum Beispiel 80,5.'); if (!d.d || d.d > heute()) return fehler(f, 'Wähle ein Datum bis heute.'); Z.gewicht[d.d] = Math.round(k * 10) / 10; dlg.close(); fertig(); toast('Gewicht gespeichert'); },
  lm: f => { const d = daten(f), g = lies(d.menge); if (!(g > 0 && g <= 10000)) return fehler(f, 'Gib eine Menge größer als 0 ein.'); const { l, eintrag } = aktLm; if (eintrag) { eintrag.g = g; eintrag.m = d.m; dlg.close(); fertig(); } else { eintragen(l, g, d.m); fertig(); S.q = ''; S.m = d.m; essenBlatt(); toast(`${l.n} eingetragen`); } },
  lmNeu: f => { const d = daten(f), w = Object.fromEntries('kpcf'.split('').map(x => [x, lies(d[x]) || 0])), po = lies(d.po); if (!d.n.trim()) return fehler(f, 'Gib einen Namen ein.'); if (Number.isNaN(lies(d.k)) || w.k < 0 || w.k > 950) return fehler(f, 'Kalorien je 100 g liegen zwischen 0 und 950.'); if (w.p < 0 || w.c < 0 || w.f < 0 || w.p + w.c + w.f > 101) return fehler(f, 'Kohlenhydrate, Eiweiß und Fett ergeben zusammen höchstens 100 g.'); const id = f.dataset.id || 'e:' + uid(), l = { id, n: d.n.trim(), ...w, ml: !!d.ml, po: po > 0 ? [['Portion', po]] : [], ...(f.dataset.code ? { code: f.dataset.code } : {}) }; Z.eigene = [l, ...Z.eigene.filter(x => x.id !== id)]; Z.fav = Z.fav.map(x => x.id === id ? l : x); Z.zuletzt = Z.zuletzt.map(x => x.l.id === id ? { ...x, l } : x); sichern(); lmBlatt(l); },
  schnell: f => { const d = daten(f), w = Object.fromEntries('kpcf'.split('').map(x => [x, Math.max(0, lies(d[x]) || 0)])); if (!(w.k > 0 && w.k < 10000)) return fehler(f, 'Gib die Kalorien ein.'); const n = d.n.trim() || 'Ohne Namen', e = aktLm.eintrag; if (e) Object.assign(e, w, { n }); else TAG(tag).e.push({ id: uid(), i: '', m: S.m, n, g: 100, ...w, schnell: true }); dlg.close(); fertig(); },
  vorlage: f => { Z.vorlagen.unshift({ id: uid(), n: daten(f).n.trim() || 'Mahlzeit', e: structuredClone(lese(tag).e.filter(e => e.m === f.dataset.m)) }); dlg.close(); sichern(); toast('Gemerkt. Du findest sie unter „Mahlzeiten“.'); },
  code: f => { const c = daten(f).code.replace(/\D/g, ''); if (!eanOk(c)) return fehler(f, 'Die Nummer stimmt nicht. Sie hat 8 oder 13 Ziffern und steht unter dem Strichcode.'); nachschlagen(c); },
  akt: f => { const d = daten(f), min = lies(d.min), k = lies(d.kc); if (!(min > 0 && min <= 1440)) return fehler(f, 'Gib die Dauer in Minuten ein.'); const { akt, a, hand } = aktSport, w = { min: Math.round(min), km: Math.max(0, lies(d.km) || 0), hm: Math.max(0, lies(d.hm) || 0), stufe: +d.stufe, k: Math.min(9999, Math.max(0, Math.round(k) || 0)), hand: !!hand }; if (akt.id === 'anderes') w.n = d.n.trim() || akt.n; if (a) Object.assign(a, w); else TAG(tag).a.push({ id: uid(), t: akt.id, n: akt.n, ...w }); dlg.close(); fertig(); toast(`${w.n || a?.n || akt.n}: ${nf(w.k)} kcal`); },
  einheit: () => { entwurfLesen(); if (!entwurf.e.n) entwurf.e.n = 'Meine Einheit'; Z.plan[entwurf.i] = entwurf.e; dlg.close(); fertig(); toast('Plan gespeichert'); },
  live: f => { const d = daten(f), min = lies(d.min), L = Z.laufend; if (!(min > 0 && min <= 600)) return fehler(f, 'Gib die Dauer in Minuten ein.'); const t = L.ort === 'Studio' ? 'kraft' : 'homeworkout', a = { id: uid(), t, n: L.n, min: Math.round(min), stufe: +d.stufe, k: sportKcal(AKTIVITAETEN.find(x => x.id === t), +d.stufe, min, gewichtAm(heute())), u: liveErg.us, vol: liveErg.vol, modus: L.modus || '', form: L.form || 'gut' }; TAG(ymd(new Date(L.start))).a.push(a); const neuT = lernen(a, L); Z.naechstes = Z.plan.length ? (L.i + 1) % Z.plan.length : 0; Z.laufend = null; sperre?.release(); Klang.stopp(); tab = 'training'; dlg.close(); fertig(); scrollTo(0, 0); if (neuT.length) blatt('Der Coach hat dazugelernt', `<ul class="punkte">${neuT.map(x => `<li>${esc(x)}</li>`).join('')}</ul><button class="taste breit knopfende" data-a="zu">Verstanden</button>`); toast(`${L.n} gespeichert: ${nf(a.k)} kcal`); },
  pauseU: f => { const s = Math.round(lies(daten(f).s)); if (!(s >= 10 && s <= 600)) return fehler(f, 'Wähle zwischen 10 und 600 Sekunden.'); Z.pausen[f.dataset.id] = { s, hand: true }; dlg.close(); sichern(); toast('Pause gemerkt'); },
  eigeneUe: f => { const d = daten(f); if (!d.n.trim()) return fehler(f, 'Gib einen Namen ein.'); Z.eigeneUe.push({ id: 'u' + uid(), n: d.n.trim(), m: d.m, ort: 'SHK', e: d.e, kg: !!d.kg && d.e !== 's', muster: 'eigen', tipp: d.tipp.trim(), eigen: true }); sichern(); nachEigen(); toast('Übung angelegt'); },
  masse: f => { const w = Object.fromEntries(Object.entries(daten(f)).map(([k, v]) => [k, lies(v)]).filter(([, v]) => v > 0)); if (Object.values(w).some(v => v < 10 || v > 250)) return fehler(f, 'Gib die Maße in Zentimetern ein.'); if (!Object.keys(w).length) return fehler(f, 'Trage mindestens ein Maß ein.'); Z.masse[heute()] = w; dlg.close(); fertig(); toast('Maße gespeichert'); },
  ...KURS_F
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a],[data-tab]'); if (!b) return; if (b.dataset.tab) return wechsle(b.dataset.tab); A[b.dataset.a]?.(b); });
document.addEventListener('submit', e => { const f = e.target.closest('[data-f]'); if (!f) return; e.preventDefault(); F[f.dataset.f](f); });
document.addEventListener('input', e => {
  const t = e.target; t.closest('form')?.querySelector('.fehler')?.remove();
  if (t.id === 'suche') { S.q = t.value; essenListe(); }
  else if (t.id === 'menge') naehrZeigen();
  else if (t.closest('[data-f=akt]')) { if (t.name === 'kc') aktSport.hand = !!t.value.trim(); aktRechnen2(t); }
  else if (t.dataset.was) { const j = +t.dataset.j, k = +t.dataset.k, r = Z.laufend.u[j].s[k], v = lies(t.value); if (t.dataset.was === 'rr') { r.rr = t.value === '' ? null : +t.value; anpassen(j, k); } else { r[t.dataset.was] = t.dataset.was === 'kg' ? (Number.isNaN(v) ? '' : v) : t.value; if (!r.ok) r.hand = true; else anpassen(j, k); } sichern(); }
  else if (t.dataset.schritt) { Z.schritt[t.dataset.schritt] = +t.value; sichern(); }
  else if (t.id === 'rhythmus') { Z.ohneRhythmus = !t.checked; sichern(); }
  else if (t.closest('[data-f=start]')) startMerken(t.closest('form'));
  else if (t.name === 'ziel' && $('#tempoTeil')) { const P = { ...Z.profil, gewicht: gewichtAm(heute()), ziel: t.value }; if (t.value !== Z.profil.ziel) { delete P.zielGewicht; delete P.tempo; } $('#tempoTeil').hidden = t.value === 'halt'; $('#tempoTeil').innerHTML = SCHRITTE.tempo(P); }
});
const aktRechnen2 = t => { if (t.name !== 'kc') aktRechnen(); };
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'suche') e.target.blur(); });
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) return; if (tab === 'live' || (tab === 'kurs' && Z.kurs?.ab)) wach(); ticken();
  if (!schreibt && !dlg.open && Z.profil && tab !== 'live' && tab !== 'kurs') { try { const n = await laden(); if (n?.profil && !schreibt && !dlg.open) Z = { ...LEER(), ...n }; } catch { /* bleibt beim Stand im Speicher */ } zeichnen(); }
});
(async () => {
  try { const n = await laden(); if (n) Z = { ...LEER(), ...n }; if (!Z.profil && Z.start) ({ neu, schritt } = Z.start); } catch (e) { console.error(e); toast('Der Speicher ist nicht verfügbar. Im privaten Modus gehen Einträge verloren.'); }
  if (Z.laufend) tab = 'live'; else if (Z.kurs?.ab) tab = 'kurs'; zeichnen();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(console.warn);
})();
