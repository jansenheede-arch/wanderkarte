// Reine Funktionen ohne Netz – geprüft in logik.test.mjs
import { createHash } from 'node:crypto';

export const TAG = 864e5, MAX_VIDEO = 900;
const ZONE = { russland: '+03:00', indien: '+05:30', suedkorea: '+09:00', china: '+08:00' };

// Wortgrenzen auch für Umlaute
const wort = (s, f = 'iu') => new RegExp(`(?<![\\p{L}])(?:${s})(?![\\p{L}])`, f);
const LAENDER = [
  ['emsland', wort('Emsland\\p{L}*|emsländisch\\p{L}*|Meppen\\p{L}*|Lingen|Papenburg\\p{L}*|Haselünne|Haren|Sögel|Werlte|Dörpen|Lathen|Heede|Meyer[- ]Werft|Salzbergen|Emsbüren|Spelle')],
  ['russland', wort('Russland\\p{L}*|russisch\\p{L}*|Russen?|Putins?|Moskau\\p{L}*|Kremls?|Sankt Petersburg')],
  ['suedkorea', wort('Südkorea\\p{L}*|Seouls?')],
  ['indien', wort('Indiens?|indische\\p{L}*|Neu-Delhi|Delhi|Mumbai|Modis?')],
  ['china', wort('Chinas?|chinesisch\\p{L}*|Chinesen?|Pekings?|Xi Jinping|Hongkongs?|Shanghai')],
  ['usa', wort('USA|US-\\p{L}+|amerikanisch\\p{L}*|Amerikas?|Trumps?|Washingtons?|New York\\p{L}*|Kalifornien|Pentagon|Weiße[ns]? Haus(?:es)?')],
];
// Das zuerst genannte Land gewinnt; Emsland immer
export function landAus(text) {
  let best = null, wo = Infinity;
  for (const [land, re] of LAENDER) {
    const m = re.exec(text);
    if (m && land === 'emsland') return land;
    if (m && m.index < wo) { best = land; wo = m.index; }
  }
  return best;
}

const RUBRIKEN = [
  ['Sport', /\b(?:sports?|cricket|football|soccer|baseball|basketball|olympi\w*|tennis|NBA|NFL|FIFA|K League)\b|Fußball|Bundesliga|Trainer|Spieltag|Handball|Weltcup|Weltmeister|Olympi|Torwart|(?:SV|SC|FC) [A-Z]/iu],
  ['Wirtschaft', /\b(?:economy|economic|business|markets?|stocks?|trade|tariffs?|bank|exports?|inflation|GDP|shares|startup)\b|Wirtschaft|Börse|Aktie|Konzern|Zölle|Unternehmen|Inflation|Werft|Export|Handelskrieg|Milliarden/iu],
  ['Wissen', /\b(?:science|scientists?|space|health|climate|technology|AI|research(?:ers)?|study|virus|satellite)\b|Forsch|Wissenschaft|Studie|Klima|Medizin|Raumfahrt|Weltraum|Künstliche Intelligenz/iu],
  ['Kultur', /\b(?:culture|films?|movies?|music|arts?|books?|museum|actors?|actress|singer|K-pop|festival|theat(?:er|re))\b|Kultur|Konzert|Theater|Museum|Kino|Musik|Schauspieler|Sänger/iu],
  ['Politik', /\b(?:president|minister|government|parliament|election|court|police state|military|war|army|sanctions?|diplomat\w*|senate|congress|party|policy|defen[cs]e|missiles?)\b|Präsident|Minister|Regierung|Parlament|Wahl|Militär|Krieg|Sanktion|Kreistag|Landrat|Partei|Gipfel|Raketen/iu],
];
export const rubrikAus = text => RUBRIKEN.find(([, re]) => re.test(text))?.[0] || 'Panorama';

