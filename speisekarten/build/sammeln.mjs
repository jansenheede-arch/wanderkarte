// Liest wöchentlich die Speisekarten von den Internetseiten der Betriebe und schreibt aus/daten.json.
// Braucht Google Chrome, pdftotext/pdftoppm (poppler-utils) und tesseract mit deu+nld; auf GitHub richtet das der Workflow ein.
// Nur einzelne Betriebe prüfen: NUR=pizz node sammeln.mjs
import { chromium } from 'playwright-core';
import { execFile } from 'node:child_process'; import { promisify } from 'node:util';
import dns from 'node:dns/promises'; import fs from 'node:fs/promises'; import os from 'node:os'; import path from 'node:path';
import { holen, aufbereiten, kurz, MITTE, ARTEN } from './orte.mjs';
import { gerichte, pdfZeilen, nummeriert, reste, kartenLinks, vergleichen, erlaubt, taugt, emsland, abschrift, anzahl, preise, guete, ocrSieben } from './karte.mjs';

const lauf = promisify(execFile), HEUTE = new Date().toISOString().slice(0, 10), KENNUNG = 'SpeisekartenApp/1.0';
const TMP = await fs.mkdtemp(path.join(os.tmpdir(), 'karte-')), PARALLEL = 6, FRIST = 170e3, NUR = process.env.NUR && new RegExp(process.env.NUR, 'i');
const json = async f => JSON.parse(await fs.readFile(new URL(f, import.meta.url), 'utf8'));
const tage = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;

let alt = { orte: [] };
try { const r = process.env.ALTE_DATEN && await fetch(process.env.ALTE_DATEN); alt = r?.ok ? await r.json() : await json('../daten.json'); } catch { console.log('Keine früheren Daten'); }
alt.orte = alt.orte.filter(o => !o.nl); // ältere Stände enthalten noch niederländische Betriebe
const altNach = new Map(alt.orte.map(o => [o.id, o]));

const elemente = await holen(), zusatz = await json('zusatz.json'); // zusatz: Korrekturen je Betrieb (web, art, weg); web "" heißt: Adresse gehört nicht mehr dem Betrieb, karte false: Karte ist nicht verlässlich lesbar; name, str, tel, zeiten: berichtigte Angaben; emsland: Seite bei speisen.emsland.app, falls der Betrieb selbst keine Karte zeigt; neu: Betriebe, die in OpenStreetMap fehlen
let orte = elemente ? aufbereiten(elemente, zusatz) : alt.orte.map(({ karte, problem, ...o }) => o);
if (!orte.length) throw new Error('Keine Betriebe gefunden');
if (NUR) orte = orte.filter(o => NUR.test(o.name));

const browser = await chromium.launch({ channel: process.env.CHROME ? undefined : 'chrome', executablePath: process.env.CHROME, args: ['--no-sandbox', '--disable-features=HttpsFirstBalancedModeAutoEnable,HttpsFirstModeV2,HttpsUpgrades'] });
const ua = (await (await browser.newPage()).evaluate(() => navigator.userAgent)).replace('Headless', '') + ' ' + KENNUNG;

const PROBE = !!process.env.PROBE, roh = []; // Probelauf: Rohtexte zum Nachbessern der Auswertung mitschreiben
const robots = new Map();
async function darf(url) {
  const u = new URL(url);
  if (!robots.has(u.origin)) robots.set(u.origin, fetch(u.origin + '/robots.txt', { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(10e3) }).then(r => r.ok && /text\/plain/.test(r.headers.get('content-type') || '') ? r.text() : '').catch(() => ''));
  return erlaubt(await robots.get(u.origin), u.pathname + u.search);
}

