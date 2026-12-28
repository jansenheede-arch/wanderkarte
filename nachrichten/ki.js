'use strict';
// Vergleich der KI-Programme. Von Hand gepflegt: nach Änderungen STAND anpassen.
// Werte: j = ja, t = teilweise, n = nein, o = nicht belegt. Optional mit Erklärung: ['t', 'nur mit Abo'].
// Neueste Modelle und Meldungen kommen automatisch vom Sammler.
const KI_STAND = '2026-12-28';
const KI_FAEHIG = [['bild', 'Bilder erstellen', 'Bilder'], ['video', 'Videos erstellen', 'Videos'], ['stimme', 'Gespräch mit Stimme', 'Stimme'], ['web', 'Im Internet suchen', 'Suche'],
  ['datei', 'Fotos und Dateien verstehen', 'Dateien'], ['code', 'Programmieren', 'Code'], ['doku', 'Dokumente und Präsentationen erstellen', 'Dokumente'], ['agent', 'Aufgaben selbstständig erledigen', 'Aufgaben']];
const KI_PROGRAMME = [ // nach dem Alphabet
  { id: 'chatgpt', name: 'ChatGPT', firma: 'OpenAI, USA', gratis: 'Kostenlos nutzbar, mit Grenzen', such: 'ChatGPT|OpenAI|GPT-\\d', url: 'https://chatgpt.com/pricing/',
    k: { bild: 'j', video: ['n', 'Sora wurde im April 2026 eingestellt'], stimme: 'j', web: 'j', datei: 'j', code: ['j', 'kostenlos nur begrenzt'], doku: ['t', 'Arbeiten in Apps und Dateien mit Abo'], agent: ['t', 'mit Abo'] } },
  { id: 'claude', name: 'Claude', firma: 'Anthropic, USA', gratis: 'Kostenlos nutzbar, mit Grenzen', such: 'Claude|Anthropic', url: 'https://claude.com/pricing',
    k: { bild: ['n', 'keine Fotos oder Gemälde, nur selbst programmierte Grafiken'], video: ['n', 'nur programmierte Animationen'], stimme: 'j', web: 'j', datei: 'j', code: ['j', 'Programmierhelfer Claude Code mit Abo'], doku: 'j', agent: ['t', 'im Browser mit Abo'] } },
  { id: 'copilot', name: 'Copilot', firma: 'Microsoft, USA', gratis: 'Kostenlos nutzbar, mit Grenzen', such: 'Copilot', url: 'https://www.microsoft.com/de-de/microsoft-copilot/for-individuals',
    k: { bild: 'j', video: 'o', stimme: 'j', web: 'j', datei: 'j', code: 'o', doku: ['t', 'in Word, Excel und PowerPoint mit Abo'], agent: ['t', 'mit Abo'] } },
  { id: 'deepseek', name: 'DeepSeek', firma: 'DeepSeek, China', gratis: 'Kostenlos nutzbar', such: 'DeepSeek', url: 'https://www.deepseek.com/',
    k: { bild: 'o', video: 'o', stimme: ['t', 'laut Medienberichten'], web: 'j', datei: 'j', code: 'j', doku: 'o', agent: 'o' } },
  { id: 'gemini', name: 'Gemini', firma: 'Google, USA', gratis: 'Kostenlos nutzbar, mit Grenzen', such: 'Gemini|DeepMind', url: 'https://gemini.google/subscriptions/',
    k: { bild: 'j', video: ['j', 'kurze Clips, kostenlos nur begrenzt'], stimme: 'j', web: 'j', datei: 'j', code: 'j', doku: 'j', agent: ['t', 'je nach Gerät und Land'] } },
  { id: 'grok', name: 'Grok', firma: 'xAI, USA', gratis: 'Kostenlos nutzbar, mit Grenzen', such: 'Grok|xAI|SpaceXAI', url: 'https://x.ai/pricing',
    k: { bild: 'j', video: ['j', 'bis 15 Sekunden'], stimme: 'j', web: ['j', 'auch in Beiträgen auf X'], datei: 'j', code: 'j', doku: 'o', agent: ['t', 'kostenlos nur begrenzt'] } },
  { id: 'kimi', name: 'Kimi', firma: 'Moonshot, China', gratis: 'Grundfunktionen kostenlos', such: 'Kimi|Moonshot', url: 'https://www.kimi.com/en/help/others/capability',
    k: { bild: ['t', 'über Zusatzmodule'], video: ['t', 'über Zusatzmodule, bis 12 Sekunden'], stimme: 'j', web: 'j', datei: 'j', code: 'j', doku: ['j', 'voller Umfang mit Abo'], agent: ['t', 'voller Umfang mit Abo'] } },
  { id: 'mistral', name: 'Mistral Vibe', firma: 'Mistral, Frankreich', gratis: 'Kostenlos nutzbar, mit Grenzen', such: 'Mistral', url: 'https://mistral.ai/pricing/', zusatz: 'Hieß früher Le Chat.',
    k: { bild: 'j', video: 'o', stimme: 'j', web: 'j', datei: 'j', code: 'j', doku: 'o', agent: ['t', 'große Aufgaben mit Abo'] } },
  { id: 'qwen', name: 'Qwen', firma: 'Alibaba, China', gratis: 'Kostenlos nutzbar', such: 'Qwen|Alibaba', url: 'https://qwen.ai/',
    k: { bild: 'j', video: 'j', stimme: 'j', web: 'o', datei: 'j', code: 'j', doku: 'o', agent: ['t', 'am Computer'] } },
];
