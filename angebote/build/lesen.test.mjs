import test from 'node:test'; import assert from 'node:assert/strict'; import * as L from './lesen.mjs';
test('Zahlen und Gruppen', () => { assert.equal(L.zahl('1,49 €'), 1.49); assert.equal(L.zahl('1.299,00'), 1299); assert.equal(L.zahl('0.99*'), .99); assert.equal(L.gruppe("Beck's Pils"), 'Bier, Wein & Spirituosen'); assert.equal(L.gruppe('Ferrero nutella'), 'Süßes & Knabbern'); });
test('Aktionen', () => { assert.equal(L.aktion('1+1 GRATIS'), '1 + 1 gratis'); assert.equal(L.aktion('2 voor 5,99'), '2 für 5,99 €'); assert.equal(L.aktion('2e HALVE PRIJS'), '2. zum halben Preis'); assert.equal(L.aktion('25 % KORTING'), '25 % Rabatt'); });
test('Unbrauchbares', () => { assert.equal(L.angebot({ n: 'Milch', p: 0 }), null); assert.equal(L.angebot({ n: 'Milch', p: 1, alt: .9 }).alt, undefined); assert.equal(L.angebot({ n: 'Ben & Jerry’s', r: '1 + 1 gratis' }).r, '1 + 1 gratis'); });
test('Combi', () => {
  const k = (alt) => `<li\nclass="product-card " ><a href="/becks_4504012542.html" class="product-card__poster__link"></a><a href="/x.html" class="product-card__name__link"> Beck&#039;s Pils </a><small class="product-card__weight">24 x 0,33 l</small><div class="product-card__price--current" > <strong> 9,99 € </strong> </div>${alt}<div class="product-card__bulk-price"> 1,26 €/1 l </div></li>`;
  const [a, b] = L.combi(k('<del class="product-card__price--old"> 10,99 € </del>') + k('')); assert.deepEqual([a.n, a.b, a.p, a.alt, a.e], ["Beck's Pils", '24 x 0,33 l', 9.99, 10.99, '1 l = 1,26 €']); assert.equal(b, undefined);
});
test('Lidl-PDF: Preis muss zum Grundpreis passen', () => {
  const block = (x, y, h, ...z) => `<block xMin="${x}" yMin="${y}" xMax="${x + 60}" yMax="${y + h * z.length}">${z.map((t, i) => `<line><word xMin="${x}" yMin="${y + i * h}" xMax="${x + 60}" yMax="${y + (i + 1) * h}">${t}</word></line>`).join('')}</block>`;
  const xml = '<page >' + block(14, 100, 12, 'Bauerngurken') + block(14, 113, 9, 'Je 750 g', '1 kg = 2.92') + block(60, 60, 14, '9.99*') + block(100, 110, 40, '2.19*');
  const a = L.lidlPdf(xml, { offerStartDate: '2026-12-28', offerEndDate: '2027-01-02' }); assert.equal(a.length, 1); assert.deepEqual([a[0].n, a[0].p], ['Bauerngurken', 2.19]);
});
