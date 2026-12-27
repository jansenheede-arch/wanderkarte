// Prüft Formeln und Listen: node fitness/test.mjs
import { createRequire } from 'module'; import assert from 'assert';
const r = createRequire(import.meta.url), fs = r('fs'), lade = f => { const m = { exports: {} }; new Function('module', fs.readFileSync(new URL(f, import.meta.url), 'utf8'))(m); return m.exports; };
const D = lade('daten.js'), R = lade('rechnen.js');
const P = { ziel: 'ab', geschlecht: 'm', jahrgang: 1986, groesse: 180, zielGewicht: 80, tempo: .5, alltag: 1.4, makro: 'normal', tage: 3, ort: 'studio', geraete: 'ohne', erfahrung: 'neu' };
let p = R.tagesplan(P, 90, 2026);
assert.equal(p.bmr, 1830); assert.equal(p.kcal, 2010); assert(Math.abs(p.wochen - 20) < .5); assert(Math.abs(p.p * 4 + p.c * 4 + p.f * 9 - p.kcal) < 15);
p = R.tagesplan({ ...P, geschlecht: 'w', groesse: 160, zielGewicht: 50, tempo: 1, alltag: 1.25 }, 60, 2026); assert.equal(p.kcal, 1200); assert(p.hinweise.length); assert(p.wochen > 0);
assert.equal(R.tagesplan({ ...P, jahrgang: 2010 }, 90, 2026).wirklich, 'halt'); assert.equal(R.tagesplan(P, 80, 2026).wirklich, 'halt'); assert.equal(R.tagesplan({ ...P, zielGewicht: 40 }, 55, 2026).wirklich, 'halt');
const A = id => D.AKTIVITAETEN.find(a => a.id === id);
assert.equal(R.sportKcal(A('joggen'), 1, 60, 80, 10), 800); assert.equal(R.sportKcal(A('wandern'), 1, 180, 80, 10, 500), 840); assert.equal(R.sportKcal(A('kraft'), 1, 60, 80), 320); assert.equal(R.sportKcal(A('joggen'), 1, 0, 80), 0);
for (const ort of ['studio', 'zuhause', 'beides']) for (const geraete of ['ohne', 'hantel']) for (const tage of [1, 2, 3, 4, 5, 6]) { const pl = R.trainingsplan({ ...P, ort, geraete, tage }, D.UEBUNGEN); assert.equal(pl.length, tage); for (const e of pl) assert(e.u.length >= 4, `${ort} ${geraete} ${tage} ${e.n}: ${e.u.length}`); }
const ids = new Set(D.LEBENSMITTEL.map(l => l.id)); assert.equal(ids.size, D.LEBENSMITTEL.length); assert.equal(new Set(D.UEBUNGEN.map(u => u.id)).size, D.UEBUNGEN.length);
for (const l of D.LEBENSMITTEL) { const k = l.p * 4 + l.c * 4 + l.f * 9; assert([l.k, l.p, l.c, l.f].every(Number.isFinite), l.n); assert(l.po.length && l.po.every(x => x[0] && x[1] > 0), l.n); if (Math.abs(k - l.k) > Math.max(18, l.k * .13)) console.log('Prüfen:', l.n, l.k, 'gerechnet', Math.round(k)); }
console.log(D.LEBENSMITTEL.length, 'Lebensmittel,', D.AKTIVITAETEN.length, 'Aktivitäten,', D.UEBUNGEN.length, 'Übungen: alles in Ordnung');
