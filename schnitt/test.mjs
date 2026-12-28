// Prüft den Rechenkern: node schnitt/test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const K = createRequire(import.meta.url)('./kern.js');
const nah = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const bau = () => { const p = K.leer(); p.dateien = { v: { art: 'video', dauer: 10, ton: true }, b: { art: 'bild', dauer: 0 }, m: { art: 'ton', dauer: 30, ton: true } }; p.clips = [K.neuerClip('v', p.dateien.v), K.neuerClip('b', p.dateien.b)]; return p; };

{ const p = bau(); nah(K.laenge(p), 14); p.clips[1].ueb = 1; nah(K.laenge(p), 13); p.clips[1].ueb = 99; nah(K.lage(p)[1].ueb, 2);
  p.clips[1].ueb = 1; assert.equal(K.aktive(K.lage(p), 9.5).length, 2); nah(K.pegel(K.lage(p)[0], 9.999999), 0, 1e-3); nah(K.pegel(K.lage(p)[0], 5), 1); }
{ const p = bau(), c = p.clips[0]; c.tempo = 2; c.aus = 1; const id = K.teile(p, 2); assert.equal(p.clips.length, 3); nah(c.bis, 4); nah(p.clips[1].von, 4); assert.equal(p.clips[1].id, id); assert.equal(c.aus, 0); assert.equal(p.clips[1].aus, 1); nah(K.laenge(p), 9);
  assert.equal(K.teile(p, 2.01), null); }
{ const p = bau(), c = p.clips[0], alt = { ...c }; K.kante(p, c.id, 'l', 3, alt); nah(c.von, 3); K.kante(p, c.id, 'l', -5, alt); nah(c.von, 0); K.kante(p, c.id, 'r', 5, alt); nah(c.bis, 10); K.kante(p, c.id, 'r', -50, alt); nah(c.bis, .1); }
{ const p = bau(), a = K.neuerTon('m', p.dateien.m, 2); a.von = 5; p.ton.push(a); K.kante(p, a.id, 'l', -9, { ...a }); nah(a.start, 0); nah(a.von, 3); const r = K.teile(p, 4, a.id); assert.equal(p.ton[1].id, r); nah(p.ton[1].von, 7); nah(p.ton[1].start, 4); }
{ const p = bau(); const [a, b] = p.clips.map(c => c.id); assert.ok(K.schiebe(p, a, 2)); assert.deepEqual(p.clips.map(c => c.id), [b, a]); assert.ok(!K.schiebe(p, a, 2)); assert.ok(K.schiebe(p, a, 0)); assert.deepEqual(p.clips.map(c => c.id), [a, b]); }
assert.deepEqual(K.masse('16:9', 1080), { w: 1920, h: 1080 }); assert.deepEqual(K.masse('9:16', 720), { w: 720, h: 1280 });
{ const e = K.einpassen({ dreh: 90, zoom: 1 }, 1920, 1080, 1920, 1080, false); nah(e.w, 1080); }
assert.equal(K.zeit(59.96), '1:00,0'); assert.equal(K.zeit(3661.25, 2), '1:01:01,25');

// Ton: Tempo ändert die Länge, nicht die Tonhöhe; Abtastrate wird umgerechnet
async function* sinus(rate, sek, hz) { for (let o = 0, n = Math.round(rate * sek); o < n; o += 1000) { const x = Float32Array.from({ length: Math.min(1000, n - o) }, (_, i) => .5 * Math.sin(2 * Math.PI * hz * (o + i) / rate)); yield { L: x, R: x, rate }; } }
const hoehe = x => { let n = 0; for (let i = 1; i < x.length; i++) if (x[i - 1] < 0 && x[i] >= 0) n++; return n * K.RATE / x.length; };
for (const [rate, v] of [[48000, 1], [44100, 1], [48000, 2], [44100, .5], [32000, 1.5], [48000, 4], [48000, .25]]) {
  const l = new K.Leser(sinus(rate, 4, 440), v), soll = Math.round(4 / v * K.RATE), teile = []; for (let n = 0; n < soll; n += 7000) teile.push((await l.hole(7000)).L);
  const x = Float32Array.from(teile.flatMap(a => [...a])), mitte = x.subarray(4800, soll - 9600);
  nah(hoehe(mitte), 440, 6); nah(Math.max(...mitte.subarray(0, 40000)), .5, .03);
  let sprung = 0; for (let i = 1; i < mitte.length; i++) sprung = Math.max(sprung, Math.abs(mitte[i] - mitte[i - 1])); assert.ok(sprung < .05, `Knacken bei Tempo ${v}: ${sprung}`);
  assert.ok(x.subarray(soll - 6000, soll - 3000).some(y => Math.abs(y) > .2), `Ton endet zu früh bei Tempo ${v}`);
}
{ const p = bau(); p.clips[0].bis = 2; p.clips[1].bis = 1; const a = K.neuerTon('m', p.dateien.m, 1); a.laut = 2; p.ton.push(a);
  const m = new K.Mischer(p, (d, von, bis) => sinus(48000, bis - von, d === 'v' ? 440 : 880)), x = [], n = Math.round(m.ende * K.RATE); while (m.pos < n) x.push(...(await m.block(Math.min(10000, n - m.pos))).L); await m.zu();
  assert.equal(x.length, 3 * 48000); nah(Math.max(...x.slice(10000, 40000)), .5, .01); assert.ok(x.every(y => Math.abs(y) <= 1)); nah(hoehe(Float32Array.from(x.slice(2.2 * 48000))), 880, 5); }
console.log('Alles in Ordnung.');
