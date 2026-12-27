import test from 'node:test';
import assert from 'node:assert/strict';
import '../sendung.js';
const L = ['emsland', 'deutschland', 'russland', 'indien', 'suedkorea', 'china', 'usa'];
test('Sendung: höchstens 15 Minuten, jedes Land dabei, nichts doppelt', () => {
  const a = L.flatMap(l => Array.from({ length: 9 }, (_, i) => ({ id: l + i, l, t: 'Überschrift '.repeat(6), x: 'Text '.repeat(45), r: i === 8 ? 'Sport' : 'Politik' })));
  const v = L.flatMap(l => [230, 700].map(d => ({ id: 'v' + l + d, l, d, t: 'x', th: 'heute' })));
  const { teile, dauer } = Sendung.sendung(a, v, L);
  assert.ok(dauer <= 900 && dauer > 700, 'Dauer ' + dauer);
  assert.equal(dauer, teile.reduce((s, t) => s + t.d, 0));
  for (const l of L) assert.ok(teile.some(t => t.land === l), l);
  assert.equal(new Set(teile.map(t => (t.artikel || t.video).id)).size, teile.length);
});
test('Sendung ohne Daten bleibt leer', () => assert.equal(Sendung.sendung([], [], L).teile.length, 0));
