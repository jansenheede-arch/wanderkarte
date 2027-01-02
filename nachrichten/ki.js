'use strict';
// Vergleich der KI-Programme. Von Hand gepflegt: nach Änderungen STAND anpassen.
// Werte: [Wert, Erklärung, Punkte, geschätzt]. Wert: j = ja, t = teilweise, n = nein, o = nicht belegt (n und o ohne Punkte).
// Punkte 1 bis 10 (10 = am besten) bewerten die Güte im Vergleich zu den anderen, aus Ranglisten und Tests.
// Vierter Wert 1 = Schätzung, weil kein direkter Vergleichstest vorlag; die App zeigt dann „ca.“.
// Grundlagen 2. Januar 2027: arena.ai (Bilder, Videos, Suche, Bildverständnis, Dokumente, Agenten), Artificial Analysis und
// Terminal-Bench (Code), noxi.ai (Präsentationen), felloai.com und nexframeai.io (Stimme), izzedo.chat und aierfolg.de (Aufgaben, Verfügbarkeit).
// Neueste Modelle und Meldungen kommen automatisch vom Sammler.
const KI_STAND = '2027-01-02';
const KI_FAEHIG = [['bild', 'Bilder erstellen', 'Bilder'], ['video', 'Videos erstellen', 'Videos'], ['stimme', 'Gespräch mit Stimme', 'Stimme'], ['web', 'Im Internet suchen', 'Suche'],
  ['datei', 'Fotos und Dateien verstehen', 'Dateien'], ['code', 'Programmieren', 'Code'], ['doku', 'Dokumente und Präsentationen erstellen', 'Dokumente'], ['agent', 'Aufgaben selbstständig erledigen', 'Aufgaben']];
