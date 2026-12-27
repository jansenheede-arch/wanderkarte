import test from 'node:test';
import assert from 'node:assert/strict';
import '../tresor.js';
test('Nur mit dem richtigen Passwort lesbar', async () => {
  const p = await Tresor.zu({ a: 'Geheime Überschrift' }, 'ein langes Passwort ü');
  assert.ok(!JSON.stringify(p).includes('Geheime'));
  assert.deepEqual(await Tresor.auf(p, 'ein langes Passwort ü'), { a: 'Geheime Überschrift' });
  await assert.rejects(Tresor.auf(p, 'falsch'));
});
