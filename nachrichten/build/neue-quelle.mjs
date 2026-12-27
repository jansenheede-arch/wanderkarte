// Nimmt alle 59 Tage die nächste Quelle aus der Warteliste in zusatz.json auf.
// Nicht erreichbare oder veraltete Quellen rücken ans Ende der Warteliste.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { TAG, zeit } from './logik.mjs';

export const ABSTAND = 59;
export const faellig = (stand, jetzt) => jetzt - Date.parse(stand.zuletzt) >= ABSTAND * TAG;

// Brauchbar: mindestens drei datierte Meldungen, die neueste höchstens 7 Tage alt
export function brauchbar(text, land, jetzt) {
  const z = [...text.matchAll(/<(pubDate|dc:date|published|updated)>([\s\S]*?)<\/\1>/g)].map(m => zeit(m[2].replace(/<!\[CDATA\[|\]\]>/g, ''), land)).filter(t => t > 0 && t < jetzt + TAG / 2);
  return /<(item|entry)[\s>]/.test(text) && z.length >= 3 && Math.max(...z) > jetzt - 7 * TAG;
}
export async function aufnehmen(stand, jetzt, hole) {
  const schlecht = [];
  for (const [i, q] of stand.warteliste.entries()) {
    let gut = false;
    try { gut = true; for (const u of Object.values(q.feeds)) gut &&= brauchbar(await hole(u), q.land, jetzt); } catch { gut = false; }
    if (gut) return { neu: q, stand: { zuletzt: new Date(jetzt).toISOString().slice(0, 10), aktiv: [...stand.aktiv, q], warteliste: [...stand.warteliste.slice(i + 1), ...schlecht] } };
    console.log('Übersprungen:', q.name); schlecht.push(q);
  }
  return { neu: null, stand };
}
const zeilen = l => l.length ? '[\n' + l.map(q => '    ' + JSON.stringify(q)).join(',\n') + '\n  ]' : '[]';
export const schreibe = s => `{\n  "zuletzt": "${s.zuletzt}",\n  "aktiv": ${zeilen(s.aktiv)},\n  "warteliste": ${zeilen(s.warteliste)}\n}\n`;

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const datei = new URL('./zusatz.json', import.meta.url), stand = JSON.parse(await readFile(datei, 'utf8')), jetzt = Date.now();
  if (!faellig(stand, jetzt)) console.log(`Noch nicht fällig. Letzte Aufnahme: ${stand.zuletzt}, Abstand ${ABSTAND} Tage.`);
  else {
    const r = await aufnehmen(stand, jetzt, async u => {
      const a = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RSS-Leser)' }, signal: AbortSignal.timeout(20000) });
      if (!a.ok) throw new Error('HTTP ' + a.status);
      return a.text();
    });
    if (!r.neu) { console.error('Keine Quelle der Warteliste ist brauchbar. Bitte zusatz.json ergänzen.'); process.exit(1); }
    await writeFile(datei, schreibe(r.stand));
    console.log('Neu:', r.neu.name, '– noch auf der Warteliste:', r.stand.warteliste.length);
  }
}
