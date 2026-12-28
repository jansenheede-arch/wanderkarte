// Holt Meldungen und Videos, übersetzt Englisches ins Deutsche und schreibt aus/nachrichten.enc.json,
// verschlüsselt mit NACHRICHTEN_PASSWORT. Ohne Passwort wird nichts gespeichert.
// Aufruf: node sammeln.mjs [--ohne-uebersetzung]
import { mkdir, writeFile } from 'node:fs/promises';
import { XMLParser } from 'fast-xml-parser';
import { QUELLEN, VIDEO_THEMEN, VIDEO_SPORT, VIDEO_SUCHE } from './quellen.mjs';
import '../tresor.js';
import { KATALOG, neueste } from './modelle.mjs';
import { wetter } from './wetter.mjs';
import { TAG, landAus, rubrikAus, klartext, kurz, saetze, zeit, kennung, gewichten, videoPasst, entgleist, THEMEN, themenAus, WERBUNG } from './logik.mjs';

const PASSWORT = process.env.NACHRICHTEN_PASSWORT || '';
if (PASSWORT && PASSWORT.length < 12) { console.error('NACHRICHTEN_PASSWORT muss mindestens 12 Zeichen haben.'); process.exit(1); }
if (!PASSWORT && process.env.PFLICHT === 'true') { console.error('Das Secret NACHRICHTEN_PASSWORT fehlt. Unverschlüsselt wird nichts abgelegt.'); process.exit(1); }
const JETZT = Date.now(), JE_FEED = 12, KOPF = { 'User-Agent': 'Mozilla/5.0 (compatible; RSS-Leser)' };
const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', processEntities: false, parseTagValue: false });
const liste = x => x == null ? [] : Array.isArray(x) ? x : [x];

async function holen(url, opt = {}) {
  for (let v = 0; ; v++) {
    try {
      const r = await fetch(url, { headers: KOPF, signal: AbortSignal.timeout(20000), ...opt });
      if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { fest: r.status < 500 && r.status !== 429 });
      return r;
    } catch (e) { if (v || e.fest) throw e; await new Promise(f => setTimeout(f, 2500)); }
  }
}
async function parallel(aufgaben, n) {
  const warten = [...aufgaben], arbeiter = async () => { while (warten.length) await warten.shift()(); };
  await Promise.all(Array.from({ length: n }, arbeiter));
}

// Vorige Ausgabe: spart Übersetzungen und überbrückt Ausfälle einzelner Quellen
let alt = { artikel: [], videos: [] };
if (PASSWORT && process.env.ALTE_DATEN) try { alt = await Tresor.auf(await (await holen(process.env.ALTE_DATEN)).json(), PASSWORT); } catch (e) { console.log('Keine vorige Ausgabe:', e.message); }
const altNachId = new Map(alt.artikel.map(a => [a.id, a]));

const artikel = new Map(), status = [];
const frist = q => q.art === 'zeitschrift' ? 7 * TAG : TAG; // Zeitschriften erscheinen seltener

