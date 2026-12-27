// Schreibt alle Sätze der App nach saetze.json (Eingabe für ton.py). Braucht Playwright mit Chromium.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), W = path.resolve(import.meta.dirname, '..');
const s = http.createServer((q, a) => { try { const f = path.join(W, new URL(q.url, 'http://x').pathname), d = fs.readFileSync(f); a.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' }); a.end(d); } catch { a.writeHead(404); a.end(); } }).listen(8199);
const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log(e.message));
await p.goto('http://localhost:8199/index.html'); await p.waitForFunction(() => !document.getElementById('los').disabled);
const r = await p.evaluate(() => ({ saetze: alleSaetze(), gruss: Object.fromEntries(Object.entries(SPRACHEN).map(([k, v]) => [k, [v[1], v[2]]])) }));
fs.writeFileSync(path.join(W, 'build/saetze.json'), JSON.stringify(r)); await b.close(); s.close();
const n = Object.values(r.saetze).flat(); console.log(Object.keys(r.saetze).length, 'Dateien,', n.length, 'Sätze,', n.reduce((a, x) => a + x[1].length, 0), 'Zeichen');