// Läuft in der Seite: Textzeilen mit Schriftgröße, Links und große Bilder
function auslesen() {
  const zeilen = [], WEG = 'script,style,noscript,template,nav,footer,select,option,svg,[id*=cookie i],[class*=cookie i],[id*=consent i],[class*=consent i]';
  let akt = null, vor = false;
  const ende = () => { if (akt && akt.t.trim()) { akt.t = akt.t.replace(/\s+/g, ' ').trim(); if (vor) akt.a = true; zeilen.push(akt); vor = false; } akt = null; };
  const geh = (n, inTr) => {
    if (n.nodeType === 3) {
      const t = n.data; if (!t.trim()) { if (akt) akt.t += ' '; return; }
      if (!akt) { const s = getComputedStyle(n.parentElement); akt = { t: '', g: Math.round(parseFloat(s.fontSize)) || 0, ...(+s.fontWeight >= 600 ? { f: 1 } : {}), ...(n.parentElement.closest('h1,h2,h3,h4,h5,h6') ? { h: 1 } : {}) }; }
      akt.t += t; return;
    }
    if (n.nodeType !== 1 || n.matches(WEG)) return;
    if (n.tagName === 'BR') { ende(); return; }
    const d = getComputedStyle(n).display, block = !/^(inline|contents)/.test(d) && !(inTr && /^(TD|TH)$/.test(n.tagName));
    const tr = n.tagName === 'TR' && !n.querySelector('br,p,div,h1,h2,h3,h4,h5,h6');
    if (block || tr) { ende(); if (/^(P|H\d|TABLE|SECTION|ARTICLE|UL|LI)$/.test(n.tagName)) vor = true; }
    else if (inTr && akt) akt.t += ' ';
    for (const k of (n.shadowRoot || n).childNodes) geh(k, tr || inTr);
    if (block || tr) ende();
  };
  if (document.body) geh(document.body, false); ende();
  return {
    zeilen: zeilen.slice(0, 6000),
    links: [...document.querySelectorAll('a[href],iframe[src],embed[src],object[data]')].map(a => ({ href: a.href || a.src || a.data, t: ((a.textContent || '') + ' ' + (a.title || '') + ' ' + (a.getAttribute('aria-label') || '')).trim().slice(0, 120) })).filter(l => typeof l.href === 'string'),
    bilder: [...document.images].filter(i => i.naturalWidth >= 600 && i.naturalHeight >= 500).map(i => ({ url: i.currentSrc || i.src, t: (i.alt || '') + ' ' + (i.src || ''), hoch: i.naturalHeight > i.naturalWidth })).slice(0, 40),
  };
}