// Themen des Bereichs „KI“. Bewusst eng: „Autounfall“ ist kein Technikthema.
export const THEMEN = ['KI', 'Autos', 'Roboter', 'Technik'];
const THEMA_RE = {
  KI: [wort('KI|AI|A\\.I\\.|LLMs?|AGI|KI-\\p{L}+|AI-\\p{L}+', 'u'), wort('künstliche\\p{L}* Intelligenz|artificial intelligence|machine learning|Chatbots?|ChatGPT|OpenAI|Anthropic|DeepSeek|Qwen|Gemini|Sprachmodell\\p{L}*|language models?|Nvidia')],
  Autos: [wort('EVs?|BYD|NIO|SAIC', 'u'), wort('Elektroauto\\p{L}*|E-Autos?|Elektrofahrzeug\\p{L}*|electric (?:vehicle|car|truck)s?|Autobauer\\p{L}*|Autohersteller\\p{L}*|auto ?makers?|car ?makers?|Robotaxis?|self-driving|driverless|autonome[sn]? (?:Fahren|Fahrzeuge?)|Tesla|Waymo|Xpeng|Geely|Zeekr|Li Auto|Rivian|Lucid Motors|Hybridauto\\p{L}*')],
  Roboter: [wort('Roboter\\p{L}*|robots?|robotics?|robotik|Humanoide?\\p{L}*|Unitree|Boston Dynamics|Robotaxis?')],
  Technik: [wort('Halbleiter\\p{L}*|semiconductors?|Mikrochips?|chip ?makers?|Chiphersteller\\p{L}*|TSMC|SMIC|Huawei|Xiaomi|Smartphones?|Quantencomputer\\p{L}*|quantum comput\\p{L}+|Drohnenhersteller|DJI|Feststoffbatterie\\p{L}*|solid-state batter\\p{L}+')],
};
export const themenAus = text => THEMEN.filter(t => THEMA_RE[t].some(re => re.test(text)));
export const WERBUNG = /\b(?:deals?|coupons?|discounts?|promo codes?|save (?:up to )?\$|gift guide)\b|\d+% off|\$\d+ off/i;

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß' };
const entities = s => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => {
  if (e[0] !== '#') return ENT[e] ?? m;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
});
export function klartext(s) {
  if (s && typeof s === 'object') s = s['#text'] ?? '';
  s = entities(entities(String(s ?? '')));
  return s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

// Kurzer Anriss: höchstens zwei Sätze, höchstens max Zeichen
export function saetze(s) { return [...new Intl.Segmenter('de', { granularity: 'sentence' }).segment(s)].map(x => x.segment.trim()).filter(Boolean); }
export function kurz(s, max = 240) {
  let aus = '';
  for (const satz of saetze(s).slice(0, 2)) { if (aus && aus.length + satz.length > max) break; aus += (aus ? ' ' : '') + satz; }
  if (aus.length <= max) return aus;
  return aus.slice(0, max).replace(/\s+\S*$/, '').replace(/[,;:–-]$/, '') + ' …';
}

export function zeit(roh, land) {
  let s = klartext(roh);
  if (!s) return NaN;
  if (!/(?:Z|[+-]\d\d:?\d\d|GMT|UTC|[ECMP][SD]T)$/i.test(s)) {
    const m = /^(\d{4})[-/.](\d\d)[-/.](\d\d)[T ](\d\d:\d\d)(:\d\d)?/.exec(s);
    s = m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}${m[5] || ':00'}${ZONE[land] || 'Z'}` : s + ' ' + (ZONE[land] || 'GMT').replace(':', '');
  }
  return Date.parse(s.replace(/\bIST$/, '+0530').replace(/\bKST$/, '+0900'));
}

export const kennung = s => createHash('sha1').update(s).digest('hex').slice(0, 12);

const FUELL = new Set('dass eine einen einem einer eines nach nicht wird werden wurde haben hatte sich über unter gegen beim auch noch mehr sein sind sagt sagte will wollen kann können neue neuen neuer erste ersten zwei drei jahr jahre jahren heute gestern sollen soll ihre ihren seine seinen diese dieser dieses wegen ohne zwischen aber oder bericht'.split(' '));
export const stamm = s => new Set((s.toLowerCase().match(/[\p{L}\d]{4,}/gu) || []).filter(w => !FUELL.has(w)).map(w => w.slice(0, 7)));
export function aehnlich(a, b) {
  let g = 0; for (const w of a) if (b.has(w)) g++;
  return g >= 3 && g / Math.min(a.size, b.size) >= 0.4;
}

// Wichtigkeit: Wie viele Medien berichten? Wie weit oben steht es dort? Wie frisch ist es?
// Gleiche Themen eines Landes werden zusammengelegt: die Hauptmeldung bekommt "auch", die übrigen "doppelt".
export function gewichten(artikel, jetzt) {
  const m = artikel.map(a => stamm(a.t)), gruppe = artikel.map((_, i) => i);
  const wurzel = i => { while (gruppe[i] !== i) i = gruppe[i]; return i; };
  for (let i = 0; i < artikel.length; i++) for (let j = i + 1; j < artikel.length; j++)
    if (artikel[i].l === artikel[j].l && aehnlich(m[i], m[j])) gruppe[wurzel(j)] = wurzel(i);
  const g = new Map();
  artikel.forEach((a, i) => { const w = wurzel(i); g.has(w) ? g.get(w).push(a) : g.set(w, [a]); });
  for (const teil of g.values()) {
    const medien = new Set(teil.map(a => a.q));
    for (const a of teil) {
      const alter = Math.max(0, Math.min(1, (jetzt - a.z) / TAG));
      a.s = +(3 * Math.min(4, medien.size - 1) + Math.max(0, 3 - a.platz * 0.3) + 2 * (1 - alter)).toFixed(2);
      if (a.sp && a.sp !== 'de') a.s = +(a.s + 3).toFixed(2); // im Ausland geschrieben: nach vorn
      delete a.auch; delete a.doppelt;
    }
    teil.sort((x, y) => y.s - x.s);
    if (teil.length > 1) {
      teil[0].auch = [...medien].filter(q => q !== teil[0].q);
      teil.slice(1).forEach(a => a.doppelt = 1);
    }
  }
  return artikel.sort((a, b) => b.s - a.s);
}

// Erkennt missratene Übersetzungen: leer, Endlosschleife, stehen gebliebene fremde Schrift
export function entgleist(aus, ein) {
  if (!aus || !/\p{L}/u.test(aus)) return true;
  if (/[\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hangul}\p{Script=Devanagari}]/u.test(aus)) return true;
  if (aus.length > 60 + ein.length * 6) return true;
  const w = aus.toLowerCase().match(/[\p{L}\d]+/gu) || [], paare = new Map();
  for (let i = 1; i < w.length; i++) { const p = w[i - 1] + ' ' + w[i], n = (paare.get(p) || 0) + 1; if (n > 3) return true; paare.set(p, n); }
  return /(.{1,12})\1{4,}/.test(aus.replace(/\s/g, ''));
}

const UNPASSEND = /Audiodeskription|Gebärdensprache|Originalversion|\(OV\)|\(OmU\)|klare Sprache|Leichte Sprache|Hörfassung|Trailer|vor 20 Jahren/i;
export function videoPasst(v, jetzt) {
  const z = v.timestamp * 1000;
  return v.duration > 15 && v.duration <= MAX_VIDEO && z > jetzt - TAG && z <= jetzt + 6e5
    && /^https:\/\/.+\.mp4(?:\?|$)/.test(v.url_video || '') && !UNPASSEND.test(`${v.topic} ${v.title}`);
}
