import test from 'node:test'; import assert from 'node:assert/strict'; import '../passen.js';
const { passt, sucht } = globalThis.Passen, ja = (l, n, b) => assert.ok(passt(l, { n, b }), l + ' ~ ' + n), nein = (l, n, b) => assert.ok(!passt(l, { n, b }), l + ' !~ ' + n);
test('Lieblingsmarken', () => {
  ja('Kiste Becks Bier', "Beck's Pils", '20 x 0,5-l-Kasten, zzgl. 3,10 € Pfand'); ja('eine Kiste Becks', 'BECK’S verschiedene Sorten', 'je 24 x 0,33 l');
  nein('Kiste Becks Bier', "Beck's Pils", '6 x 0,33-l-Packung'); nein('Kiste Becks Bier', 'Krombacher Pils', '20 x 0,5 l');
  ja('Becks', "Beck's Gold", '0,5-l-Dose'); nein('Becks', 'Beckmann Reiniger'); ja('Nutella', 'Ferrero nutella', '750 g'); ja('Nutela', 'nutella'); nein('Nutella', 'Nudeln');
  ja('Jacobs Kaffee', 'Jacobs Krönung', '500 g'); ja('Coca Cola', 'Coca-Cola, Fanta, Sprite', '1,25 l'); ja('CocaCola', 'Coca-Cola'); ja('Müllermilch', 'Müller Milch'); ja('Bier', 'Haake-Beck Bier');
  nein('', 'nutella'); nein('Kiste', 'Becks Kasten'); nein('Milka', 'Milch 3,5 %'); nein('Milka', 'Milkana Schmelzkäse'); nein('Milka', 'Milky Caramel'); nein('Butter', 'Power Buster'); nein('Milka', 'Choceur Milk-Friends'); nein('Butter', 'NICO Feuerwerk', 'mit Butterfly-Effekt'); ja('Butter', 'Deutsche Markenbutter');
});
test('Suche', () => { assert.ok(sucht('kaffee lidl', { n: 'Kaffee Crema' }, 'Lidl')); assert.ok(!sucht('kaffee aldi', { n: 'Kaffee Crema' }, 'Lidl')); });