const KI_PROGRAMME = [ // nach dem Alphabet
  { id: 'chatgpt', name: 'ChatGPT', firma: 'OpenAI, USA', gratis: 'Kostenlos nutzbar, mit Grenzen', such: 'ChatGPT|OpenAI|GPT-\\d', url: 'https://chatgpt.com/pricing/',
    k: { bild: ['j', 'Platz 1 der Bilder-Rangliste von Arena', 10], video: ['n', 'Sora wurde im April 2026 eingestellt'], stimme: ['j', 'in mehreren Vergleichen vorn', 10], web: ['j', '', 9], datei: ['j', 'Platz 1 bei Bildern und Dokumenten', 10], code: ['j', 'mit dem Programmierhelfer Codex, kostenlos nur begrenzt. Gleichauf mit Claude: Je nach Test liegt einer von beiden vorn.', 9], doku: ['t', 'Arbeiten in Apps und Dateien mit Abo', 9], agent: ['t', 'voller Umfang mit Abo', 9] } },
  { id: 'claude', name: 'Claude', firma: 'Anthropic, USA', gratis: 'Kostenlos nutzbar, mit Grenzen', such: 'Claude|Anthropic', url: 'https://claude.com/pricing',
    k: { bild: ['n', 'keine Fotos oder Gemälde, nur selbst programmierte Grafiken'], video: ['n', 'nur programmierte Animationen'], stimme: ['j', 'gut, klingt aber weniger natürlich als ChatGPT', 8], web: ['j', '', 9], datei: ['j', 'knapp hinter ChatGPT', 9], code: ['j', 'mit dem Programmierhelfer Claude Code, nur mit Abo. Gleichauf mit ChatGPT: Je nach Test liegt einer von beiden vorn.', 9], doku: ['j', '', 9], agent: ['t', 'voller Umfang mit Abo', 9] } },
  { id: 'copilot', name: 'Copilot', firma: 'Microsoft, USA', gratis: 'Kostenlos nutzbar, mit Grenzen', such: 'Copilot', url: 'https://www.microsoft.com/de-de/microsoft-copilot/for-individuals',
    k: { bild: ['j', 'Microsofts Bildmodell liegt auf Platz 6 bei Arena', 9], video: 'o', stimme: ['j', 'einfacher als bei ChatGPT und Gemini', 6, 1], web: ['j', '', 7, 1], datei: ['j', '', 7, 1], code: 'o', doku: ['t', 'in Word, Excel und PowerPoint mit Abo', 8], agent: ['t', 'mit Abo, die Funktion Cowork gibt es in Deutschland noch nicht', 4, 1] } },
  { id: 'deepseek', name: 'DeepSeek', firma: 'DeepSeek, China', gratis: 'Kostenlos nutzbar', such: 'DeepSeek', url: 'https://www.deepseek.com/',
    k: { bild: 'n', video: 'n', stimme: ['t', 'laut Medienberichten', 3, 1], web: ['j', '', 6, 1], datei: ['j', '', 5, 1], code: ['j', '', 6, 1], doku: ['t', 'kaum eigene Funktionen für Präsentationen', 3], agent: 'o' } },
  { id: 'gemini', name: 'Gemini', firma: 'Google, USA', gratis: 'Kostenlos nutzbar, mit Grenzen', such: 'Gemini|DeepMind', url: 'https://gemini.google/subscriptions/',
    k: { bild: ['j', '', 8], video: ['j', 'Platz 1 der Video-Rangliste von Arena, kurze Clips', 10], stimme: ['j', 'auch kostenlos sehr gut', 9], web: ['j', '', 8, 1], datei: ['j', '', 9], code: ['j', '', 8], doku: ['j', 'am besten in Google Docs und Präsentationen', 7], agent: ['t', 'starkes Modell, aber der Aufgaben-Modus fehlt in der EU', 5, 1] } },
  { id: 'grok', name: 'Grok', firma: 'xAI, USA', gratis: 'Kostenlos nutzbar, mit Grenzen', such: 'Grok|xAI|SpaceXAI', url: 'https://x.ai/pricing',
    k: { bild: ['j', '', 8], video: ['j', 'bis 15 Sekunden', 9], stimme: ['j', '', 8], web: ['j', 'auch in Beiträgen auf X', 8], datei: ['j', '', 7, 1], code: ['j', '', 6], doku: ['t', 'Präsentationen', 8], agent: ['t', 'kostenlos nur begrenzt', 6] } },
  { id: 'kimi', name: 'Kimi', firma: 'Moonshot, China', gratis: 'Grundfunktionen kostenlos', such: 'Kimi|Moonshot', url: 'https://www.kimi.com/en/help/others/capability',
    k: { bild: ['t', 'über Zusatzmodule', 4, 1], video: ['t', 'über Zusatzmodule, bis 12 Sekunden', 4, 1], stimme: ['j', '', 5, 1], web: ['j', '', 7, 1], datei: ['j', '', 7, 1], code: ['j', '', 7, 1], doku: ['j', 'stark bei Präsentationen, voller Umfang mit Abo', 9], agent: ['t', 'voller Umfang mit Abo', 7, 1] } },
  { id: 'mistral', name: 'Mistral Vibe', firma: 'Mistral, Frankreich', gratis: 'Kostenlos nutzbar, mit Grenzen', such: 'Mistral', url: 'https://mistral.ai/pricing/', zusatz: 'Hieß früher Le Chat.',
    k: { bild: ['j', '', 6, 1], video: 'o', stimme: ['j', '', 5, 1], web: ['j', '', 6, 1], datei: ['j', '', 6, 1], code: ['j', '', 6, 1], doku: ['t', 'Tabellen und Präsentationen', 7], agent: ['t', 'große Aufgaben mit Abo', 6, 1] } },
  { id: 'qwen', name: 'Qwen', firma: 'Alibaba, China', gratis: 'Kostenlos nutzbar', such: 'Qwen|Alibaba', url: 'https://qwen.ai/',
    k: { bild: ['j', '', 8], video: ['j', 'Modell Wan, ebenfalls von Alibaba', 9], stimme: ['j', '', 6, 1], web: ['j', 'Modell weit oben in der Suche-Rangliste von Arena', 8, 1], datei: ['j', '', 7, 1], code: ['j', '', 6, 1], doku: ['t', 'wenige eigene Funktionen für Präsentationen', 4], agent: ['t', 'am Computer', 5, 1] } },
];
