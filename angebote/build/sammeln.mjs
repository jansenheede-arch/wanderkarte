// Liest täglich die Angebote von den Seiten der Händler und schreibt aus/daten.json.
// Braucht Google Chrome und pdftotext (poppler-utils). Lidl sendet sehr große Kopfdaten, daher --max-http-header-size.
// Einzelne Ketten: NUR=lidl,combi node --max-http-header-size=262144 sammeln.mjs
// Händler, die Programme abweisen (EDEKA, Netto, Marktkauf, Albert Heijn …), werden nicht gelesen; die App verlinkt dort die Angebotsseite.
import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import fs from 'node:fs/promises'; import os from 'node:os'; import path from 'node:path';
import { holen, ordnen, KETTEN, MITTE } from './maerkte.mjs'; import { erlaubt } from '../../speisekarten/build/karte.mjs'; import * as L from './lesen.mjs';
const lauf = promisify(execFile), KENNUNG = 'AngeboteApp/1.0', UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 ' + KENNUNG;
const tag = n => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }), HEUTE = tag(0), NUR = process.env.NUR?.split(','), warte = ms => new Promise(r => setTimeout(r, ms));

const robots = new Map();
async function hol(url, art = 'text') {
  const u = new URL(url);
  if (!robots.has(u.origin)) robots.set(u.origin, fetch(u.origin + '/robots.txt', { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15e3) }).then(r => r.ok && /text\/plain/.test(r.headers.get('content-type') || '') ? r.text() : '').catch(() => ''));
  if (!erlaubt(await robots.get(u.origin), u.pathname + u.search)) throw new Error('robots.txt verbietet ' + url);
  for (let i = 0; ; i++) try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': /\.(nl|com)$/.test(u.hostname) ? 'nl' : 'de' }, signal: AbortSignal.timeout(45e3) });
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status} ${url}`), { fest: r.status < 500 });
    return art === 'pdf' ? Buffer.from(await r.arrayBuffer()) : art === 'json' ? await r.json() : await r.text();
  } catch (e) { if (e.fest || i) throw e; await warte(5e3); }
}
const LESEN = {
  aldi: async () => [...L.aldi(await hol('https://www.aldi-nord.de/angebote.html'), 'https://www.aldi-nord.de/produkt/'), ...L.aldi(await hol('https://www.aldi-nord.de/angebote-vorschau.html'), 'https://www.aldi-nord.de/produkt/')],
  'aldi-nl': async () => L.aldi(await hol('https://www.aldi.nl/aanbiedingen.html'), ''),
  kaufland: async () => L.kaufland(await hol('https://filiale.kaufland.de/angebote/uebersicht.html')),
  jumbo: async () => L.jumbo(await hol('https://www.jumbo.com/aanbiedingen/nu')), poiesz: async () => L.poiesz(await hol('https://webwinkel.poiesz-supermarkten.nl/aanbiedingen')), 'lidl-nl': async () => L.lidlNl(await hol('https://www.lidl.nl/c/aanbiedingen/a10008785')),
  async lidl() {
    const h = await hol('https://www.lidl.de/c/online-prospekte/s10005610'), aus = [], tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'lidl-'));
    for (const id of [...new Set([...h.matchAll(/\/l\/prospekte\/(aktionsprospekt-[a-z0-9-]+)/g)].map(m => m[1]))].slice(0, 5)) try {
      const f = (await hol(`https://endpoints.leaflets.schwarz/v4/flyer?flyer_identifier=${id}&region_id=0&region_code=0`, 'json')).flyer, von = f.offerStartDate?.slice(0, 10);
      if (von > tag(8)) continue;
      const datei = path.join(tmp, id + '.pdf'); await fs.writeFile(datei, await hol(f.pdfUrl || f.hiResPdfUrl, 'pdf'));
      const p = L.lidlPdf((await lauf('pdftotext', ['-bbox-layout', datei, '-'], { maxBuffer: 2e8 })).stdout, f), s = L.lidlShop(f), url = `https://www.lidl.de/l/prospekte/${id}/ar/0`;
      console.log('  ', id, p.length, 'aus der PDF,', s.length, 'mit Artikelseite'); aus.push(...p.map(a => ({ ...a, url })), ...s);
    } catch (e) { console.log('  ', id, e.message); }
    await fs.rm(tmp, { recursive: true, force: true }); return aus;
  },
  async combi() {
    // Warengruppen einzeln; Blättern (?page=) verbietet die robots.txt
    const start = await hol('https://www.combi.de/aktuelle_angebote_220060000.html'), aus = L.combi(start), wege = L.combiGruppen(start).filter(w => !/versand|tchibo|feuerwerk/.test(w)); let fehler = 0;
    for (const w of wege) { if (fehler > 15) break; await warte(500); try { aus.push(...L.combi(await hol('https://www.combi.de' + w))); } catch { fehler++; } }
    console.log('  ', wege.length, 'Warengruppen,', fehler, 'nicht lesbar'); return aus.filter(a => a.p <= a.alt * .95);
  },
  async plus() {
    await hol('https://www.plus.nl/robots.txt'); if (!erlaubt(await robots.get('https://www.plus.nl'), '/aanbiedingen')) throw new Error('robots.txt');
    const { chromium } = await import('playwright-core'), b = await chromium.launch({ channel: process.env.CHROME ? undefined : 'chrome', executablePath: process.env.CHROME, args: ['--no-sandbox'] });
    try { const p = await b.newPage(), a = p.waitForResponse(r => /GetPromotionList/.test(r.url()), { timeout: 6e4 }); a.catch(() => {}); await p.goto('https://www.plus.nl/aanbiedingen', { waitUntil: 'commit' }); return L.plus(await (await a).json()); } finally { await b.close(); }
  },
};
const SEITE = { aldi: 'https://www.aldi-nord.de/prospekte.html', lidl: 'https://www.lidl.de/c/online-prospekte/s10005610', netto: 'https://www.netto-online.de/filialangebote', combi: 'https://www.combi.de/angebote', kaufland: 'https://filiale.kaufland.de/angebote/uebersicht.html', marktkauf: 'https://www.marktkauf.de/', edeka: 'https://www.edeka.de/', markant: 'https://www.nahundfrisch.de/marktauswahl/', kk: 'https://www.klaas-und-kock.de/',
  rossmann: 'https://www.rossmann.de/de/angebote/prospekte', dm: 'https://www.dm.de/', hoffmann: 'https://www.getraenke-hoffmann.de/angebote', 'aldi-nl': 'https://www.aldi.nl/aanbiedingen.html', 'lidl-nl': 'https://www.lidl.nl/c/aanbiedingen/a10008785', jumbo: 'https://www.jumbo.com/aanbiedingen/nu', ah: 'https://www.ah.nl/bonus', plus: 'https://www.plus.nl/aanbiedingen', poiesz: 'https://webwinkel.poiesz-supermarkten.nl/aanbiedingen', 'spar-nl': 'https://www.spar.nl/aanbiedingen/', nettorama: 'https://www.nettorama.nl/', kruidvat: 'https://www.kruidvat.nl/', trekpleister: 'https://www.trekpleister.nl/', etos: 'https://www.etos.nl/', rewe: 'https://www.rewe.de/angebote/', penny: 'https://www.penny.de/angebote' };

