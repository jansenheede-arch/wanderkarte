// Holt die Figuren für die Zeichentrickfilme (Fluent Emoji, MIT) nach ../bilder/film/. Braucht: npm i @iconify-json/fluent-emoji
import fs from 'node:fs'; import { createRequire } from 'node:module';
const { icons } = createRequire(import.meta.url)('@iconify-json/fluent-emoji');
const q = fs.readFileSync(new URL('../film.js', import.meta.url), 'utf8'), ziel = new URL('../bilder/film/', import.meta.url);
const namen = new Set([...q.matchAll(/\/, '([a-z0-9-]+)', '/g)].map(m => m[1]).concat('airplane', 'cityscape', 'waving-hand', 'bird', 'sauropod', 'camera', 'star-struck', 'gem-stone', 'party-popper', 'fork-and-knife-with-plate'));
fs.mkdirSync(ziel, { recursive: true }); let summe = 0;
// Selbst gezeichnet, weil es dafür kein passendes Bild gibt
const eigen = {
  eiffelturm: '<path fill="#8a6a4f" d="M15.4 1h1.2l.5 6 .9 5h-4l.9-5z"/><path fill="#7a5b43" d="M13 12h6v1.6h-6z"/><path fill="#9a7859" d="M13.6 13.6h4.8l2 8h-8.8z"/><path fill="#7a5b43" d="M10.6 21.4h10.8v1.8H10.6z"/><path fill="#8a6a4f" d="M11.2 23.2h9.6L25 31h-4.4a4.6 4.6 0 0 0-9.2 0H7z"/><path stroke="#5f4633" stroke-width=".5" fill="none" d="m14 14 4.4 7.4M18 14l-4.4 7.4M15 7l2.4 5M17 7l-2.4 5"/>',
  pyramiden: '<path fill="#e7bd63" d="M12 6 1 27h22z"/><path fill="#c99537" d="m12 6 4 21h7z"/><path fill="#f0cb78" d="m23.5 14-7 13h15z"/><path fill="#d3a144" d="m23.5 14 2.5 13h5.5z"/><path stroke="#b98529" stroke-width=".4" d="M9 11.700h5M6.500 16.500h7.500M4 21.500h11"/>',
  flugsaurier: '<path fill="#c9743c" d="M16 14C12 7 6 6 1 9c4 0 6 2 7 5 2-1 4 0 5 3zM17 14c3-7 9-9 14-6-4 0-6 3-6 6-2-1-5 0-6 3z"/><path fill="#a85a2b" d="M8 17c4-3 10-4 14 1l3 5-4-2c-4 2-8 1-10-2z"/><path fill="#c9743c" d="M11 16 1.500 19.500 9 20.500z"/><path fill="#e2402b" d="m9 16.500 6-5-2 6z"/><circle cx="9.300" cy="17.800" r=".9" fill="#17264a"/>',
};
for (const n in eigen) { namen.delete(n); fs.writeFileSync(new URL(n + '.svg', ziel), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${eigen[n]}</svg>`); }
for (const n of namen) { const i = icons.icons[n] || icons.icons[icons.aliases?.[n]?.parent]; if (!i) { console.log('fehlt', n); continue; } const s = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 32 32">${i.body}</svg>`; summe += s.length; fs.writeFileSync(new URL(n + '.svg', ziel), s); }
console.log(namen.size, 'Bilder', Math.round(summe / 1e3), 'kB');