async function feed(q, rubrik, url) {
  const s = { quelle: q.name, rubrik, gefunden: 0, frisch: 0 };
  status.push(s);
  try {
    const puffer = Buffer.from(await (await holen(url)).arrayBuffer());
    const zs = /encoding=["']([\w-]+)/i.exec(puffer.subarray(0, 200).toString('latin1'))?.[1] || 'utf-8';
    const d = xml.parse(new TextDecoder(zs).decode(puffer));
    const e = liste(d.rss?.channel?.item ?? d['rdf:RDF']?.item ?? d.feed?.entry);
    s.gefunden = e.length;
    let platz = 0;
    for (const i of e) {
      if (s.frisch >= JE_FEED) break;
      const z = zeit(i.pubDate ?? i['dc:date'] ?? i.published ?? i.updated, q.land);
      if (!(z > JETZT - frist(q)) || z > JETZT + 36e5) continue;
      const dicht = /^(?:zh|ko)$/.test(q.sprache); // kommt mit weniger Zeichen aus
      let titel = klartext(i.title), name = q.name;
      let x = kurz(klartext(i.description ?? i.summary ?? ''), dicht ? 110 : 240);
      const link = klartext(liste(i.link).map(l => typeof l === 'string' ? l : l['@href'] || l['#text'])[0] || i.guid);
      if (q.name.startsWith('Presseschau')) { // Google News: "Titel - Medium", kein Anriss
        const medium = klartext(i.source); x = '';
        if (/\b(?:RT|Sputnik|SNA|RIA|TASS)\b/.test(medium)) continue;
        if (medium && titel.endsWith(' - ' + medium)) titel = titel.slice(0, -medium.length - 3);
        name = medium || name;
      }
      if (!titel || titel.length < (dicht ? 6 : 12) || !/^https?:\/\//.test(link)) continue;
      const fach = THEMEN.includes(rubrik);
      if (fach && WERBUNG.test(titel)) continue;
      const land = q.land === 'auto' ? landAus(titel + ' ' + x) : q.land;
      if (!land) continue;
      if (x.toLowerCase().startsWith(titel.toLowerCase().slice(0, 60))) x = '';
      const id = kennung(link);
      s.frisch++;
      if (artikel.has(id)) { if (fach) { const a = artikel.get(id); a.k = [...new Set([...(a.k || []), rubrik])]; } continue; }
      artikel.set(id, { id, t: titel, x, u: link, q: name, ...(name !== q.name && { ps: 1 }), a: q.art, l: land, sp: q.sprache,
        r: fach ? 'KI & Technik' : rubrik === 'auto' ? rubrikAus(titel + ' ' + x) : rubrik, ...(fach && { k: [rubrik] }), ...(rubrik === 'auto' && { ra: 1 }), z: Math.min(z, JETZT), platz: platz++ });
    }
  } catch (e) { s.fehler = e.cause?.code || e.message; }
}
await parallel(QUELLEN.flatMap(q => Object.entries(q.feeds).map(([r, u]) => () => feed(q, r, u))), 8);
for (const q of new Set(status.filter(s => s.fehler).map(s => s.quelle))) {
  const def = QUELLEN.find(d => d.name === q);
  for (const a of alt.artikel) if (a.q === q && a.z > JETZT - frist(def) && !artikel.has(a.id))
    artikel.set(a.id, { ...a, t: a.ot || a.t, x: a.ot ? a.ox || '' : a.x });
}

// ---- Videos ----
const videos = new Map();
async function mediathek(queries, sport) {
  const r = await holen('https://mediathekviewweb.de/api/query', { method: 'POST', headers: { ...KOPF, 'Content-Type': 'text/plain' },
    body: JSON.stringify({ queries, sortBy: 'timestamp', sortOrder: 'desc', future: false, offset: 0, size: 60, duration_min: 16, duration_max: 900 }) });
  const j = await r.json();
  if (j.err) throw new Error(String(j.err));
  for (const v of j.result.results) {
    if (!videoPasst(v, JETZT)) continue;
    const text = `${v.title} ${v.topic} ${v.description || ''}`, istSport = sport || /sport/i.test(v.topic);
    const id = kennung(v.channel + v.title + v.duration);
    if (videos.has(id)) continue;
    videos.set(id, { id, t: klartext(v.title), th: klartext(v.topic), x: kurz(klartext(v.description)), q: v.channel, z: v.timestamp * 1000, d: v.duration,
      v: v.url_video, ...(/^https:/.test(v.url_video_low || '') && { vk: v.url_video_low }), ...(/^https?:/.test(v.url_website || '') && { u: v.url_website }),
      l: landAus(text) || (/DW|ARTE/i.test(v.channel) || /Weltspiegel|Europamagazin/.test(v.topic) ? 'welt' : 'deutschland'), ...(istSport ? { sport: 1 } : themenAus(text).length && { k: themenAus(text) }) });
  }
}
const vfehler = [];
const frage = (q, sport) => async () => { try { await mediathek(q, sport); } catch (e) { vfehler.push(`${q[0].query}: ${e.message}`); } };
await parallel([
  ...VIDEO_THEMEN.map(t => frage([{ fields: ['topic'], query: t }])),
  ...VIDEO_SPORT.map(t => frage([{ fields: ['topic'], query: t }], true)),
  ...Object.values(VIDEO_SUCHE).flat().map(t => frage([{ fields: ['title', 'topic', 'description'], query: t }])),
], 3);
if (vfehler.length) for (const v of alt.videos) if (v.z > JETZT - TAG && !videos.has(v.id)) videos.set(v.id, v);

// ---- Übersetzen (Opus-MT, läuft im Sammler selbst, kein fremder Dienst) ----
// Russisch, Hindi, Koreanisch und Chinesisch gehen über Englisch nach Deutsch.
const alle = [...artikel.values()], zaehler = {};
const offen = [];
for (const a of alle) if (a.sp !== 'de') {
  const v = altNachId.get(a.id);
  if (v?.ot === a.t && (v.ox || '') === a.x) Object.assign(a, { ot: a.t, ox: a.x, t: v.t, x: v.x });
  else { a.weg = 1; offen.push(a); } // bleibt draußen, bis die Übersetzung geklappt hat
}
if (!process.argv.includes('--ohne-uebersetzung') && offen.length) {
  const { pipeline } = await import('@huggingface/transformers');
  const ende = JETZT + 25 * 6e4;
  // Übersetzt feld t/x aller Meldungen mit einem Modell; ruft bei Erfolg fertig(a, t, x)
  async function lauf(modell, liste, bis, fertig) {
    let mt;
    try { mt = await pipeline('translation', 'Xenova/' + modell, { dtype: 'q8' }); }
    catch (e) { console.log('Modell nicht verfügbar:', modell, e.message.slice(0, 120)); return; }
    const wandle = async s => {
      const aus = [];
      for (const satz of saetze(s)) {
        const w = (await mt(satz, { max_new_tokens: 160 }))[0].translation_text;
        if (entgleist(w, satz)) return '';
        aus.push(w);
      }
      return aus.join(' ');
    };
    for (const a of liste) {
      if (Date.now() > bis) { console.log('Zeit um bei', modell); break; } // Rest beim nächsten Lauf
      try { const [t, x] = a.en || [a.t, a.x], nt = await wandle(t); if (nt) fertig(a, nt, x ? await wandle(x) : ''); }
      catch (e) { console.log('Übersetzung fehlgeschlagen:', a.q, e.message); }
    }
    await mt.dispose();
  }
  const sprachen = Object.keys(Object.groupBy(offen, a => a.sp)).filter(s => s !== 'en');
  for (const [i, s] of sprachen.entries()) // höchstens 12 Minuten für alle Landessprachen zusammen
    await lauf(`opus-mt-${s}-en`, offen.filter(a => a.sp === s), Date.now() + Math.max(0, JETZT + 13 * 6e4 - Date.now()) / (sprachen.length - i), (a, t, x) => { a.en = [t, x]; });
  await lauf('opus-mt-en-de', offen.filter(a => a.en || a.sp === 'en').sort((a, b) => a.platz - b.platz), ende, (a, t, x) => {
    Object.assign(a, { ot: a.t, ox: a.x, t, x }); delete a.weg; zaehler[a.sp] = (zaehler[a.sp] || 0) + 1;
  });
}
for (const a of alle) { if (a.ra && a.sp !== 'de') a.r = rubrikAus(`${(a.en || [a.ot || ''])[0]} ${a.t} ${a.x}`); 
  if (a.l === 'china' || a.l === 'usa') {
    const k = new Set([...(a.k || []), ...(a.r === 'Sport' ? [] : themenAus(`${a.sp === 'en' ? `${a.ot || ''} ${a.ox || ''}` : (a.en || []).join(' ')} ${a.t} ${a.x}`))]);
    if (k.size > 1) k.delete('Technik');
    if (k.size) a.k = THEMEN.filter(t => k.has(t));
  }
  delete a.ra; delete a.en;
}

let wetterDaten = alt.wetter || null;
try { wetterDaten = await wetter(holen, JETZT); } catch (e) { console.log('Wetter nicht geladen:', e.message); }

let modelle = alt.modelle || {};
try { const m = neueste(await (await holen(KATALOG)).json(), JETZT); if (Object.keys(m).length) modelle = m; } catch (e) { console.log('Modellkatalog nicht geladen:', e.message); }

const fertig = gewichten(alle.filter(a => !a.weg), JETZT);
const kaputt = [...new Set(status.map(s => s.quelle))].filter(q => status.filter(s => s.quelle === q).every(s => s.fehler));
const aus = { stand: JETZT, artikel: fertig, videos: [...videos.values()].sort((a, b) => b.z - a.z),
  hinweise: Object.fromEntries(QUELLEN.filter(q => q.hinweis).map(q => [q.name, q.hinweis])), ausgefallen: kaputt, wetter: wetterDaten, modelle };

console.table(status);
console.log('KI-Modelle:', JSON.stringify(Object.fromEntries(Object.entries(modelle).map(([k, v]) => [k, v.map(m => m.n)]))));
console.log('Wetter, Tage:', wetterDaten?.tage.length ?? 0, 'davon Trend:', wetterDaten?.tage.filter(t => t.trend).length ?? 0);
console.log('Videofehler:', vfehler);
console.log('Meldungen je Land:', Object.fromEntries(Object.entries(Object.groupBy(fertig, a => a.l)).map(([k, v]) => [k, v.length])));
console.log('Bereich KI:', JSON.stringify(Object.fromEntries(['china', 'usa'].map(l => [l, Object.fromEntries(THEMEN.map(t => [t, fertig.filter(a => a.l === l && a.k?.includes(t)).length]))]))));
console.log('Videos je Land:', Object.fromEntries(Object.entries(Object.groupBy(aus.videos, a => a.l)).map(([k, v]) => [k, v.length])));
console.log('Neu übersetzt je Sprache:', JSON.stringify(zaehler), 'nicht geschafft:', alle.filter(a => a.weg).length, 'Dauer s:', Math.round((Date.now() - JETZT) / 1000));
if (fertig.length < 20) { console.error('Zu wenige Meldungen, Ausgabe wird nicht ersetzt.'); process.exit(1); }
if (PASSWORT) {
  await mkdir('aus', { recursive: true });
  await writeFile('aus/nachrichten.enc.json', JSON.stringify(await Tresor.zu(aus, PASSWORT)));
} else console.log('Kein Passwort gesetzt: nichts gespeichert.');
