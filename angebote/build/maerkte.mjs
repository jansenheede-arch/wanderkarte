// Märkte im Umkreis aus OpenStreetMap, nach Handelskette geordnet.
import { abstand, MITTE } from '../../speisekarten/build/orte.mjs';
export { MITTE };
const SERVER = ['https://overpass-api.de', 'https://overpass.private.coffee', 'https://overpass.kumi.systems', 'https://overpass.openstreetmap.fr'];
// Kennung: [Name, Muster]. ALDI und Kaufland etc. haben je Land eigene Angebote.
export const KETTEN = {
  aldi: ['ALDI Nord', /^aldi/i], lidl: ['Lidl', /^lidl/i], netto: ['Netto Marken-Discount', /^netto (marken|city)/i], combi: ['Combi', /^(combi|c-?box)/i], kaufland: ['Kaufland', /^kaufland/i],
  marktkauf: ['Marktkauf', /^marktkauf/i], edeka: ['EDEKA', /^edeka|^nah (und|&) gut/i], markant: ['Markant', /^markant|nah ?& ?frisch/i], kk: ['K+K', /^k ?\+ ?k/i], rewe: ['REWE', /^rewe/i], penny: ['PENNY', /^penny/i],
  rossmann: ['Rossmann', /^rossmann/i], dm: ['dm', /^dm\b/i], hoffmann: ['Getränke Hoffmann', /^getr[äa]nke hoffmann/i],
  'aldi-nl': ['ALDI Niederlande', /^aldi/i], 'lidl-nl': ['Lidl Niederlande', /^lidl/i], jumbo: ['Jumbo', /^jumbo/i], ah: ['Albert Heijn', /^albert heijn|^ah\b/i], plus: ['PLUS', /^plus\b/i], poiesz: ['Poiesz', /^poiesz/i],
  'spar-nl': ['SPAR Niederlande', /^spar\b/i], nettorama: ['Nettorama', /^nettorama/i], coop: ['Coop', /^coop\b/i], kruidvat: ['Kruidvat', /^kruidvat/i], trekpleister: ['Trekpleister', /^trekpleister/i], etos: ['Etos', /^etos/i],
};
const NL = new Set(['aldi-nl', 'lidl-nl', 'jumbo', 'ah', 'plus', 'poiesz', 'spar-nl', 'nettorama', 'coop', 'kruidvat', 'trekpleister', 'etos']);
const grenze = lat => lat < 52.86 ? 7.075 : lat < 52.93 ? 7.075 + (lat - 52.86) * 1.78 : 7.207;
export function land(t, lat, lon) {
  if (t['addr:country']) return t['addr:country'] === 'NL';
  const plz = t['addr:postcode'] || '', alles = [t.phone, t['contact:phone'], t.website, t['contact:website']].join(' ');
  if (/^\d{5}$/.test(plz) || /\+49|\.de(\/|\s|$)/.test(alles)) return false;
  return /^\d{4} ?[A-Z]{2}$/.test(plz) || /\+31|\.nl(\/|\s|$)/.test(alles) || lon < grenze(lat);
}
export function ordnen(elemente) {
  const aus = [];
  for (const e of elemente) {
    const t = e.tags || {}, lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon; if (lat == null || !(t.name || t.brand)) continue;
    const nl = land(t, lat, lon), km = abstand(lat, lon); if (km > MITTE.km) continue;
    const kette = Object.keys(KETTEN).find(k => NL.has(k) === nl && [t.name, t.brand].some(n => n && KETTEN[k][1].test(n))); if (!kette) continue;
    aus.push({ kette, name: t.name || t.brand, km: Math.round(km * 10) / 10, lat: +lat.toFixed(5), lon: +lon.toFixed(5), ort: t['addr:city'] || t['addr:village'] || '', plz: t['addr:postcode'] || '', str: [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' '), ...(nl ? { nl } : {}) });
  }
  aus.sort((a, b) => a.km - b.km);
  const weit = (a, b) => Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 67), mitOrt = aus.filter(m => m.ort);
  for (const m of aus) if (!m.ort) { const n = mitOrt.filter(x => !!x.nl === !!m.nl).sort((a, b) => weit(a, m) - weit(b, m))[0]; if (n && weit(n, m) < 4) { m.ort = n.ort; m.plz ||= n.plz; } }
  return aus.filter((m, i) => !aus.slice(0, i).some(x => x.kette === m.kette && weit(x, m) < .15));   // doppelt eingetragen
}
export async function holen() {
  const q = `[out:json][timeout:90];nwr["shop"~"^(supermarket|beverages|chemist)$"](around:${MITTE.km * 1000},${MITTE.lat},${MITTE.lon});out center tags;`;
  for (const s of [...SERVER, ...SERVER]) try {
    const r = await fetch(s + '/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'User-Agent': 'angebote-app' }, signal: AbortSignal.timeout(100e3) }), j = await r.json();
    if (j.elements.length > 60) return j.elements;
  } catch (e) { console.log(s, e.message.slice(0, 80)); }
  return null;
}
