import test from 'node:test';
import assert from 'node:assert/strict';
import { landAus, rubrikAus, klartext, kurz, zeit, gewichten, videoPasst, entgleist, themenAus, WERBUNG } from './logik.mjs';

test('Land erkennen', () => {
  assert.equal(landAus('Unfall in Lingen'), 'emsland');
  assert.equal(landAus('Reutlingen feiert'), null);
  assert.equal(landAus('Trump trifft Putin'), 'usa');
  assert.equal(landAus('Putin trifft Trump'), 'russland');
  assert.equal(landAus('Indianer im Museum'), null);
  assert.equal(landAus('Südkoreas Präsident'), 'suedkorea');
  assert.equal(landAus('Nordkorea testet Rakete'), null);
});
test('Rubrik erkennen', () => {
  assert.equal(rubrikAus('India win cricket series'), 'Sport');
  assert.equal(rubrikAus('Kreistag beschließt Haushalt'), 'Politik');
  assert.equal(rubrikAus('Unfall auf der B70'), 'Panorama');
});
test('Text säubern und kürzen', () => {
  assert.equal(klartext('&lt;p&gt;A &amp;amp; B&lt;/p&gt;<img src=x>'), 'A & B');
  assert.equal(klartext({ '#text': 'x' }), 'x');
  assert.ok(kurz('Wort '.repeat(200)).length <= 243);
  assert.equal(kurz('Eins. Zwei. Drei.'), 'Eins. Zwei.');
});
test('Zeiten mit und ohne Zone', () => {
  assert.equal(zeit('2026-12-27 18:00:00', 'suedkorea'), Date.UTC(2026, 11, 27, 9));
  assert.equal(zeit('Sun, 27 Dec 2026 18:00:00 +0530', 'indien'), Date.UTC(2026, 11, 27, 12, 30));
  assert.equal(zeit('2026-12-27T18:00:00+01:00', 'deutschland'), Date.UTC(2026, 11, 27, 17));
  assert.ok(Number.isNaN(zeit('', 'usa')));
});
test('Mehrfach gemeldetes steht oben und nur einmal', () => {
  const z = Date.now(), a = (t, q, platz) => ({ t, q, l: 'usa', z, platz });
  const r = gewichten([a('Katze sitzt im Baum fest', 'A', 0), a('Senat beschließt neuen Haushalt', 'A', 5), a('Senat beschließt Haushalt nach langem Streit', 'B', 4)], z);
  assert.equal(r[0].q, 'B'); assert.deepEqual(r[0].auch, ['A']); assert.equal(r.filter(x => x.doppelt).length, 1);
});
test('Videos: höchstens 15 Minuten und 24 Stunden', () => {
  const j = Date.now(), v = { duration: 900, timestamp: j / 1000 - 60, url_video: 'https://x/y.mp4', topic: 'tagesschau', title: 'x' };
  assert.ok(videoPasst(v, j));
  assert.ok(!videoPasst({ ...v, duration: 901 }, j));
  assert.ok(!videoPasst({ ...v, timestamp: j / 1000 - 90000 }, j));
  assert.ok(!videoPasst({ ...v, title: 'x (Gebärdensprache)' }, j));
});
test('Missratene Übersetzungen fallen auf', () => {
  assert.ok(!entgleist('Präsident besucht Seoul und spricht über Handel', '대통령 서울 방문 무역 논의'));
  assert.ok(entgleist('', 'x')); assert.ok(entgleist('Der Mann и ушел', 'x'));
  assert.ok(entgleist('das ist das ist das ist das ist das ist', 'Привет мир как дела'));
  assert.ok(entgleist('nein, nein, nein, nein, nein, nein, nein', 'नमस्ते दुनिया कैसे हो'));
});
test('Im Ausland Geschriebenes steht vor deutscher Presseschau', () => {
  const z = Date.now(), r = gewichten([{ t: 'Erste Sache hier', q: 'A', l: 'china', sp: 'de', z, platz: 0 }, { t: 'Ganz anderes Thema', q: 'B', l: 'china', sp: 'zh', z, platz: 3 }], z);
  assert.equal(r[0].q, 'B');
});
test('Themen für den Bereich KI', () => {
  assert.deepEqual(themenAus('China zeigt KI-Modell von DeepSeek'), ['KI']);
  assert.deepEqual(themenAus('Tesla baut humanoide Roboter'), ['Autos', 'Roboter']);
  assert.deepEqual(themenAus('Autounfall auf der Autobahn, Kind verletzt'), []);
  assert.deepEqual(themenAus('He said Kim paid; ein kleiner Kinofilm'), []);
  assert.ok(WERBUNG.test('Best EV deals this week')); assert.ok(!WERBUNG.test('Trump deutet Einigung an'));
});