async function laden(url, typ) {
  const r = await fetch(url, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(40e3) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const b = Buffer.from(await r.arrayBuffer()); if (b.length > 40e6) throw new Error('zu groß');
  const f = path.join(TMP, crypto.randomUUID() + (typ || '')); await fs.writeFile(f, b);
  return { f, b, geaendert: r.headers.get('last-modified') };
}
let ocrBelegt = Promise.resolve();
const schlange = fn => { const p = ocrBelegt.then(fn, fn); ocrBelegt = p.catch(() => {}); return p; };
async function ocr(f) {
  // Kleine Bilder vergrößern, sonst verliert tesseract Ziffern
  await lauf('convert', [f + '[0]', '-colorspace', 'Gray', '-resize', '2400x2400<', '-density', '200', f + '.gross.png'], { timeout: 60e3 }).then(() => { f += '.gross.png'; }, () => {});
  // TSV mit Positionen wäre genauer, die Spalten-Erkennung von tesseract (psm 4) genügt hier
  const { stdout } = await schlange(() => lauf('tesseract', [f, '-', '-l', 'deu+nld', '--psm', '4', '-c', 'preserve_interword_spaces=1'], { timeout: 60e3, maxBuffer: 2e7 }));
  return stdout;
}
async function pdf(url) {
  const { f, b, geaendert } = await laden(url, '.pdf');
  if (b.subarray(0, 1024).indexOf('%PDF') < 0) throw new Error('keine PDF');
  const info = (await lauf('pdfinfo', ['-isodates', f]).catch(() => ({ stdout: '' }))).stdout;
  const datum = info.match(/ModDate:\s*(\d{4}-\d\d-\d\d)/)?.[1] || info.match(/CreationDate:\s*(\d{4}-\d\d-\d\d)/)?.[1] || (geaendert ? new Date(geaendert).toISOString().slice(0, 10) : '');
  let text = (await lauf('pdftotext', ['-layout', '-l', '40', f, '-'], { maxBuffer: 2e7 })).stdout, perBild = false;
  if (text.replace(/\s/g, '').length < 150) {
    perBild = true; text = ''; const p = f + '-s'; await lauf('pdftoppm', ['-r', '200', '-l', '8', '-png', f, p], { timeout: 90e3 });
    for (const s of (await fs.readdir(TMP)).filter(x => x.startsWith(path.basename(p))).sort()) text += await ocr(path.join(TMP, s)) + '\f';
  }
  // Einmal in Spalten getrennt, einmal in Lesereihenfolge: es zählt, was mehr Gerichte ergibt
  if (PROBE) roh.push({ url, text });
  const num = !perBild && nummeriert(text); let g = num || gerichte(pdfZeilen(text));
  if (!perBild && !num) { const g2 = gerichte((await lauf('pdftotext', ['-l', '40', f, '-'], { maxBuffer: 2e7 })).stdout.split('\n').map(t => ({ t }))); if (guete(g2) > guete(g) * 1.15) g = g2; }
  else g = ocrSieben(g);
  return { g, datum, ocr: perBild };
}

async function lesen(o, startUrl, frist) {
  const ctx = await browser.newContext({ userAgent: ua, locale: 'de-DE', viewport: { width: 1280, height: 1600 } });
  const seite = await ctx.newPage(); seite.setDefaultTimeout(20e3);
  await seite.route('**/*', r => /^(media|font)$/.test(r.request().resourceType()) || /googletagmanager|google-analytics|doubleclick|facebook\.net/.test(r.request().url()) ? r.abort() : r.continue());
  const besucht = new Set(), funde = [], bilder = new Map(); let fehler = '', gesperrt = false, geladen = 0;
  const norm = u => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  const fremd = /\/(en|nl|fr|pl|ru)(\/|$)/;
  const liste = [{ url: startUrl, w: 99, pdf: /\.pdf($|\?)/i.test(startUrl), bild: /\.(jpe?g|png|webp)$/i.test(startUrl) }];
  try {
    while (liste.length && besucht.size < 16 && Date.now() < frist) {
      liste.sort((a, b) => b.w - a.w); const z = liste.shift();
      if (besucht.has(norm(z.url)) || z.w < 4 && funde.length) continue;
      besucht.add(norm(z.url));
      if (!await darf(z.url)) { gesperrt = true; if (PROBE) console.log('   · robots', z.url.slice(0, 150)); continue; }
      try {
        if (z.pdf) { const r = await pdf(z.url); geladen++; if (taugt(r.g)) funde.push({ url: z.url, w: Math.min(z.w, 20), ...r }); continue; }
        if (z.bild) { bilder.set(z.url, 9); geladen++; continue; }
        const antwort = await seite.goto(z.url, { waitUntil: 'domcontentloaded', timeout: 30e3 });
        if (antwort && antwort.status() >= 400) throw new Error('HTTP ' + antwort.status());
        await seite.waitForLoadState('networkidle', { timeout: 6e3 }).catch(() => {});
        await seite.evaluate(async () => { for (let y = 0; y < Math.min(document.body.scrollHeight, 25000); y += 1500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } }).catch(() => {});
        geladen++;
        for (const rahmen of seite.frames()) {
          const haupt = rahmen === seite.mainFrame(); if (!haupt && /google|facebook|youtube|cookie|consent|recaptcha/.test(rahmen.url())) continue;
          const d = await rahmen.evaluate(auslesen).catch(() => null); if (!d) continue;
          // Aufgegebene Domains landen oft bei Glücksspiel oder Domainhändlern
          if (z.w === 99 && haupt && (d.zeilen.map(x => x.t).join(' ').match(/casino|sportwetten|krypto|freispiele|domain (kaufen|for sale)|domein te koop/gi) || []).length > 3) return { funde: [], fehler: 'uebernommen' };
          const g = gerichte(d.zeilen);
          if (PROBE) roh.push({ url: z.url, o: o.id, w: z.w, ...(preise(d.zeilen.map(x => x.t).join(' \n ')).p.length > 2 ? { zeilen: d.zeilen } : { l: d.links.map(l => l.href + ' ' + l.t.slice(0, 30)).slice(0, 60), b: d.bilder.map(b => b.url).slice(0, 12), n: d.zeilen.length }) });
          if (taugt(g)) funde.push({ url: z.url, w: z.w, g });
          const tief = z.w === 99 ? 0 : 1;
          for (const l of kartenLinks(d.links, rahmen.url().startsWith('http') ? rahmen.url() : z.url)) if (!besucht.has(norm(l.url)) && !fremd.test(new URL(l.url).pathname) && (l.w >= 6 || !tief) && !(tief > 1)) liste.push(l);
          for (const b of d.bilder) { const s = decodeURI2(b.t).toLowerCase(); const w = /karte|menu|menü|kaart|speise|preis|prijs|flyer/.test(s) ? 8 : z.w >= 6 && z.w < 99 && b.hoch ? 4 : 0; if (w && b.url.startsWith('http')) bilder.set(b.url, Math.max(w, bilder.get(b.url) || 0)); }
        }
      } catch (e) { if (PROBE && z.w > 5) console.log('   ·', z.url.slice(0, 150), String(e.message).split('\n')[0].slice(0, 90)); if (z.w === 99) fehler = String(e.message).split('\n')[0].slice(0, 120); }
      await new Promise(r => setTimeout(r, 700));           // die kleinen Seiten nicht überrennen
    }
    // Gibt es keine lesbare Karte, werden fotografierte Karten per Texterkennung gelesen
    if (!funde.length) {
      const teile = [], quellen = [], namen = new Set();
      for (const [url] of [...bilder].sort((a, b) => b[1] - a[1]).slice(0, 12)) {
        const n = url.split('?')[0].replace(/-\d+x\d+(?=\.\w+$)|-scaled/g, ''); if (namen.has(n) || Date.now() > frist || !await darf(url)) continue; namen.add(n);
        try { const { f } = await laden(url), t = await ocr(f); if (PROBE) roh.push({ url, text: t, bild: 1 }); const g = ocrSieben(gerichte(pdfZeilen(t))); if (anzahl(g) >= 2) { teile.push(...g); quellen.push(url); } } catch {}
      }
      if (anzahl(teile) >= 8 && taugt(teile)) funde.push({ url: quellen[0], w: 1, g: teile, ocr: true });
    }
  } finally { await ctx.close(); }
  return { funde, fehler: geladen ? '' : gesperrt ? 'robots' : fehler || 'leer' };
}
const decodeURI2 = s => { try { return decodeURIComponent(s); } catch { return s; } };

/** Mehrere Quellen eines Betriebs zusammenführen; dieselbe Karte ein zweites Mal (PDF und Seite) zählt nicht. */
function vereinen(funde) {
  // Uralte Dateien sagen nichts mehr über Preise; die Startseite zählt nur, wenn es keine richtige Karte gibt
  funde = funde.filter(f => !f.datum || tage(f.datum, HEUTE) < 5 * 365);
  if (funde.some(f => f.w < 99 && f.w >= 6 && anzahl(f.g) >= 10)) funde = funde.filter(f => f.w < 99);
  if (funde.some(f => !f.datum || tage(f.datum, HEUTE) < 2 * 365)) funde = funde.filter(f => !f.datum || tage(f.datum, HEUTE) < 3 * 365);
  funde.sort((a, b) => (a.ocr || 0) - (b.ocr || 0) || (b.datum || '9').localeCompare(a.datum || '9') || anzahl(b.g) - anzahl(a.g));
  const da = new Set(), gruppen = [], quellen = [];
  for (const f of funde) {
    const namen = f.g.flatMap(g => g.gerichte.map(x => kurz(x.n))), doppelt = namen.filter(n => da.has(n)).length;
    if (doppelt > namen.length * .35) continue;
    for (const g of f.g) { const neu = g.gerichte.filter(x => !da.has(kurz(x.n) + x.p)); if (neu.length) gruppen.push({ name: g.name, gerichte: neu }); }
    namen.forEach(n => da.add(n)); quellen.push(f);
  }
  return { gruppen, quellen };
}

// Betriebe ohne Internetadresse in OpenStreetMap: naheliegende Domains ausprobieren und am Ort überprüfen
const umlaut = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f'’`´".]/g, '');
async function suchen(o) {
  if (!o.ort || /mcdonald|subway|^imbiss$|^eisdiele$/i.test(o.name)) return '';
  const w = umlaut(o.name).replace(/&/g, ' ').split(/[^a-z0-9]+/).filter(Boolean), ort = umlaut(o.ort.replace(/\(.*/, '')).split(/[^a-z0-9]+/).filter(Boolean);
  const kern = w.filter(x => !/^(restaurant|gaststaette|hotel|gasthof|pizzeria|cafetaria|snackbar|eiscafe|cafe|imbiss|zur|zum|de|het|der|die|t)$/.test(x)), namen = new Set([w.join('-'), w.join('')]);
  if (kern.length && kern.join('').length >= 4) { namen.add(kern.join('-')); namen.add(kern.join('')); if (/restaurant|taverna|steak/i.test(o.name) || /Griech|Ital|Asiat/.test(o.art)) namen.add('restaurant-' + kern.join('-')); if (/Ital/.test(o.art)) namen.add('pizzeria-' + kern.join('-')); }
  const end = '.de', kand = new Set();
  for (const n of namen) { if (!w.join('').includes(ort.join(''))) { kand.add(n + '-' + ort.join('-') + end); kand.add(n.replace(/-/g, '') + ort.join('') + end); } if (n.length >= 6) kand.add(n + end); }
  for (const h of [...kand].slice(0, 14)) {
    if (!await dns.lookup(h).catch(() => null)) continue;
    for (const basis of ['https://' + h, 'https://www.' + h, 'http://' + h]) try {
      if (!await darf(basis + '/')) break;
      const r = await fetch(basis + '/', { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(15e3) }); if (!r.ok) continue;
      let t = await r.text(); if (/domain.{0,40}(kaufen|for sale|te koop|geparkt|parking)|sedoparking/i.test(t)) break;
      for (const m of [...t.matchAll(/href=["']([^"']*(?:impressum|kontakt|contact)[^"']*)["']/gi)].slice(0, 2)) t += await fetch(new URL(m[1], r.url), { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(10e3) }).then(x => x.text()).catch(() => '');
      const flach = kurz(t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ')), ziffern = o.tel.replace(/\D/g, '').slice(-6);
      const passt = flach.includes(kurz(o.ort.replace(/\(.*/, ''))) && (o.str && flach.includes(kurz(o.str)) || o.plz && flach.includes(kurz(o.plz)) || ziffern.length === 6 && t.replace(/\D/g, '').includes(ziffern) || !o.str && !o.plz && h.includes(ort[0]));
      if (passt) { console.log('  gefunden:', o.name, o.ort, basis); return r.url; }
      break;
    } catch {}
  }
  return '';
}

// Ersatz ohne eigene Karte des Betriebs: speisen.emsland.app; stehen dort nur Fotos, gilt deren Abschrift, bis sich die Seite ändert
async function ersatz(o, seite, v) {
  const url = 'https://speisen.emsland.app/restaurant/' + seite; if (!await darf(url)) return '';
  const r = await fetch(url, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(30e3) }); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
  let k = emsland(await r.text()), foto = false; const web = k.datum;
  if (anzahl(k.gruppen) < 10) { const t = await fs.readFile(new URL(`karten/${seite}.txt`, import.meta.url), 'utf8').catch(() => ''); if (!t) return ''; const a = abschrift(t); foto = true; k = { gruppen: a.gruppen, datum: a.stand || a.seite }; if (web > a.seite) console.log(`  NEUE FOTOS: ${url} (${web}) – karten/${seite}.txt neu abschreiben`); }
  vergleichen(k.gruppen, v?.karte?.gruppen, HEUTE);
  o.karte = { geprueft: HEUTE, quellen: [url], gruppen: k.gruppen, fremd: 'speisen.emsland.app', ...(k.datum ? { datum: k.datum } : {}), ...(foto ? { foto: true } : {}) };
  delete o.problem; return `${anzahl(k.gruppen)} Gerichte${foto ? ' (Abschrift)' : ''}, Stand ${k.datum}  ${url}`;
}

const start = Date.now(), warte = [...orte]; let fertig = 0;
async function arbeiter() {
  for (let o; (o = warte.shift());) {
    const v = altNach.get(o.id); let meldung = '';
    try {
      if (!o.web && v?.webGefunden) { o.web = v.web; o.webGefunden = true; }
      if (!o.web && zusatz[o.id]?.web !== '' && (!v || !v.gesucht || tage(v.gesucht, HEUTE) >= 28)) { o.web = await suchen(o); if (o.web) o.webGefunden = true; else o.gesucht = HEUTE; } else if (!o.web && v?.gesucht) o.gesucht = v.gesucht;
      if (o.web && zusatz[o.id]?.karte === false) { o.problem = 'keine Preise'; meldung = '– nicht verlässlich lesbar ' + o.web; }
      else if (o.web && !/facebook\.com|instagram\.com|mcdonalds|dominos\.|subway\./.test(o.web)) {
        let r = await lesen(o, o.web, Date.now() + FRIST);
        if (!r.funde.length && !r.fehler && new URL(o.web).pathname.length > 1 && !/\.pdf/i.test(o.web)) r = await lesen(o, new URL('/', o.web).href, Date.now() + FRIST);
        else if (r.fehler && !/robots|uebernommen/.test(r.fehler)) { const u = new URL(o.web); if (u.pathname.length > 1) r = await lesen(o, u.origin + '/', Date.now() + FRIST); else if (u.protocol === 'http:') { u.protocol = 'https:'; r = await lesen(o, u.href, Date.now() + FRIST); } }
        if (r.fehler === 'uebernommen') o.web = '';
        const { gruppen, quellen } = vereinen(r.funde), n = anzahl(gruppen), vorher = v?.karte ? anzahl(v.karte.gruppen) : 0;
        if (n && !(n < vorher * .4 && tage(v.karte.geprueft, HEUTE) < 21)) {
          reste(gruppen); const geaendert = vergleichen(gruppen, v?.karte?.gruppen, HEUTE), daten = quellen.map(q => q.datum).filter(Boolean).sort();
          o.karte = { geprueft: HEUTE, quellen: quellen.map(q => q.url), gruppen };
          if (daten.length) o.karte.datum = daten[0]; if (quellen.some(q => q.ocr)) o.karte.ocr = true;
          meldung = `${n} Gerichte${geaendert ? `, ${geaendert} Preise geändert` : ''}  ${o.karte.quellen.join(' ')}`;
        } else { o.problem = n ? 'unvollstaendig' : r.fehler === 'robots' ? 'gesperrt' : r.fehler ? 'nicht erreichbar' : 'keine Preise'; meldung = '– ' + (r.fehler || o.problem) + ' ' + o.web; }
      }
    } catch (e) { o.problem = 'nicht erreichbar'; meldung = '! ' + e.message.split('\n')[0]; }
    // Auch wenn der Betrieb selbst nur einen kleinen Teil zeigt
    if (zusatz[o.id]?.emsland) try { const eigen = o.karte, m = !eigen || anzahl(eigen.gruppen) < 40 ? await ersatz(o, zusatz[o.id].emsland, v) : ''; if (m && eigen && anzahl(o.karte.gruppen) < 3 * anzahl(eigen.gruppen)) o.karte = eigen; else if (m) { if (eigen) o.karte.teil = true; meldung = m; } } catch (e) { meldung += ' ! ' + e.message; }
    // Klappt es diesmal nicht, bleibt die letzte Karte mit ihrem alten Prüfdatum stehen, höchstens 60 Tage
    if (!o.karte && zusatz[o.id]?.karte !== false && v?.karte && tage(v.karte.geprueft, HEUTE) <= 60) o.karte = v.karte;
    delete o.geraten; if (meldung) console.log(`${++fertig} ${o.name} (${o.ort}): ${meldung}`);
  }
}
await Promise.all(Array.from({ length: PARALLEL }, arbeiter));
await browser.close(); await fs.rm(TMP, { recursive: true, force: true });

const mit = orte.filter(o => o.karte), frisch = mit.filter(o => o.karte.geprueft === HEUTE).length;
console.log(`\n${orte.length} Betriebe, ${orte.filter(o => o.web).length} mit Website, ${mit.length} mit Karte (${frisch} heute geprüft), ${mit.reduce((s, o) => s + anzahl(o.karte.gruppen), 0)} Gerichte, ${Math.round((Date.now() - start) / 6e4)} min`);
// Bricht das Netz weg, darf ein leerer Lauf den guten Stand nicht überschreiben
const altMit = alt.orte.filter(o => o.karte).length;
if (!NUR && frisch < altMit * .5) throw new Error(`Nur ${frisch} von ${altMit} Karten gelesen – Daten bleiben unverändert`);
await fs.mkdir(new URL('aus/', import.meta.url), { recursive: true });
await fs.writeFile(new URL('aus/daten.json', import.meta.url), JSON.stringify({ stand: new Date().toISOString(), mitte: MITTE, arten: ARTEN, orte }));
if (PROBE) {
  const { brotliCompressSync } = await import('node:zlib');
  for (const [n, d] of [['DATEN', { orte }], ['ROH', roh]]) { const b = brotliCompressSync(JSON.stringify(d)).toString('base64'); console.log(`${n} ${b.length}`); for (let i = 0; i < b.length; i += 8000) console.log(`${n}: ${b.slice(i, i + 8000)}`); }
}
