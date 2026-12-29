import test from 'node:test'; import assert from 'node:assert/strict';
import { preise, gerichte, pdfZeilen, nummeriert, reste, kartenLinks, vergleichen, erlaubt, taugt, putzen, sieben } from './karte.mjs';
import { art, aufbereiten, ortsteil } from './orte.mjs';
const z = (...t) => t.map(t => typeof t === 'string' ? { t } : t);
const flach = g => g.flatMap(x => x.gerichte.map(y => [x.name, y.n, y.p.join('/')]));

test('Preise erkennen', () => {
  assert.deepEqual(preise('Schnitzel 14,90 €').p, [14.9]);
  assert.deepEqual(preise('Soep € 6,50').p, [6.5]);
  assert.deepEqual(preise('Tomatensoep 7.5 €').p, [7.5]);
  assert.deepEqual(preise('Bier 0,3 l 3,20').p, [3.2]);
  assert.deepEqual(preise('Menü 25,-').p, [25]);
  assert.deepEqual(preise('Margherita 7,00 9,00 14,00').p, [7, 9, 14]);
  for (const s of ['17.30 Uhr', 'Tel. 04963 8425', '01.12.2026', '250 g', 'Cola 0,33 l', '11.30 - 14.00 Uhr'.replace('11.30 - ', '')]) assert.deepEqual(preise(s).p, [], s);
});
test('Name und Preis in einer Zeile, Beschreibung darunter', () => {
  const g = gerichte(z('Vorspeisen', '1. Tomatensuppe (a,g) 5,50 €', 'mit Basilikum und Sahne', 'Bruschetta 6,00 €', 'Hauptgerichte', 'Jägerschnitzel 15,90 €'));
  assert.deepEqual(flach(g), [['Vorspeisen', 'Tomatensuppe', '5.5'], ['Vorspeisen', 'Bruschetta', '6'], ['Hauptgerichte', 'Jägerschnitzel', '15.9']]);
  assert.equal(g[0].gerichte[0].b, 'mit Basilikum und Sahne'); assert.equal(g[0].gerichte[0].nr, '1');
});
test('Name, Beschreibung, Preis untereinander', () => {
  const g = gerichte([{ t: 'Voorgerechten', g: 30, h: 1 }, { t: 'Carpaccio', g: 18, f: 1 }, { t: 'met truffelmayonaise', g: 14 }, { t: '€ 12,50', g: 14 }, { t: 'Uiensoep', g: 18, f: 1 }, { t: 'met kaas', g: 14 }, { t: '€ 7,50', g: 14 }]);
  assert.deepEqual(flach(g), [['Voorgerechten', 'Carpaccio', '12.5'], ['Voorgerechten', 'Uiensoep', '7.5']]);
  assert.equal(g[0].gerichte[1].b, 'met kaas');
});
test('Name, Preis, Beschreibung untereinander', () => {
  const g = gerichte(z('Carpaccio', '€ 12,50', 'met truffelmayonaise', 'Uiensoep', '€ 7,50', 'met kaas'));
  assert.deepEqual(flach(g).map(x => x.slice(1)), [['Carpaccio', '12.5'], ['Uiensoep', '7.5']]);
  assert.equal(g[0].gerichte[0].b, 'met truffelmayonaise'); assert.equal(g[0].gerichte[1].b, 'met kaas');
});
test('Zimmer, Lieferkosten und Gutscheine sind keine Gerichte', () => assert.deepEqual(gerichte(z('Einzelzimmer 59,00 €', 'Mindestbestellwert 15,00 €', 'Gutschein 25,00 €')), []));
test('Zweispaltige PDF', () => {
  const l = ['Tomatensuppe', 'Bruschetta', 'Knoblauchbrot', 'Lasagne', 'Tortellini'], r = ['Pizza Salami', 'Pizza Tonno', 'Pizza Funghi', 'Pizza Hawaii', 'Pizza Spinaci'];
  const text = l.map((n, i) => (n.padEnd(28, ' ') + `${i + 4},50 €`).padEnd(44) + r[i].padEnd(26) + `${i + 8},00 €`).concat(['', '', '', '']).join('\n');
  const g = flach(gerichte(pdfZeilen(text)));
  assert.equal(g.length, 10); assert.deepEqual(g[0].slice(1), ['Tomatensuppe', '4.5']); assert.deepEqual(g[5].slice(1), ['Pizza Salami', '8']);
});
test('Links zur Karte', () => {
  const l = kartenLinks([{ href: '/impressum', t: 'Impressum' }, { href: '/speisekarte', t: 'Speisekarte' }, { href: '/f/karte.pdf', t: 'Download' }, { href: 'https://facebook.com/menu', t: 'Menu' }], 'https://www.x.de/');
  assert.deepEqual(l.map(x => x.url), ['https://www.x.de/speisekarte', 'https://www.x.de/f/karte.pdf']);
});
test('Preisänderung', () => {
  const a = [{ name: 'Suppen', gerichte: [{ n: 'Tomatensuppe', p: [5] }] }], b = [{ name: 'Suppen', gerichte: [{ n: 'Tomatensuppe', p: [5.5] }] }], c = structuredClone(b);
  assert.equal(vergleichen(b, a, '2026-12-01'), 1); assert.deepEqual(b[0].gerichte[0].alt, [5]);
  assert.equal(vergleichen(c, b, '2026-12-08'), 0); assert.equal(c[0].gerichte[0].seit, '2026-12-01');
});
test('robots.txt', () => {
  const r = 'User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/x';
  assert.equal(erlaubt(r, '/karte'), true); assert.equal(erlaubt(r, '/wp-admin/a'), false); assert.equal(erlaubt(r, '/wp-admin/x'), true); assert.equal(erlaubt('User-agent: *\nDisallow: /', '/'), false);
});
test('Art und Doppelte', () => {
  assert.equal(art({ amenity: 'restaurant', cuisine: 'italian' }), 'Italienisch & Pizza'); assert.equal(art({ amenity: 'restaurant', name: 'Gasthof Tepe', cuisine: 'german' }), 'Deutsch & Regional');
  assert.equal(art({ amenity: 'fast_food', name: 'Dön King' }), 'Türkisch & Döner'); assert.equal(art({ amenity: 'cafe', name: 'Musswessels' }), 'Café & Eis');
  const e = { type: 'node', id: 1, lat: 52.98, lon: 7.25, tags: { name: 'A B', amenity: 'pub' } }; assert.equal(aufbereiten([e, { ...e, id: 2 }, { ...e, id: 3, lat: 54 }, { ...e, id: 4, lat: 52.95, lon: 7.05 }, { ...e, id: 5, lat: 52.86, lon: 7.35, tags: { name: 'C', amenity: 'pub', 'addr:country': 'NL' } }]).length, 1);
});
test('Taugt und Putzen', () => { assert.equal(taugt(gerichte(z('Fahrt 1 10,00 €', 'Fahrt 2 12,00 €', 'Fahrt 3 13,00 €', 'Fahrt 4 15,00 €'))), false); assert.equal(putzen('Pizza Salami A,C,G'), 'Pizza Salami'); });
test('Uhrzeiten, Daten, Pfand und Füllmengen', () => {
  assert.deepEqual(flach(gerichte(z('Küche 17.00 - 21.00 Uhr', 'Lunch tot 17.00 uur geserveerd', 'Urlaub 28.12. bis 31.12.', 'Montag 11.30 - 14.00'))), []);
  const g = gerichte(z('Tomatensoep', '€ 7,50', 'incl. statiegeld (€ 0,00)', 'Uiensoep', '€ 7,50', 'Apfelsaft 0,2 2,90 0,4 4,90', 'Pizza Napoli € 15,00 € 15,00'));
  assert.deepEqual(flach(g).map(x => x.slice(1)), [['Tomatensoep', '7.5'], ['Uiensoep', '7.5'], ['Apfelsaft', '2.9/4.9'], ['Pizza Napoli', '15']]);
});
test('Oberbegriff ist kein Gericht', () => assert.deepEqual(flach(gerichte(z('Voorgerechten', 'Broodplank', '€ 7,95'))), [['Voorgerechten', 'Broodplank', '7.95']]));

