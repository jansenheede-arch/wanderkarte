import test from 'node:test';
import assert from 'node:assert/strict';
import { baueWetter, trendTage } from './wetter.mjs';
const tag = i => new Date(Date.UTC(2026, 11, 28 + i)).toISOString().slice(0, 10), n = (k, f) => Array.from({ length: k }, (_, i) => f(i));
const v = { daily: { time: n(16, tag), weather_code: n(16, i => i === 15 ? null : 3), temperature_2m_max: n(16, () => 5.4), temperature_2m_min: n(16, () => -.4), precipitation_sum: n(16, () => 1), precipitation_probability_max: n(16, () => 40), wind_gusts_10m_max: n(16, () => 30.2), sunrise: n(16, i => tag(i) + 'T08:40'), sunset: n(16, i => tag(i) + 'T16:20') },
  hourly: { time: n(384, i => `${tag(Math.floor(i / 24))}T${String(i % 24).padStart(2, '0')}:00`), temperature_2m: n(384, () => 3), weather_code: n(384, () => 3), precipitation_probability: n(384, () => 10) } };
const e = { hourly: { time: n(22 * 8, i => `${tag(Math.floor(i / 8))}T${String(i % 8 * 3).padStart(2, '0')}:00`) } };
n(10, m => { const s = m ? '_member0' + m : ''; e.hourly['temperature_2m' + s] = n(176, i => i % 8 + m); e.hourly['precipitation' + s] = n(176, () => m < 6 ? 1 : 0); e.hourly['cloud_cover' + s] = n(176, () => 90); });
test('21 Tage lückenlos, ab Tag 16 Trend mit Spanne', () => {
  const w = baueWetter(v, e, 1);
  assert.deepEqual(w.tage.map(t => t.d), n(22, tag));
  assert.ok(!w.tage[14].trend); assert.ok(w.tage[15].trend && w.tage[20].trend);
  assert.equal(Object.is(w.tage[0].min, -0) ? 0 : w.tage[0].min, 0); assert.equal(w.std.length, 72);
});
test('Trend: Mittel, Spanne, Regenanteil', () => {
  const t = trendTage(e)[tag(20)];
  assert.equal(t.p, 60); assert.equal(t.c, 61); assert.deepEqual(t.maxs, [8, 15]); assert.equal(t.min, 5);
});
test('Ohne Trend bleibt die normale Vorhersage', () => assert.equal(baueWetter(v, null, 1).tage.length, 15));
