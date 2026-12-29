// Entwicklungshilfe: Zeigt, wie Angebotsseiten aufgebaut sind (JSON-Antworten, eingebettete Daten, Kacheln). ZIELE=name,name node erkunden.mjs
import { chromium } from 'playwright-core'; import { brotliCompressSync } from 'node:zlib';
import { erlaubt } from '../../speisekarten/build/karte.mjs';
const ZIELE = {
  lidl: ['https://www.lidl.de/c/online-prospekte/s10005610', 'aktionsprospekt'], edeka: ['https://www.edeka.de/angebote', 'angebote'], netto: ['https://www.netto-online.de/filialangebote'], kaufland: ['https://filiale.kaufland.de/angebote/uebersicht.html'],
  marktkauf: ['https://www.marktkauf.de/angebote', 'angebote'], rossmann: ['https://www.rossmann.de/de/angebote'], kk: ['https://www.klaas-und-kock.de/', 'angebot'], markant: ['https://www.nah-und-frisch.de/', 'angebot'], hoffmann: ['https://www.getraenke-hoffmann.de/angebote', 'angebot'],
  jumbo: ['https://www.jumbo.com/aanbiedingen'], ah: ['https://www.ah.nl/bonus'], plus: ['https://www.plus.nl/aanbiedingen'], poiesz: ['https://www.poiesz-supermarkten.nl/aanbiedingen'], 'aldi-nl': ['https://www.aldi.nl/aanbiedingen.html'], 'lidl-nl': ['https://www.lidl.nl/c/aanbiedingen/a10008785', 'aanbiedingen'],
  'spar-nl': ['https://www.spar.nl/aanbiedingen'], nettorama: ['https://www.nettorama.nl/aanbiedingen'], coop: ['https://www.coop.nl/aanbiedingen'], kruidvat: ['https://www.kruidvat.nl/aanbiedingen'], trekpleister: ['https://www.trekpleister.nl/aanbiedingen'], etos: ['https://www.etos.nl/aanbiedingen'],
};
const nur = process.env.ZIELE?.split(','), aus = {}, b = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
const ua = (await (await b.newPage()).evaluate(() => navigator.userAgent)).replace('Headless', '') + ' AngeboteApp/1.0';
const PREIS = /\d+[.,]\d\d|"price/i;
async function seite(name, url, folge) {
  const r = aus[name] = { url, json: [], schritte: [] }, ctx = await b.newContext({ userAgent: ua, locale: /\.nl|\.com/.test(url) ? 'nl-NL' : 'de-DE', viewport: { width: 1280, height: 1400 } }), p = await ctx.newPage();
  p.on('response', async a => { try { if (!/json/.test(a.headers()['content-type'] || '')) return; const t = await a.text(); if (t.length > 1500 && PREIS.test(t)) { const i = Math.max(0, t.search(/"[a-z]*price/i) - 1500); r.json.push({ u: a.url().slice(0, 400), m: a.request().method(), l: t.length, kopf: t.slice(0, 700), t: t.slice(i, i + 4000) }); } } catch {} });
  try {
    for (let n = 0; n < (folge ? 2 : 1); n++) {
      const rb = await fetch(new URL('/robots.txt', url), { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(1e4) }).then(x => x.ok ? x.text() : '').catch(() => ''); const u = new URL(url);
      if (!erlaubt(rb, u.pathname + u.search)) { r.schritte.push({ url, robots: 'gesperrt' }); break; }
      const a = await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 35e3 }); await p.waitForLoadState('networkidle', { timeout: 8e3 }).catch(() => {});
      await p.evaluate(async () => { for (let y = 0; y < 9000; y += 1000) { scrollTo(0, y); await new Promise(r => setTimeout(r, 150)); } });
      const d = await p.evaluate(() => {
        const t = document.body.innerText, preis = /^\s*(€\s*)?\d+[.,]\s?(\d\d|-)\s*\*?\s*€?\s*$/, el = [...document.querySelectorAll('body *')].filter(e => e.children.length < 3 && preis.test(e.textContent)).slice(0, 400), kacheln = [];
        for (const i of [0, Math.floor(el.length / 2), el.length - 1]) { let k = el[i]; if (!k) continue; while (k.parentElement && k.innerText.length < 60 && k.parentElement !== document.body) k = k.parentElement; k = k.cloneNode(true); k.querySelectorAll('svg,picture,img,script,style').forEach(x => x.remove()); kacheln.push(k.outerHTML.replace(/\s+/g, ' ').slice(0, 2500)); }
        return { titel: document.title, text: t.slice(0, 2500), preise: el.length, kacheln, links: [...document.links].map(a => a.href + ' ' + a.innerText.trim().slice(0, 40).replace(/\s+/g, ' ')).filter(x => /angebot|prospekt|aanbied|folder|bonus|markt|filial/i.test(x)).slice(0, 40), skripte: [...document.scripts].filter(s => !s.src && s.textContent.length > 5000).map(s => ({ id: s.id, type: s.type, l: s.textContent.length, a: s.textContent.slice(0, 200), t: (i => i < 0 ? '' : s.textContent.slice(Math.max(0, i - 800), i + 1500))(s.textContent.search(/price/i)) })).slice(0, 6) };
      });
      r.schritte.push({ url: p.url(), status: a?.status(), ...d });
      const w = folge && d.links.find(x => x.split(' ')[0] !== p.url() && x.toLowerCase().includes(folge)); if (!w) break; url = w.split(' ')[0];
    }
  } catch (e) { r.fehler = e.message.split('\n')[0]; }
  console.log(name, r.fehler || '', r.schritte.map(s => `${s.status || s.robots} ${s.preise} ${s.url}`).join(' | '), 'json', r.json.length); await ctx.close();
}
const l = Object.entries(ZIELE).filter(([k]) => !nur || nur.includes(k)); await Promise.all([0, 1, 2, 3].map(async () => { for (let z; (z = l.shift());) await Promise.race([seite(z[0], ...z[1]), new Promise(r => setTimeout(r, 12e4))]); }));
const z = brotliCompressSync(JSON.stringify(aus)).toString('base64'); for (let i = 0; i < z.length; i += 8000) console.log('ERK: ' + z.slice(i, i + 8000)); process.exit(0);