test('Gerichtnummern und Aufpreise sind keine Preise', () => {
  assert.deepEqual(sieben([192], 'Indische rijsttafel'), []);
  assert.deepEqual(sieben([180, 6], 'Aardappelkoekjes'), [6]);
  assert.deepEqual(sieben([125], 'Champagner 0,75 l'), [125]);
  assert.deepEqual(sieben([13.5, 1.8], 'Pizza Veggi'), [13.5]);
  assert.deepEqual(sieben([8.5, 10.5], 'Pizza'), [8.5, 10.5]);
  assert.deepEqual(sieben([24, 2.8], 'Riesling'), [24, 2.8]);
});
test('Ersatzkarten: Strukturdaten, Abschriften und eigene Betriebe', async () => {
  const { emsland, abschrift, anzahl } = await import('./karte.mjs'), fs = await import('node:fs/promises');
  const art = (n, b, p, li = '') => `<article class="x"><h4>${n}</h4>${b ? `<p>${b}</p>` : ''}${p ? `<div><span data-preis="true">${p}</span></div>` : ''}${li && `<ul>${li}</ul>`}</article>`, li = (n, p) => `<li><span>${n}</span><span>${p} €</span></li>`;
  const k = emsland(`<section data-category-id="1"><h3>SUPPEN &amp; MEHR</h3>${art('GULASCHSUPPE MIT BROT', 'pikant i,2,1', '4,50 €')}${art('ohne', '', '')}${art('30 – Pizza Kebap', '', 'ab <!-- -->9,00 €', li('klein', '9,00') + li('groß', '11,00'))}${art('SCHOLLE', '', 'ab 11,20 €', li('paniert, mit Remoulade', '11,20') + li('mit Bratkartoffeln', '14,00'))}</section><p>Karte zuletzt geändert am <!-- -->4. März 2026</p>`);
  assert.deepEqual(k, { gruppen: [{ name: 'Suppen & Mehr', gerichte: [{ n: 'Gulaschsuppe mit Brot', p: [4.5], b: 'pikant' }, { nr: '30', n: 'Pizza Kebap', p: [9, 11], b: 'klein / groß' }, { n: 'Scholle', p: [11.2], b: 'paniert, mit Remoulade' }, { n: 'Scholle', p: [14], b: 'mit Bratkartoffeln' }] }], datum: '2026-03-04' });
  const z = JSON.parse(await fs.readFile(new URL('zusatz.json', import.meta.url), 'utf8'));
  for (const f of await fs.readdir(new URL('karten/', import.meta.url))) { const a = abschrift(await fs.readFile(new URL('karten/' + f, import.meta.url), 'utf8')); assert.ok(anzahl(a.gruppen) > 50 && a.seite, f); assert.ok(Object.values(z).some(x => x.emsland === f.replace('.txt', '')), f); }
  const o = aufbereiten([], z); assert.equal(o.length, z.neu.length); assert.ok(o.every(x => x.id.startsWith('x') && x.ort && x.km < 25)); assert.equal(o.find(x => x.name === 'Istanbul Grill').art, 'Türkisch & Döner');
});
test('Mehrspaltige PDF-Karte mit Nummern', () => {
  const zelle = (n, i) => [`${n}. Pizza Tonno${n} Tomatensoße, Käse2,G`.padEnd(42) + '9,00 €   5,00 €', '   2,G', '    Thunfisch, Zwiebeln'][i], zeilen = ['PIZZA'.padEnd(80) + 'PIZZA'.padEnd(80) + 'SALATE'];
  for (let n = 1; n < 9; n++) for (let i = 0; i < 3; i++) zeilen.push([n, n + 20, n + 40].map(x => (zelle(x, i) || '').padEnd(80)).join(''));
  const k = nummeriert(zeilen.join('\n')); assert.deepEqual(k.map(g => [g.name, g.gerichte.length]), [['Pizza', 16], ['Salate', 8]]);
  assert.deepEqual(k[0].gerichte[8], { nr: '21', n: 'Pizza Tonno21', p: [9, 5], b: 'Tomatensoße, Käse, Thunfisch, Zwiebeln' }); assert.equal(nummeriert('1. Pizza   5,00 €\n2. Pasta   6,00 €'), null);
});
test('Ortsteile und Seitenreste', () => {
  assert.equal(ortsteil({ ort: 'Papenburg', lat: 53.0505, lon: 7.331 }), 'Aschendorf'); assert.equal(ortsteil({ ort: 'Papenburg', lat: 53.08, lon: 7.39 }), ''); assert.equal(ortsteil({ ort: 'Dörpen', lat: 52.97, lon: 7.33 }), '');
  const g = reste([{ gerichte: [{ n: 'Heisse Getränke', b: 'Heiße Getränke Pott Kaffee', p: [3] }, { n: 'Spiegelei', b: "Your browser can't play it.", p: [2] }] }])[0].gerichte; assert.deepEqual(g, [{ n: 'Pott Kaffee', p: [3] }, { n: 'Spiegelei', p: [2] }]);
});
