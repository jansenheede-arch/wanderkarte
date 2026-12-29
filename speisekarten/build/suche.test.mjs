import test from 'node:test'; import assert from 'node:assert/strict'; import '../suche.js';
const { suchen, inKarte } = globalThis.Suche;
const k = (...n) => ({ gruppen: [{ name: 'Karte', gerichte: n.map(n => ({ n, p: [1] })) }] });
const orte = [{ name: 'Zur Linde', ort: 'Heede', art: 'Deutsch', karte: k('Jägerschnitzel', 'Hühnersuppe', 'Gemüse') }, { name: 'De Palm', ort: 'Ter Apel', art: 'Niederländisch', karte: k('Uiensoep', 'Patat met', 'Schnitzel') }, { name: 'Eiken', ort: 'Lehe', art: 'Kneipe' }];
const n = q => suchen(orte, q).map(r => [r.o.name, r.gerichte.map(g => g.x.n)]);
test('über alle Betriebe', () => {
  assert.deepEqual(n('schnitzel'), [['Zur Linde', ['Jägerschnitzel']], ['De Palm', ['Schnitzel']]]);
  assert.deepEqual(n('jager'), [['Zur Linde', ['Jägerschnitzel']]]); assert.deepEqual(n('jaeger'), n('jäger'));
  assert.deepEqual(n('Suppe'), [['Zur Linde', ['Hühnersuppe']], ['De Palm', ['Uiensoep']]]); assert.deepEqual(n('pommes'), [['De Palm', ['Patat met']]]);
  assert.deepEqual(n('schnitzel heede'), [['Zur Linde', ['Jägerschnitzel']]]); assert.deepEqual(n('eiken'), [['Eiken', []]]); assert.deepEqual(n('  '), []);
});
test('in einer Karte', () => { assert.deepEqual(inKarte(orte[0].karte.gruppen, 'suppe')[0].gerichte.map(x => x.n), ['Hühnersuppe']); assert.equal(inKarte(orte[0].karte.gruppen, '')[0].gerichte.length, 3); assert.deepEqual(inKarte(orte[0].karte.gruppen, 'xyz'), []); });
test('Ortsteil und Apostroph', () => assert.equal(globalThis.Suche.suchen([{ name: "Uwe's Grill", teil: 'Aschendorf', ort: 'Papenburg', art: 'Imbiss & Burger' }], 'Uwes Grill Aschendorf').length, 1));
await import('../vorschlag.js');
test('Vorschläge', () => {
  const o = [{ id: '1', name: 'Grillstube Grüter', ort: 'Dörpen', art: 'Imbiss & Burger', km: 6, karte: k('Currywurst', 'Pizza Salami (groß)') }, { id: '2', name: "Uwe's Grill", teil: 'Aschendorf', ort: 'Papenburg', art: 'Imbiss & Burger', km: 9, karte: k('CURRYWURST', 'Currysauce') }];
  const f = (q, nur) => globalThis.Vorschlag.finde(o, ['Imbiss & Burger'], q, nur).map(x => x.art + ':' + x.text);
  assert.deepEqual(f('cur'), ['gericht:Currywurst', 'gericht:Currysauce']); assert.deepEqual(f('uwes'), ["betrieb:Uwe's Grill"]); assert.deepEqual(f('grüther'), ['betrieb:Grillstube Grüter']);
  assert.deepEqual(f('asch'), ['ort:Aschendorf']); assert.deepEqual(f('uwes asch'), ["betrieb:Uwe's Grill"]); assert.deepEqual(f('salami'), ['gericht:Pizza Salami']); assert.deepEqual(f('imb'), ['kueche:Imbiss & Burger']); assert.deepEqual(f('gril', true), []); assert.deepEqual(f('x'), []);
});
