import test from 'node:test'; import assert from 'node:assert/strict'; import '../passen.js';
const { passt, sucht } = globalThis.Passen, ja = (l, n, b) => assert.ok(passt(l, { n, b }), l + ' ~ ' + n), nein = (l, n, b) => assert.ok(!passt(l, { n, b }), l + ' !~ ' + n);
test('Lieblingsmarken', () => {
  ja('Kiste Becks Bier', "Beck's Pils", '20 x 0,5-l-Kasten, zzgl. 3,10 € Pfand'); ja('eine Kiste Becks', 'BECK’S verschiedene Sorten', 'je 24 x 0,33 l');
  nein('Kiste Becks Bier', "Beck's Pils", '6 x 0,33-l-Packung'); nein('Kiste Becks Bier', 'Krombacher Pils', '20 x 0,5 l');
  ja('Becks', "Beck's Gold", '0,5-l-Dose'); nein('Becks', 'Beckmann Reiniger'); ja('Nutella', 'Ferrero nutella', '750 g'); ja('Nutela', 'nutella'); nein('Nutella', 'Nudeln');
  ja('Jacobs Kaffee', 'Jacobs Krönung', '500 g'); ja('Coca Cola', 'Coca-Cola, Fanta, Sprite', '1,25 l'); ja('CocaCola', 'Coca-Cola'); ja('Müllermilch', 'Müller Milch'); ja('Bier', 'Haake-Beck Bier');
  ja('Kinder Schokolade', 'Ferrero Kinder Schokolade'); nein('Kinder Schokolade', 'Kinder-Winterstiefel');
  nein('', 'nutella'); nein('Kiste', 'Becks Kasten'); nein('Milka', 'Milch 3,5 %'); nein('Milka', 'Milkana Schmelzkäse'); nein('Milka', 'Milky Caramel'); nein('Butter', 'Power Buster'); nein('Milka', 'Choceur Milk-Friends'); nein('Butter', 'NICO Feuerwerk', 'mit Butterfly-Effekt'); ja('Butter', 'Deutsche Markenbutter');
});
test('Suche', () => { assert.ok(sucht('kaffee lidl', { n: 'Kaffee Crema' }, 'Lidl')); assert.ok(!sucht('kaffee aldi', { n: 'Kaffee Crema' }, 'Lidl')); });
test('Getränke: Sorte und Größe', () => {
  const ist = (n, b, sorten, pack) => { const r = globalThis.Passen.getraenk({ n, b }); assert.deepEqual([r.sorten.join('+'), r.pack], [sorten, pack], n + ' | ' + b); };
  ist("Beck's Pils", 'je Ka. 20 x 0,5-l-Fl.', 'Bier', 'kiste'); ist('Coca-Cola Zero (Mehrweg)', '12 x 1 l', 'Cola', 'kiste'); ist('Hertog Jan pilsener*', 'krat van 24 flesjes à 30 cl', 'Bier', 'kiste');
  ist('Coca-Cola/Fanta', 'Je 18x 0,33 l zzgl. 4.50 Pfand', 'Cola+Limo', 'palette'); ist('PAULANER Spezi', 'Je 12x 0,33 l zzgl. 3.00 Pfand', 'Cola', 'palette'); ist('Heineken', 'Tray met 24 blikken à 33cl', 'Bier', 'palette');
  ist('Heineken Premium pilsener 6-pack', '6x330 ml', 'Bier', 'traeger'); ist('Coca-Cola', '6 x 1,5 L', 'Cola', 'traeger'); ist('Coca-Cola, Sprite of Fanta', '2 flessen à 1 liter', 'Cola+Limo', '');
  ist('JIM BEAM Kentucky Straight Bourbon Whiskey', '40 % vol Je 1,5 l', 'Whisky', 'gross'); ist('Famous Grouse Whisky', 'Alle flessen à 700 ml -1 liter', 'Whisky', 'gross'); ist("Jack Daniel's Whiskey", 'je 0,7-l-Fl.', 'Whisky', '');
  ist('SMIRNOFF Vodka No. 21', '37,5 % vol Je 0,7 l', 'Wodka', ''); ist('Jim Beam Bourbon Whiskey & Cola', '0,33-L-Dose, 10 % Vol.', 'Fertig gemischt', ''); ist('Krombacher Frische-Fass', '5-L-Fass', 'Bier', 'fass');
  for (const n of ['Eberswalder Bierschinken', 'Pökelbraten vom Schwein, saftig', 'Berliner mit Eierlikör', 'Ital. Rucolasalat', 'SANSIBAR Rotweingläser', 'Weizenmischbrot']) ist(n, '', '', '');
  ja('Kiste Bier', 'Bitburger', 'je Ka. 20 x 0,5-l-Fl.'); ja('große Flasche Whisky', 'JIM BEAM Bourbon', 'Je 1,5 l'); nein('große Flasche Whisky', "Jack Daniel's Whiskey", '0,7 l'); ja('6er Träger Cola', 'Pepsi', '6 x 1,5 l'); nein('Kiste Cola', 'Coca-Cola', '2-L-Flasche');
});
await import('../sorten.js'); await import('../vorschlag.js');
test('Vorschläge beim Eintippen', () => {
  const { finde, kurzname } = globalThis.Vorschlag, a = [{ n: 'Jever Fun Alkoholfrei (Mehrweg)' }, { n: 'Speisezeit Party-Suppe' }, { n: 'Nutri-Grain Riegel' }];
  assert.equal(finde('nut', a)[0], 'Nutella'); assert.ok(finde('nut', a).includes('Nutri-Grain Riegel')); assert.equal(finde('bec')[0], "Beck's"); assert.ok(finde('beck').includes("Kiste Beck's"));
  assert.equal(finde('Kiste be')[0], "Kiste Beck's"); assert.equal(finde('ki')[0], 'Kiste Bier'); assert.equal(finde('große flasche jim')[0], 'Große Flasche Jim Beam'); assert.equal(finde('6er träger co')[0], '6er-Träger Corona'); assert.equal(finde('mull')[0], 'Müller Milchreis');
  assert.ok(!finde('nut', a, ['nutella']).includes('Nutella')); assert.deepEqual(finde(''), []); assert.deepEqual(finde('xyzq', a), []); assert.ok(finde('party', a).includes('Speisezeit Party-Suppe'));
  assert.equal(kurzname('3er-Pack BURG SCHÖNECK Sekt, halbtrocken'), 'BURG SCHÖNECK Sekt'); assert.equal(kurzname('Bombay Sapphire London Dry Gin oder'), '');
});
test('Sorten bekannter Marken', () => {
  const { finde } = globalThis.Vorschlag, { passt } = globalThis.Passen;
  for (const x of ['hohes c mil', 'milder multi', 'Hohes C milder Multi']) assert.ok(finde(x).includes('Hohes C Milder Multi'), x);
  assert.equal(finde('hohes c')[0], 'Hohes C'); const l = 'Hohes C Milder Multi';
  assert.ok(passt(l, { n: 'Hohes C Milder Multi-Vitamin', b: '1 l' })); assert.ok(passt(l, { n: 'HOHES C Saft', b: 'Versch. Sorten. Je 1 l' }));
  assert.ok(!passt(l, { n: 'HOHES C Vitamin Shots', b: 'Versch. Sorten. Je 0,33 l' })); assert.ok(!passt(l, { n: 'Hohes C Leichte Orange', b: '6 x 1 l' })); assert.ok(!passt('Milka Oreo', { n: 'Milka Tender', b: 'versch. Sorten' }));
});
