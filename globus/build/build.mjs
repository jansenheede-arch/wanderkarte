// Erzeugt ../daten/*.json aus laender.txt und offenen Datenquellen.
// Aufruf: npm install --ignore-scripts && npm run build
import fs from 'node:fs';
import { createRequire } from 'node:module';
import * as topo from 'topojson-client';
import { geoCentroid, geoContains, geoDistance, geoArea } from 'd3-geo';
const req = createRequire(import.meta.url);
const wc = req('world-countries');
const pop = req('cldr-core/supplemental/territoryInfo.json').supplemental.territoryInfo;
const cur = req('cldr-numbers-full/main/de/currencies.json').main.de.numbers.currencies;
const out = new URL('../daten/', import.meta.url);
fs.mkdirSync(out, { recursive: true });

const rows = fs.readFileSync(new URL('laender.txt', import.meta.url), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => l.split('|'));
const zusatz = new Map(fs.readFileSync(new URL('laender2.txt', import.meta.url), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => l.split('|')).map(r => [r[0], r.slice(1)]));
for (const l of fs.readFileSync(new URL('laender3.txt', import.meta.url), 'utf8').split('\n')) { const r = l.split('|'); if (r.length === 3 && l[0] !== '#') zusatz.get(r[0]).push(r[1], r[2]); }
const own = new Set(rows.map(r => r[0]));
const byN = new Map(wc.map(c => [c.ccn3, c])), by3 = new Map(wc.map(c => [c.cca3, c])), by2 = new Map(wc.map(c => [c.cca2, c]));
const nameFix = { Kosovo: 'XK', 'N. Cyprus': 'CY', Somaliland: 'SO' };
// Gebiete ohne eigenen Text → zugehöriger Staat
const GEHOERT = {}; for (const [s, l] of Object.entries({ US: 'MP VI GU AS', GB: 'GS IO SH PN AI KY BM VG TC MS JE GG IM', NZ: 'NU CK', NL: 'AW CW SX', FR: 'PM WF MF BL PF TF', FI: 'AX', CN: 'MO HK', AU: 'HM NF' })) for (const c of l.split(' ')) GEHOERT[c] = s;

function karte(res) {
  const t = req(`world-atlas/countries-${res}.json`), g = {};
  for (const o of t.objects.countries.geometries) {
    const c = nameFix[o.properties.name] || byN.get(o.id)?.cca2;
    if (!c) { console.log('ausgelassen:', res, o.properties.name); continue; }
    g[c] = g[c] ? topo.mergeArcs(t, [g[c], o]) : { type: o.type, arcs: o.arcs };
  }
  // Krim: völkerrechtlich Teil der Ukraine
  const ru = g.RU, i = ru.arcs.findIndex(a => geoContains(topo.feature(t, { type: 'Polygon', arcs: a }), [34.2, 45.3]));
  if (i >= 0) { const [krim] = ru.arcs.splice(i, 1); g.UA = topo.mergeArcs(t, [g.UA, { type: 'Polygon', arcs: krim }]); console.log('Krim umgeordnet', res); }
  const geometries = Object.entries(g).map(([c, o]) => ({ type: o.type, arcs: o.arcs, properties: { c } }));
  return { type: 'Topology', transform: t.transform, arcs: t.arcs, objects: { l: { type: 'GeometryCollection', geometries } } };
}
const k50 = karte('50m'), k110 = karte('110m');
fs.writeFileSync(new URL('karte-fein.json', out), JSON.stringify(k50));
fs.writeFileSync(new URL('karte-grob.json', out), JSON.stringify(k110));

const feats = new Map(k50.objects.l.geometries.map(g => [g.properties.c, topo.feature(k50, g)]));
// Farben so verteilen, dass Nachbarn verschieden sind
const gs = k50.objects.l.geometries, nb = topo.neighbors(gs), farbe = {};
gs.map((g, i) => i).sort((a, b) => nb[b].length - nb[a].length).forEach(i => {
  const used = new Set(nb[i].map(j => farbe[gs[j].properties.c])), n = [0, 0, 0, 0, 0, 0];
  Object.values(farbe).forEach(f => n[f]++);
  farbe[gs[i].properties.c] = [0, 1, 2, 3, 4, 5].filter(f => !used.has(f)).sort((a, b) => n[a] - n[b])[0] ?? 0;
});
function lage(c) {
  const f = feats.get(c); if (!f) return { p: [by2.get(c).latlng[1], by2.get(c).latlng[0]], r: .1 };
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const big = polys.map(p => ({ type: 'Polygon', coordinates: p })).sort((a, b) => geoArea(b) - geoArea(a))[0];
  const p = c === 'AQ' ? [0, -88] : geoCentroid(big);
  let r = 0; for (const q of big.coordinates[0]) r = Math.max(r, geoDistance(p, q));
  return { p: p.map(x => +x.toFixed(2)), r: +(r * 180 / Math.PI).toFixed(2) };
}
const NAME = { SL: 'Leone', SZ: 'Lilangeni', ZM: 'Sambischer Kwacha', BY: 'Belarussischer Rubel', KP: 'Nordkoreanischer Won' };
const BG = { BG: 'EUR', HR: 'EUR', XK: 'EUR', ZW: 'ZWG', CU: 'CUP', AQ: null };
const EINW = { IN: 1450000000, IT: 59000000 }; // neuere UN-Schätzung
const TERR = { EH: 717000, XK: 1600000 };
const land = rows.map(([c, n, a, h, s, e, tiere, essen, sehen, staunen]) => {
  const w = by2.get(c) || wc.find(x => x.cca2 === c), code = c in BG ? BG[c] : Object.keys(w.currencies || {})[0];
  const l = lage(c), einw = +(EINW[c] || pop[c]?._population || TERR[c] || 0);
  if (!einw && c !== 'AQ') console.log('keine Einwohnerzahl', c);
  if (code && !cur[code]) console.log('keine Währung', c, code);
  return { c, n, a, h, s: s ? s.split(',') : [], e, ...l, f: farbe[c] ?? 0, w: NAME[c] || (code ? cur[code].displayName.replace(/ \(.*\)/, '') : ''), km: w.area, ew: einw,
    reg: c === 'IR' ? 'Western Asia' : w.subregion || w.region, nb: w.borders.map(b => by3.get(b)?.cca2).filter(b => own.has(b)), t: [tiere, essen, sehen, staunen, ...zusatz.get(c)] };
});
const gebiete = Object.entries(GEHOERT).map(([c, s]) => ({ c, n: by2.get(c).translations.deu.common, zu: s }));
const zeilen = a => '[\n' + a.map(x => JSON.stringify(x)).join(',\n') + '\n]\n';
fs.writeFileSync(new URL('laender.json', out), zeilen(land));
fs.writeFileSync(new URL('gebiete.json', out), zeilen(gebiete));
console.log(land.length, 'Länder;', [...new Set(land.map(l => l.reg))].join(', '));
console.log([...new Set(land.map(l => l.w))].join(', '));
console.log(gebiete.map(g => g.n).join(', '));
console.log('groß', land.filter(l=>l.ew>8e7||l.km>5e6).map(l=>`${l.n} ${l.ew} ${l.km}`).join('; '));
for (const f of feats.keys()) if (!own.has(f) && !GEHOERT[f]) console.log('Karte ohne Zuordnung', f);
