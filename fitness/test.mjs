// Prüft Formeln und Listen: node fitness/test.mjs
import { createRequire } from 'module'; import assert from 'assert';
const r = createRequire(import.meta.url), fs = r('fs'), lade = f => { const m = { exports: {} }; new Function('module', fs.readFileSync(new URL(f, import.meta.url), 'utf8'))(m); return m.exports; };
const D = lade('daten.js'), R = lade('rechnen.js'), C = lade('coach.js');
const P = { ziel: 'ab', geschlecht: 'm', jahrgang: 1986, groesse: 180, zielGewicht: 80, tempo: .5, alltag: 1.4, makro: 'normal', tage: 3, ort: 'studio', geraete: 'ohne', erfahrung: 'neu' };
let p = R.tagesplan(P, 90, 2026);
assert.equal(p.bmr, 1830); assert.equal(p.kcal, 2010); assert(Math.abs(p.wochen - 20) < .5); assert(Math.abs(p.p * 4 + p.c * 4 + p.f * 9 - p.kcal) < 15);
p = R.tagesplan({ ...P, geschlecht: 'w', groesse: 160, zielGewicht: 50, tempo: 1, alltag: 1.25 }, 60, 2026); assert.equal(p.kcal, 1200); assert(p.hinweise.length); assert(p.wochen > 0);
assert.equal(R.tagesplan({ ...P, jahrgang: 2010 }, 90, 2026).wirklich, 'halt'); assert.equal(R.tagesplan(P, 80, 2026).wirklich, 'halt'); assert.equal(R.tagesplan({ ...P, zielGewicht: 40 }, 55, 2026).wirklich, 'halt');
const A = id => D.AKTIVITAETEN.find(a => a.id === id);
assert.equal(R.sportKcal(A('joggen'), 1, 60, 80, 10), 800); assert.equal(R.sportKcal(A('wandern'), 1, 180, 80, 10, 500), 840); assert.equal(R.sportKcal(A('kraft'), 1, 60, 80), 320); assert.equal(R.sportKcal(A('joggen'), 1, 0, 80), 0);
for (const ort of ['studio', 'zuhause', 'beides']) for (const geraete of ['ohne', 'hantel']) for (const tage of [1, 2, 3, 4, 5, 6]) { const pl = R.trainingsplan({ ...P, ort, geraete, tage }, D.UEBUNGEN, C); assert.equal(pl.length, tage); for (const e of pl) assert(e.u.length >= 4, `${ort} ${geraete} ${tage} ${e.n}: ${e.u.length}`); }
const X = id => D.UEBUNGEN.find(u => u.id === id);
for (const dauer of [30, 45, 60, 90]) for (const e of R.trainingsplan({ ...P, dauer, erfahrung: 'fit', tage: 4 }, D.UEBUNGEN, C)) assert(R.minuten(e, X, C) <= dauer + 3, dauer + e.n);
for (const min of [20, 30, 45]) for (const e of R.trainingsplan({ ...P, erfahrung: 'fit', tage: 3, dauer: 90 }, D.UEBUNGEN, C)) { const vor = JSON.stringify(e), u = R.kuerzen(e.u.map(y => ({ ...y })), min, X, C); assert(R.minuten({ u }, X, C) <= min + 3 || u.length === 2, 'kurz ' + min); assert(u.length >= 2); assert.equal(JSON.stringify(e), vor); }
assert(R.trainingsplan({ ...P, auslassen: ['Beine'] }, D.UEBUNGEN, C).every(e => e.u.every(u => C.gruppeVon(X(u.id).m) !== 'Beine')));
// Coach: simulierte Person mit echter Kraft, die langsam steigt. Die Vorgaben müssen folgen und machbar bleiben.
const tag = n => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
let echt = 100, zufall = 7; const rnd = () => (zufall = zufall * 16807 % 2147483647) / 2147483647 - .5, v = [], tr = [], modi = [];
for (let t = 0; t < 84; t += 3) {
  const ph = C.phase(tr, tag(t), { erfahrung: 'mittel' }), pl = C.uebungPlanen(X('bankdruecken'), { r: 8, s: 3 }, v, { heute: tag(t), ph, erfahrung: 'mittel' });
  const s = pl.s.map(z => { const kg = z.kg || 65, max = Math.max(1, Math.floor(30 * (echt * (1 + rnd() * .03) / kg - 1))), w = Math.min(z.w, max); return [kg, w, Math.min(5, max - w)]; });
  if (!ph.modus && v.length > 2) { const soll = pl.s[0].kg * (1 + (pl.s[0].w + pl.s[0].rir) / 30); assert(Math.abs(soll / echt - 1) < .08, `Tag ${t}: ${soll.toFixed(1)} statt ${echt.toFixed(1)}`); }
  v.push({ d: tag(t), s, modus: ph.modus }); tr.push({ d: tag(t), modus: ph.modus }); modi.push(ph.modus ? 'L' : ph.rir); echt *= 1.004;
}
console.log('Phasen:', modi.join(' ')); assert(modi.includes('L') && modi.lastIndexOf(3) > modi.indexOf('L')); assert(v.at(-1).s[0][0] > v[0].s[0][0]);
const ph0 = { modus: '', rir: 2 }, B = X('bankdruecken'), h = (n, kg, w, r) => ({ d: tag(n), s: [[kg, w, r], [kg, w, r]] });
let q = C.uebungPlanen(B, { r: 8, s: 3 }, [h(0, 60, 8, 5)], { heute: tag(3), ph: ph0 }); assert(q.s[0].kg > 60 && q.s[0].kg <= 63, 'höchstens 5 Prozent mehr');
q = C.uebungPlanen(B, { r: 8, s: 3 }, [h(0, 60, 5, 0)], { heute: tag(3), ph: ph0 }); assert(q.s[0].kg < 60, 'nach Scheitern leichter');
const pw = C.phase([{ d: tag(0), modus: '' }], tag(20)); assert.equal(pw.modus, 'wieder'); q = C.uebungPlanen(B, { r: 8, s: 3 }, [h(0, 60, 8, 2)], { heute: tag(20), ph: pw }); assert(q.s[0].kg <= 45 && q.s.length === 2, 'Wiedereinstieg');
assert.equal(C.phase([{ d: tag(0), modus: '' }, { d: tag(20), modus: 'wieder' }], tag(30)).modus, '');
const u = { r: 8, neu: true, s: [{ kg: 40, w: 8, rir: 5, ok: true }, { kg: '', w: 8, rir: 2 }, { kg: '', w: 8, rir: 2 }] }; assert(C.nachSatz(B, u, 0, { heute: tag(0), schritt: 2.5 })); assert(u.s[1].kg >= 40 && u.s[1].kg <= 47.5, 'zweiter Satz ' + u.s[1].kg);
const u2 = { r: 8, s: [{ kg: 60, w: 4, rir: 0, ok: true }, { kg: 60, w: 8, rir: 2 }] }; C.nachSatz(B, u2, 0, { heute: tag(0), schritt: 2.5 }); assert(u2.s[1].kg < 60);
const kz = X('klimmzugmaschine'), last = k => 80 - k; q = C.uebungPlanen(kz, { r: 8, s: 3 }, [h(0, 30, 8, 5)], { heute: tag(3), ph: ph0, last }); assert(q.s[0].kg < 30, 'weniger Unterstützung');
const stand = f => [0, 4, 8, 12].map(n => ({ ...h(n, 60, 8, 1), form: f })); assert.equal(C.umfang(B, stand('gut'), 3, tag(15)), 1); assert.equal(C.umfang(B, stand('schlecht'), 3, tag(15)), -1);
assert.equal(C.pauseFuer(X('kniebeuge'), 5, 3), 210); assert.equal(C.pauseFuer(X('seitheben'), 12, 3), 90); assert.equal(C.pauseLernen(120, [[60, 10, 1], [60, 8, 1], [60, 6, 1]]), 140);
const gw = Array.from({ length: 10 }, (_, i) => ({ d: tag(i * 3), y: 90 - i * .15 })); assert.equal(C.bedarfLernen(gw, Array(20).fill(2200), 0, 2500), 2540); assert.equal(C.bedarfLernen(gw.slice(0, 3), Array(20).fill(2200), 0, 2500), null);
// Kurse und Clips: jede Bewegung und jede Übung braucht ein Video und ein Vorschaubild
const K = lade('bewegung.js'), da = f => fs.existsSync(new URL('clips/' + f, import.meta.url)), fehlt = new Set();
for (const p of K.PROGRAMME) { assert(D.AKTIVITAETEN.some(a => a.id === p.t), p.id); assert(K.KURSARTEN[p.art], p.art); for (const [id, s] of p.p) assert(K.bewegung(id) && s >= 15, p.id + id); const l = K.ablauf(p); for (let i = 1; i < l.length; i++) assert.equal(l[i].ab, l[i - 1].bis); }
assert.equal(new Set(K.BEWEGUNGEN.map(b => b.id)).size, K.BEWEGUNGEN.length);
for (const x of [...D.UEBUNGEN, ...K.BEWEGUNGEN]) for (const e of ['.mp4', '.jpg']) if (!da(K.clipName(x.id) + e)) fehlt.add(K.clipName(x.id)); assert(!fehlt.size, 'Clips fehlen: ' + [...fehlt].join(' '));
// 3D-Trainerin: jede Übung hat eine Bewegungsdatei mit stimmiger Länge
for (const x of [...D.UEBUNGEN, ...K.BEWEGUNGEN].map(x => K.clipName(x.id)).concat('wischen')) {
  const b = fs.readFileSync(new URL(`3d/b/${x}.bin`, import.meta.url)), n = b.readUInt32LE(0), k = JSON.parse(b.subarray(4, 4 + n)); assert(k.id === x && k.ort.length === k.n && b.length === 4 + n + k.n * k.va.length * 8, '3D-Bewegung ' + x);
}
// Anleitungen: vollständig für alles, was es gibt
const N = lade('anleitung.js'); for (const x of [...D.UEBUNGEN, ...K.BEWEGUNGEN]) { const a = N.anleitung(x.id); assert(a && a.start && a.schritte.length >= 3 && a.atem.length > 5 && a.muskeln && a.fehler.length, 'Anleitung ' + x.id); }
for (const i of Object.keys(K.TAKT)) assert(K.bewegung(i), 'Takt ' + i);
const T = lade('klang.js').wav(12, [[2, 'vor'], [9, 'gong']]), ab = new Int16Array(await T.arrayBuffer(), 44), laut = (a, b) => ab.slice(a * 11025, b * 11025).reduce((m, x) => Math.max(m, Math.abs(x)), 0); assert.equal(laut(3, 8.9), 0); assert(laut(9, 10) > 8000, 'Gong hörbar'); assert(laut(2, 2.3) > 2000);
const ids = new Set(D.LEBENSMITTEL.map(l => l.id)); assert.equal(ids.size, D.LEBENSMITTEL.length); assert.equal(new Set(D.UEBUNGEN.map(u => u.id)).size, D.UEBUNGEN.length);
for (const l of D.LEBENSMITTEL) { const k = l.p * 4 + l.c * 4 + l.f * 9; assert([l.k, l.p, l.c, l.f].every(Number.isFinite), l.n); assert(l.po.length && l.po.every(x => x[0] && x[1] > 0), l.n); if (Math.abs(k - l.k) > Math.max(18, l.k * .13)) console.log('Prüfen:', l.n, l.k, 'gerechnet', Math.round(k)); }
console.log(D.LEBENSMITTEL.length, 'Lebensmittel,', D.AKTIVITAETEN.length, 'Aktivitäten,', D.UEBUNGEN.length, 'Übungen: alles in Ordnung');
