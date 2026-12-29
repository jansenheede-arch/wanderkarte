// Entwicklungshilfe: gibt Rohdaten der Händlerseiten ins Protokoll, um die Leser daran zu entwickeln.
import { brotliCompressSync } from 'node:zlib'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import { chromium } from 'playwright-core';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 AngeboteApp/1.0', aus = {};
const hol = async u => { const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(4e4) }); console.log(r.status, u.slice(0, 150)); return r; };
const skript = (h, re) => h.match(re)?.[1] || h.slice(0, 3000);
const t = async (n, f) => { try { aus[n] = await f(); console.log(n, aus[n]?.length); } catch (e) { console.log(n, e.message); } };
await Promise.all([
  t('kaufland', async () => { const h = await (await hol('https://filiale.kaufland.de/angebote/uebersicht.html')).text(); const i = h.indexOf('"component":"OfferTemplate"'); return h.slice(i - 100, i + 400000); }),
  t('jumbo', async () => skript(await (await hol('https://www.jumbo.com/aanbiedingen/nu')).text(), /__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)),
  t('poiesz', async () => skript(await (await hol('https://webwinkel.poiesz-supermarkten.nl/aanbiedingen')).text(), /__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)),
  t('aldi-nl', async () => { const h = await (await hol('https://www.aldi.nl/aanbiedingen.html')).text(); return h.slice(h.indexOf('__NEXT_DATA__') - 20, h.indexOf('__NEXT_DATA__') + 450000); }),
  t('lidl-nl', async () => { const h = await (await hol('https://www.lidl.nl/c/aanbiedingen/a10008785')).text(); const i = h.search(/data-grid-data|product-grid-box/); return h.slice(Math.max(0, i - 1500), i + 60000) + '\n§§LINKS ' + [...h.matchAll(/href="([^"]*\/c\/[^"]*)"/g)].map(m => m[1]).join(' '); }),
  t('lidl', async () => { const f = (await (await hol('https://endpoints.leaflets.schwarz/v4/flyer?flyer_identifier=aktionsprospekt-28-12-2026-02-01-2027-831cf5&region_id=0&region_code=0')).json()).flyer; const s = JSON.stringify(f); const pdf = f.hiResPdfUrl || f.pdfUrl; let text = '';
    if (pdf) { fs.writeFileSync('/tmp/l.pdf', Buffer.from(await (await hol(pdf)).arrayBuffer())); text = execFileSync('pdftotext', ['-l', '14', '-layout', '/tmp/l.pdf', '-'], { maxBuffer: 5e7 }).toString() + '\n§§BBOX ' + execFileSync('pdftotext', ['-f', '2', '-l', '3', '-bbox-layout', '/tmp/l.pdf', '-'], { maxBuffer: 5e7 }).toString(); }
    return JSON.stringify({ schluessel: Object.keys(f), pdf, regionen: JSON.stringify(f.regions || '').slice(0, 1500), n: Object.keys(f.products || {}).length, namen: Object.values(f.products || {}).map(x => x.title + ' ' + x.price).slice(0, 80), seite: JSON.stringify(f.pages?.[2]).slice(0, 2500), text }); }),
  t('plus', async () => { const b = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] }), p = await b.newPage(); const a = p.waitForResponse(r => /GetPromotionList/.test(r.url()), { timeout: 5e4 }); p.goto('https://www.plus.nl/aanbiedingen').catch(() => {}); const x = await (await a).text(); await b.close(); return x; }),
]);
const z = brotliCompressSync(JSON.stringify(aus)).toString('base64'); for (let i = 0; i < z.length; i += 8000) console.log('ERK: ' + z.slice(i, i + 8000));
