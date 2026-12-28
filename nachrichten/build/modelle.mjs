// Neueste Sprachmodelle je Anbieter aus dem öffentlichen Katalog von OpenRouter
const ANBIETER = { chatgpt: /^openai\/(?!gpt-oss)/, claude: /^anthropic\//, deepseek: /^deepseek\//, gemini: /^google\/gemini/, grok: /^(?:x-ai|xai|spacexai)\//, kimi: /^moonshotai\//, mistral: /^mistralai\//, qwen: /^qwen\// };
export const KATALOG = 'https://openrouter.ai/api/v1/models';
export function neueste(katalog, jetzt) {
  const aus = {};
  for (const [id, re] of Object.entries(ANBIETER)) {
    const namen = new Set();
    const l = (katalog.data || []).filter(m => re.test(m.id || '') && !/:/.test(m.id) && m.created > 1.5e9 && m.created * 1000 < jetzt + 864e5)
      .sort((a, b) => b.created - a.created)
      .map(m => ({ n: String(m.name || m.id).replace(/^[^:]{1,25}:\s*/, '').slice(0, 60), z: m.created * 1000 }))
      .filter(m => !namen.has(m.n) && namen.add(m.n)).slice(0, 4);
    if (l.length) aus[id] = l;
  }
  return aus;
}