let alt = null;
try { const r = process.env.ALTE_DATEN && await fetch(process.env.ALTE_DATEN); if (r?.ok) alt = await r.json(); } catch {}
const elemente = await holen(), maerkte = elemente ? ordnen(elemente) : alt?.maerkte; if (!maerkte?.length) throw new Error('Keine Märkte gefunden');
const da = new Set(maerkte.map(m => m.kette)), ketten = {}, angebote = [];
for (const k of Object.keys(KETTEN)) if (da.has(k)) ketten[k] = { name: KETTEN[k][0], prospekt: SEITE[k], ...(LESEN[k] ? { liest: true } : {}), ...(k === 'combi' ? { shop: true } : {}) };   // shop: Preise stammen aus dem Onlineshop
let gelesen = 0; const sollen = Object.keys(LESEN).filter(k => ketten[k] && (!NUR || NUR.includes(k)));
await Promise.all(sollen.map(async k => {
  let l = []; try { l = await LESEN[k](); } catch (e) { console.log(k, '!', e.message.split('\n')[0]); }
  const doppelt = new Set(); l = l.filter(a => (!a.bis || a.bis >= HEUTE) && (!a.von || a.von <= tag(8)) && !doppelt.has(a.n + a.b + a.p + (a.von || '')) && doppelt.add(a.n + a.b + a.p + (a.von || '')));
  if (l.length >= 3) { gelesen++; ketten[k].geprueft = HEUTE; }
  // Nicht lesbar: die letzten Angebote gelten weiter, bis sie ablaufen; ohne Enddatum höchstens drei Tage
  else if (alt?.ketten?.[k]?.geprueft) { l = alt.angebote.filter(a => a.k === k && (a.bis ? a.bis >= HEUTE : alt.ketten[k].geprueft >= tag(-3))); ketten[k].geprueft = alt.ketten[k].geprueft; }
  console.log(k, l.length, ketten[k].geprueft || 'nicht gelesen'); angebote.push(...l.map(a => ({ k, ...a })));
}));
console.log(`\n${maerkte.length} Märkte, ${gelesen} von ${sollen.length} Ketten gelesen, ${angebote.length} Angebote`);
if (gelesen < sollen.length / 3) throw new Error('Zu wenig gelesen – Daten bleiben unverändert');
await fs.mkdir(new URL('aus/', import.meta.url), { recursive: true });
const text = JSON.stringify({ stand: new Date().toISOString(), mitte: MITTE, ketten, maerkte, angebote }); await fs.writeFile(new URL('aus/daten.json', import.meta.url), text);
if (process.env.PROBE) { const { brotliCompressSync } = await import('node:zlib'), z = brotliCompressSync(text).toString('base64'); for (let i = 0; i < z.length; i += 8000) console.log('DATEN: ' + z.slice(i, i + 8000)); }
process.stdout.write("\n", () => process.exit(0));
