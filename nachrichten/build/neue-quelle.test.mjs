import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faellig, aufnehmen, brauchbar, schreibe } from './neue-quelle.mjs';
import { QUELLEN } from './quellen.mjs';
const j = Date.UTC(2027, 1, 24, 12), feed = t => `<rss>${`<item><pubDate>${new Date(t).toUTCString()}</pubDate></item>`.repeat(3)}</rss>`;
const q = n => ({ name: n, land: 'usa', art: 'zeitung', sprache: 'en', feeds: { auto: 'https://' + n } });
test('Fällig nach genau 59 Tagen', () => {
  assert.ok(!faellig({ zuletzt: '2026-12-27' }, Date.UTC(2027, 1, 23, 23)));
  assert.ok(faellig({ zuletzt: '2026-12-27' }, Date.UTC(2027, 1, 24)));
});
test('Eine Quelle kommt dazu, kaputte rücken nach hinten', async () => {
  const s = { zuletzt: '2026-12-27', aktiv: [], warteliste: ['a', 'b', 'c'].map(q) };
  const r = await aufnehmen(s, j, async u => { if (u.endsWith('a')) throw 0; return feed(j - 36e5); });
  assert.equal(r.neu.name, 'b'); assert.equal(r.stand.zuletzt, '2027-02-24');
  assert.deepEqual(r.stand.warteliste.map(x => x.name), ['c', 'a']);
  assert.deepEqual(JSON.parse(schreibe(r.stand)), r.stand);
  assert.equal((await aufnehmen(s, j, async () => '')).neu, null);
});
test('Veraltete Feeds sind unbrauchbar', () => assert.ok(!brauchbar(feed(j - 30 * 864e5), 'usa', j)));
test('Warteliste ist vollständig und ohne Doppelte', () => {
  const s = JSON.parse(readFileSync(new URL('./zusatz.json', import.meta.url))), n = [...QUELLEN, ...s.warteliste].map(x => x.name);
  assert.equal(new Set(n).size, n.length);
  for (const x of s.warteliste) assert.ok(x.land && x.art && x.sprache && Object.values(x.feeds).every(u => u.startsWith('https://')), x.name);
});
