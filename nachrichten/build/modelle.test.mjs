import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { neueste } from './modelle.mjs';
const { P, F } = new Function(readFileSync(new URL('../ki.js', import.meta.url), 'utf8') + ';return{P:KI_PROGRAMME,F:KI_FAEHIG}')();
test('Neueste Modelle je Anbieter, ohne Varianten und fremde Modelle', () => {
  const m = (id, name, created) => ({ id, name, created });
  const r = neueste({ data: [m('openai/a', 'OpenAI: Alt', 1.7e9), m('openai/b', 'OpenAI: Neu', 1.75e9), m('openai/b:free', 'OpenAI: Neu (free)', 1.76e9), m('google/gemma', 'Google: Gemma', 1.75e9), m('x-ai/g', 'xAI: G', 1.75e9)] }, 1.8e12);
  assert.deepEqual(r.chatgpt.map(x => x.n), ['Neu', 'Alt']); assert.equal(r.gemini, undefined); assert.equal(r.grok[0].n, 'G');
  assert.deepEqual(neueste({}, 1), {});
});
test('Vergleich ist vollständig und nach dem Alphabet', () => {
  for (const p of P) { assert.deepEqual(Object.keys(p.k), F.map(f => f[0]), p.name); for (const w of Object.values(p.k)) assert.match([w].flat()[0], /^[jtno]$/); new RegExp(p.such); }
  assert.deepEqual(P.map(p => p.name), P.map(p => p.name).sort((a, b) => a.localeCompare(b, 'de')));
});
