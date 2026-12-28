// Packt den Filmsnieder in eine einzige HTML-Datei zum Doppelklicken: node schnitt/build/einzeldatei.mjs [Ziel]
import { readFileSync, writeFileSync } from 'node:fs';
const ort = new URL('../', import.meta.url), lies = f => readFileSync(new URL(f, ort), 'utf8');
let h = lies('index.html').replace(/<link rel="manifest"[^>]*>\n/, '')
  .replace('href="icon-192.png"', () => `href="data:image/png;base64,${readFileSync(new URL('icon-192.png', ort), 'base64')}"`)
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${lies('style.css')}</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${lies(f).replace(/<\/script/gi, '<\\/script')}\n</script>`);
h = h.replace('</body>', () => `<script type="text/plain" id="lizenzen">\n${lies('vendor/LIZENZEN.txt')}</script>\n</body>`);
const ziel = process.argv[2] || 'Filmsnieder.html'; writeFileSync(ziel, h); console.log(ziel, Math.round(h.length / 1024) + ' KB');
