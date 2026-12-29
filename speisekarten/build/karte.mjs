// Liest aus Textzeilen einer Webseite oder PDF die Gerichte mit Preisen. Reine Funktionen, siehe karte.test.mjs.

const ZAHL = String.raw`\d{1,3}[.,]\d{2}(?!\d|[.,]\d|\s*(?:%|uhr|uur|u\b|km|kg|ml|cl|liter|ltr|l\b|g\b|h\b|m\b))`;
const WAEHR = String.raw`(?:€|euro?\b)`;
const PREIS = new RegExp(String.raw`${WAEHR}\s*(\d{1,3}(?:[.,]\d{1,2})?)(?:,?\s?[-–]+)?(?![\d.,]*\d)|(?<![\d.,:/])(\d{1,3}(?:[.,]\d{1,2})?)(?:,?[-–]+)?\s*${WAEHR}|(?<![\d.,:/+])(${ZAHL})|(?<![\d.,:/])(\d{1,3}),[-–]+`, 'gi');
export const NICHT = /zimmer|geschlossen|gesloten|geöffnet|geopend|reservier|reserver|bezorg|verloopt|preisvergleich|booking\.com|expedia|social deal|teilnehmer|deelnemer|räumlichkeit|aufpreis|meerprijs|aufschlag|toeslag|alle preise|alle prijzen|anmeldung|aanmeld|(?:bruiloft|hochzeit)s?(?:paket|arrang)|urlaub\b|vakantie|wochen?tag|^(?:[\W\d]*)(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag|januar|februar|feiertag)|übernacht|overnacht|\bnacht\b|kamer\b|gutschein|cadeau|warenkorb|winkelw|liefer(kosten|geb|zeit)|bezorgkosten|mindest(bestell)?|minim(um|ale)|bestellwert|versand|gesamt|zwischensumme|totaal|subtota|\bmiete|verhuur|\bhuur|stellplatz|camping|fahrrad|parken|kurtaxe|endreinigung|haustier|gratis ab|gratis vanaf|öffnungszeit|openingstijd|telefon|steuernummer|copyright|©|stundenlohn|stunde\b|\bper uur|tickets?\b|eintritt|entree\b|spenden|iban/i;
const FUELL = /^(ab|vanaf|voor|für|v\.?a\.?|je|à|nur|preis|prijs|euro?|eur|€|portion|stück|p\.?\s?p\.?|pers\.?|personen|p\. ?p\.?|pro pers\.?|pro person|per persoon|klein|groß|gross|groot|normal|inkl\.?|\W*)$/i;
const GRUPPE = /^(vorspeisen?|voorgerecht|hauptgericht|hoofdgerecht|nachspeise|nachtisch|dessert|nagerecht|suppen?|soepen?|salate?\b|salades?\b|pizza|pizzen|pasta|nudel|schnitzel|fisch|vis\b|visgerecht|fleisch|vlees|steaks?|burger|hamburger|döner|dürüm|grill|gyros|vegetari|vegan|vegetarisch|kinder|getränke|drank|alkoholfreie|heiße getränke|warme dranken|wein|wijn|bier|snacks?\b|beilagen|bijgerecht|saucen|soßen|sauzen|frühstück|ontbijt|lunch|brunch|mittag|kuchen|gebak|eis|ijs|aufl[aä]uf|überbacken|tapas|pannenkoek|pfannkuchen|flammkuchen|menüs?\b|menu|baguette|broodje|belegte|tellergerichte|spezialit|specialiteit|sushi|maki|nigiri|reis|rijst|bami|nasi|mihoen|ente|huhn|hähnchen|kip|rind|schwein|lamm|extras|klassiker|saison|empfehlung|borrel|friet|pommes|patat)/i;

// Bedienelemente und Hinweise der Bestellseiten, die kein Teil der Karte sind
const STOER = /\(?(?:inkl\.?|incl\.?|zzgl\.?)?\s*(?:pfand|statiegeld)\s*\(?\s*(?:€\s*)?\d+[.,]\d+\s*€?\s*\)?\)?|\bhinzufügen\b|\btoevoegen( aan (winkel(wagen|mand)|bestelling))?\b|in den warenkorb|<[^>]*>/gi;
// Uhrzeiten („11.30 - 14.00 Uhr“) und Daten („28.12.“) sehen sonst aus wie Preise
const ZEIT = /\b\d{1,2}[.:]\d{2}\s*(?:uhr|uur|u\.?|h)?\s*(?:[-–]|bis|tot|t\/m|und|en)\s*\d{1,2}[.:]\d{2}\s*(?:uhr|uur|u\b|h\b)|\b\d{1,2}[.:]\d{2}\s*(?:uhr|uur|u\b|h\b)|\b(?:ab|vanaf|von|van|bis|tot|vom|zum|am)\s+\d{1,2}[.:]00\b(?!\s*€)|\b[0-3]?\d\.[01]?\d\.(?:\s*(?:20)?\d\d\b)?(?:\s*[-–]\s*[0-3]?\d\.[01]?\d\.(?:\s*(?:20)?\d\d\b)?)?/gi;
const MENGE = new Set([.1, .2, .25, .3, .33, .4, .5, .7, .75, 1]);
export const saeubern = s => s.replace(STOER, ' ').replace(ZEIT, m => /€/.test(m) ? m : ' ').replace(/\s+/g, ' ').trim();

export function preise(zeile) {
  const p = [], rest = zeile.replace(PREIS, (g, a, b, c, d) => {
    const w = parseFloat((a || b || c || d).replace(',', '.'));
    if (!(w >= .3 && w <= 250)) return g;
    p.push(w); return ' \u0001 ';
  });
  // Füllmengen („0,33 / 0,5“) neben echten Preisen und doppelt angezeigte Preise weglassen
  const q = p.length > 1 && p.some(x => x > 1) ? p.filter((x, i) => !MENGE.has(x) && (i === 0 || x !== p[i - 1])) : p;
  return { p: q.length ? q : p.slice(0, 1), rest: q.length ? rest : zeile };
}

// Glatte Beträge ab 75 sind fast immer Gerichtnummern oder verlorene Kommas; ein Bruchteil des ersten Preises ist ein Aufpreis
const GROSS = /pers|platte|schotel|schaal|menu|menü|gang|buffet|büffet|salad|salat|box|\d\s*(?:st|cl|l\b)|fl\.|fles|flasche|champag/i;
export const sieben = (p, text) => { const q = p.filter(x => !(x >= 75 && x % 1 === 0) || GROSS.test(text)); return q.filter((x, i) => !i || q[0] >= 20 || x >= q[0] / 3); };

export function putzen(s) {
  return s.replace(/\u0001/g, ' ').replace(/[.…_·]{3,}/g, ' ').replace(/[\u200b-\u200f\ufeff\u00ad]/g, '')
    .replace(/\(\s*(?:[a-z]{1,2}|\d{1,2})(?:\s*[,;/+.\s]\s*(?:[a-z]{1,2}|\d{1,2}))*\s*,?\s*\)/gi, m => /[a-zäöü]{3}/i.test(m) ? m : ' ')     // Allergene in Klammern
    .replace(/(?:\s|^)(?:[A-Za-z]|\d{1,2})(?:\s?[,/]\s?(?:[A-Za-z]|\d{1,2}))+\s*$/g, ' ')                                           // … und ohne Klammern am Ende
    .replace(/\b(?:in|je)?\s*(?:€|EUR|Euro)\s*$/i, ' ').replace(/[\s|–\-:/,;*=+(°]+$/, '').replace(/^[\s|–\-:/,;*=•›»✓).+&]+/, '').replace(/\s+/g, ' ').trim();
}
const nummer = s => { const m = s.match(/^(?:Nr\.?\s*)?([A-Z]?\d{1,3}[a-z]?)\s*(?:[.):]\s*|\s+)(?=\D{3}|\d+[.,]?\d*\s*pers)(?!x\b|er\b|cm\b|g\b|ml\b|cl\b|l\b|Stk|Stück|st\.|Kugel|Scheibe|Personen|persone)/i); return m ? [m[1], s.slice(m[0].length)] : ['', s]; };
const istZutaten = s => (s.match(/\s(?:[I|~·]|l)\s/g) || []).length >= 2;
export const beschreibt = s => istZutaten(s) || /^[a-zäöü(]/.test(s) && !/^[a-z][A-Z]/.test(s) || /^(mit|met|dazu|serviert|geserveerd|aus|auf|inkl|und|in |wahlweise|keuze|tomaten(sauce|saus|soße),)/i.test(s) || (s.match(/,/g) || []).length >= 2 || s.length > 70;
const MUELL = /^(zoeken|suchen?|filters?|sortieren|sorteren|speisekarten?|menukaart|unsere (speise)?karte|hier klicken.*|titel|prijs|preisliste|beliebt|nieuw|neu!?|home|gallery|mehr|meer|lees meer|mehr lesen|details|allergene.*|zusatzstoffe.*|contact|kontakt|checkboxen|alle|info.*|bestellen|online bestellen|bestel( nu)?)$/i;
// Nur ein Oberbegriff („Voorgerechten“, „Heißgetränke“), kein Gericht
const REIN = /^(voorgerechten|hoofdgerechten|nagerechten|vorspeisen|hauptgerichte|desserts?|nachspeisen|soepen|suppen|salades|salate|snacks|heißgetränke|warme getränke|softgetränke|getränke|dranken|frisdranken|warme dranken|koude dranken|koud|warm|kalt|kalte vorspeisen|warme vorspeisen|wraps|burgers|unsere .{3,20}|pizza'?s|pizzen|pasta'?s|türkische klassiker|street snacks|side dishes|kindergerichte|kindermenu'?s|beilagen|bijgerechten)$/i;
const echt = s => (s.match(/[a-zäöüéèß]/gi) || []).length >= 3;

/** zeilen: [{t, g (Schriftgröße), f (fett), h (Überschrift), a (Absatz davor)}] → [{name, gerichte:[{n, b, p, nr}]}] */
export function gerichte(zeilen) {
  const gruppen = []; let akt = null, puffer = [], letztes = null;
  const gruppe = n => { akt = { name: n, gerichte: [] }; gruppen.push(akt); };
  const gewicht = z => (z.g || 0) + (z.f ? 2 : 0) + (z.h ? 4 : 0);
  const beschreiben = t => { if (letztes && !letztes.b && echt(t) && t.length < 300) letztes.b = t; else if (letztes?.b && beschreibt(t) && letztes.b.length + t.length < 260) letztes.b += ' ' + t; };
  const lege = (n, b, p) => {
    let [nr, name] = nummer(putzen(n)); name = putzen(name); b = putzen(b || '');
    if (name.length > 90) { const m = name.match(/^(.{4,70}?)(?:\s[-–]\s|,\s|:\s|\s(?=mit |met ))(.*)$/); if (m) { name = m[1]; b = (m[2] + ' ' + b).trim(); } }
    if (!echt(name) || name.length > 110 || NICHT.test(name) || FUELL.test(name) || MUELL.test(name)) return false;
    p = sieben(p, name + ' ' + b); if (!p.length) return false;
    if (!akt) gruppe('');
    akt.gerichte.push(letztes = { n: name, p: p.slice(0, 5), ...(b && echt(b) ? { b: b.slice(0, 300) } : {}), ...(nr ? { nr } : {}) });
    return true;
  };
  for (const z of zeilen) {
    const roh = saeubern(z.t); if (!roh || MUELL.test(putzen(roh))) continue;
    if (roh.length > 600 || roh.length > 170 && preise(roh).p.length === 1 && /[.!?]\s+[A-ZÄÖÜ]/.test(roh) && !/^.{3,70}?\d\s*€?\s*$/.test(roh)) { puffer = []; continue; }
    const { p, rest } = preise(roh);
    if (!p.length) { puffer.push({ ...z, t: roh }); if (puffer.length > 8) puffer.shift(); continue; }
    if (NICHT.test(roh) && !/schnitzel|suppe|salat|pizza/i.test(roh)) { puffer = []; letztes = null; continue; }
    const text = putzen(rest), eigen = echt(text) && !FUELL.test(text) && !/^(\d+\s*)?(klein|gro(ß|ss|ot)|normaal|normal|medium|mittel|[ØO]?\s*\d+\s*(cm|st|stk|stück|stuks)|[SMLX]{1,3}|\d+[.,]?\d*\s*(l|cl|ml|g|gr))\b[\s\S]{0,12}$/i.test(text);
    if (eigen && !(beschreibt(text) && /^[a-zäöü(]/.test(text) && puffer.length && !z.zeilenweise)) {
      // „Name … Preis“ in einer Zeile. Davor stehen: Beschreibung des letzten Gerichts und/oder eine Überschrift.
      let k = -1; for (let i = puffer.length - 1; i >= 0; i--) if (istGruppe(puffer[i], z)) { k = i; break; }
      if (k >= 0) { beschreiben(puffer.slice(0, k).filter(x => beschreibt(x.t)).map(x => x.t).join(' ')); gruppe(putzen(puffer[k].t)); letztes = null; }
      else if (puffer.length) beschreiben(puffer.map(x => x.t).join(' '));
      const teile = rest.split('\u0001').map(putzen).filter(x => echt(x) && !FUELL.test(x));
      // Mehrere vollständige „Name Preis“-Paare in einer Zeile
      const paare = [...rest.matchAll(/([^\u0001]+)\u0001/g)].map(m => putzen(m[1]));
      if (p.length > 1 && paare.length === p.length && paare.every(x => echt(x) && !FUELL.test(x) && x.length > 4 && !/^(klein|gro|normal|mit |met |oder |of |als )/i.test(x))) paare.forEach((n, i) => lege(n, '', [p[i]]));
      else lege(teile[0] || text, teile.slice(1).join(' '), p);
      puffer = [];
    } else {
      // Preis steht allein: Der Name steht in einer der Zeilen davor.
      let q = puffer.filter(x => !FUELL.test(putzen(x.t)) && (echt(x.t) || /^[A-Z]?\d{1,3}[a-z]?\.?$/.test(x.t)));
      if (!q.length) { if (letztes && letztes.p.length < 5 && !letztes.fertig) letztes.p.push(...p.filter(x => !letztes.p.includes(x) && !MENGE.has(x))); puffer = []; continue; }
      let i = q.length - 1; const max = Math.max(...q.slice(-4).map(gewicht));
      // Name = schwerste Zeile, die am nächsten am Preis steht; bei Gleichstand die erste, die nicht nach Beschreibung klingt
      const vorne = Math.max(0, q.length - 5); let wahl = -1;
      if (q.some((x, j) => j >= vorne && gewicht(x) < max)) { for (i = q.length - 1; i >= vorne; i--) if (gewicht(q[i]) === max && echt(q[i].t)) { wahl = i; break; }
        // Die schwerste Zeile kann die Gruppen-Überschrift sein, wenn danach noch eine mittlere folgt
        if (wahl >= 0) { const nach = q.slice(wahl + 1), m2 = Math.max(0, ...nach.map(gewicht)); const n2 = nach.findIndex(x => gewicht(x) === m2 && echt(x.t) && !beschreibt(x.t)); if (GRUPPE.test(q[wahl].t) && n2 >= 0 && !/\s(mit|met)\s/.test(q[wahl].t)) wahl += 1 + n2; } }
      if (wahl < 0) { for (let j = q.length - 1; j >= vorne; j--) if (echt(q[j].t) && !beschreibt(q[j].t)) { wahl = j; if (j === q.length - 1 || q[j].a || gewicht(q[j]) > gewicht(q[j + 1] || {})) break; } }
      if (wahl < 0) wahl = q.findLastIndex(x => echt(x.t));
      if (wahl < 0) { puffer = []; continue; }
      // Ein reiner Oberbegriff ist kein Gericht, wenn danach noch ein Name folgt
      while (wahl < q.length - 1 && REIN.test(putzen(q[wahl].t)) && echt(q[wahl + 1].t) && !/^[a-zäöü(]/.test(q[wahl + 1].t)) wahl++;
      const vor = q.slice(0, wahl), k = vor.findLastIndex(x => istGruppe(x, q[wahl]));
      if (k >= 0) { gruppe(putzen(vor[k].t)); letztes = null; } else if (vor.length) beschreiben(vor.filter(x => beschreibt(x.t)).map(x => x.t).join(' '));
      const nr = wahl > 0 && /^[A-Z]?\d{1,3}[a-z]?\.?$/.test(q[wahl - 1].t) ? q[wahl - 1].t.replace('.', '') + '. ' : '';
      lege(nr + q[wahl].t, q.slice(wahl + 1).map(x => x.t).concat(eigen ? text : []).join(' '), p);
      puffer = [];
    }
  }
  if (puffer.length && letztes) beschreiben(puffer.slice(0, 1).filter(x => beschreibt(x.t)).map(x => x.t).join(' '));
  // Gleiche Gerichte (z. B. Handy- und Computer-Menü derselben Seite) nur einmal
  const da = new Set(), aus = [];
  for (const g of gruppen) {
    g.gerichte = g.gerichte.filter(x => { const k = (x.n + x.p).toLowerCase(); return !da.has(k) && da.add(k); });
    if (!g.gerichte.length) continue;
    const vorher = aus.at(-1);
    if (vorher && vorher.name === g.name) vorher.gerichte.push(...g.gerichte); else aus.push(g);
  }
  return aus;
}
function istGruppe(x, name) {
  const t = putzen(x.t);
  if (!echt(t) || t.length > 60 || MUELL.test(t) || istZutaten(t) || NICHT.test(t) || /[.!?]$/.test(t) && t.length > 25) return false;
  const w = z => (z.g || 0) + (z.f ? 2 : 0) + (z.h ? 4 : 0);
  return (GRUPPE.test(t) || REIN.test(t)) && !beschreibt(t) || x.h && !beschreibt(t) || w(x) > w(name) + 1 && !beschreibt(t) || /^[A-ZÄÖÜ &\-/]{4,40}$/.test(t) && !/^[A-ZÄÖÜ &\-/]+$/.test(name.t);
}

/** Ausgabe von „pdftotext -layout“: Spalten an großen Lücken trennen und jede Spalte für sich lesen. */
export function pdfZeilen(text) {
  const aus = [];
  for (const seite of text.split('\f')) {
    const zeilen = seite.split('\n').map(z => z.replace(/\t/g, '    ').replace(/\s+$/, ''));
    const breite = Math.max(0, ...zeilen.map(z => z.length));
    const spalten = teile(zeilen, breite);
    for (const sp of spalten) { let leer = true; for (const z of sp) { const t = z.trim(); if (!t) { leer = true; continue; } aus.push({ t, a: leer }); leer = false; } leer = true; }
  }
  return aus;
}
/** Nummerierte Karten mit mehreren Spalten: Stehen Gerichtnummern mehrfach an denselben Stellen untereinander, beginnt dort jeweils eine Spalte. */
function nachNummern(zeilen) {
  const wo = new Map(); for (const z of zeilen) for (const m of z.matchAll(/(?<=^|\s\s)\d{1,3}\.? ?(?:[a-z]\.)?\s?(?=[A-ZÄÖÜ][a-zäöü])/g)) wo.set(m.index, (wo.get(m.index) || 0) + 1);
  const spalten = []; for (const [x, n] of [...wo].sort((a, b) => a[0] - b[0])) { const s = spalten.at(-1); if (s && x - s.x < 6) s.n += n; else spalten.push({ x, n }); }
  const k = spalten.filter(s => s.n >= 5); if (k.length < 3 || k.some((s, i) => i && s.x - k[i - 1].x < 30)) return null;
  return k.map((s, i) => zeilen.map(z => z.slice(i ? s.x : 0, k[i + 1]?.x)));
}
const KENN = '(?:\\d|[A-Z])(?:,(?:\\d|[A-Z]))*', NUR_KENN = new RegExp(`^${KENN}(?:,?\\s+${KENN})*,?$`), ANGEKLEBT = new RegExp(`(?<=[a-zäöüß])(?:\\dx\\b|${KENN})(?=[\\sA-Z,]|$)`, 'g'), LOSE = new RegExp(`(?<=^|[\\s,])(?:[A-Z]|${KENN.replace(/\*$/, '+')})(?=[\\s,]|$)|,\\d(?=\\s|$)`, 'g');
const DEUTSCH = /(?<!\b(?:in|oder|und|mit))\s+(?=(Tomatensoße|Eisbergsalat|Rumpsteak|Hähnchenbrustfilet|Tomatensuppe|Fischsuppe|Zwiebelsuppe|Fleischmedaillons|Tintenfisch|Gyrosfleisch|Gemischter|Gefüllte|Gebacken\S*|Gebraten\S*|Gegrillte|Teigrolle|geröstetes|Pizzaboden|Nudeln nach Wahl|Pizza mit|(Penne|Spaghetti|Tagliatelle|Maccheroni|Tortellini) (in|mit))\s?)/;
const BEIWERK = /www\.|\bTel\b|wir reichen|^PS:|nerstag|öffnungszeit|kennzahl|^stand|weiteren belag|^für die|^die |^\.\.\.|^nudeln nach wahl heißt|\bzum dippen|angebot|port\. nudeln|^\d mit |geschwärzt|meister\b|autoservice|\b\d{5} |alle nudel/i;
/** Mehrspaltige PDF-Karte mit nummerierten Gerichten: Alles bis zur nächsten Nummer gehört zu einem Gericht. Sonst null. */
export function nummeriert(text) {
  const aus = []; let g = null;
  for (const seite of text.split('\f')) for (const spalte of nachNummern(seite.split('\n')) || []) {
    const liste = []; let x = null;
    for (const roh of spalte) {
      const z = roh.trim().replace(/(?<=€)\s{3,}[A-ZÄÖÜa-z].*|(?<!,)\s{12,}[A-ZÄÖÜa-z][^€]+$/, ''); if (!z || NUR_KENN.test(z)) continue;
      const m = z.match(/^(\d{1,3}) ?([a-z])?\.\s?(?=\S)/);
      if (m) liste.push(x = { nr: m[1] + (m[2] || ''), t: [], p: [], g, zu: false });
      else if (/^[A-ZÄÖÜ][A-ZÄÖÜ &/\-]{3,40}(\s{2}|$)/.test(z)) { const w = z.split(/\s{2}/)[0].toLowerCase(); g = w.replace(/(^|[\s/&-])([a-zäöü])/g, (_, a, b) => a + b.toUpperCase()); x = null; continue; }
      else if (/^für die kleinen/i.test(z)) { g = 'Für die Kleinen'; x = null; continue; }
      if (!x) continue;
      const rest = m ? z.slice(m[0].length) : z, i = rest.search(/\d{1,3},\d\d(\s*€|\s+\d|$)/), pr = i < 0 ? [] : [...rest.slice(i).matchAll(/(\d{1,3}),(\d\d)/g)].map(y => +(y[1] + '.' + y[2]));
      if (pr.length) x.p.push({ pr, allein: i === 0 });
      if (BEIWERK.test(rest) && !m) x.zu = true;
      const s = (i < 0 ? rest : rest.slice(0, i)).trim(); if (s && !x.zu && x.t.length < 4) x.t.push(s);
    }
    // Steht der Preis im PDF etwas höher als sein Gericht, landet er beim vorigen: weitergeben
    liste.forEach((y, i) => { const v = liste[i - 1]; if (!y.p.length && v?.p.length > 1) y.p.push(v.p.pop()); });
    const zwei = liste.filter(y => y.p[0]?.pr.length > 1).length > liste.length * .3;
    for (const y of liste) {
      const p = [...new Set(zwei ? y.p.flatMap(q => q.pr).slice(0, 2) : y.p[0]?.pr.slice(0, 1))]; if (!p.length) continue;
      const rein = s => s.replace(ANGEKLEBT, ' ').replace(LOSE, '').replace(/(\s\d){2,}(?=\s|$)|(?<=[a-z,])\s\d$|(?<=,)\s\d(?=\s[A-ZÄÖÜ])/g, '').replace(/\s+,/g, ',').replace(/,(?=\S)/g, ', ').replace(/(,\s*)+/g, ', ').replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '');
      const alles = y.t.map(rein).filter(Boolean), kopf = alles[0]?.split(' ').length < 2 && alles[1] ? alles.splice(0, 2).join(' ') : alles.shift() || '', k = kopf.search(DEUTSCH);
      const n = (k > 0 ? kopf.slice(0, k) : kopf).trim(), b = [k > 0 ? kopf.slice(k).trim() : '', ...alles].filter(Boolean).join(' ').replace(/(Käse|Tomatensoße|Gurken|Pilze|Salami) (?=[A-ZÄÖÜ])/g, '$1, ').slice(0, 160); if (n.length < 3) continue;
      let gr = aus.find(q => q.name === (y.g || 'Speisekarte')); if (!gr) aus.push(gr = { name: y.g || 'Speisekarte', gerichte: [] });
      gr.gerichte.push({ nr: y.nr, n, p, ...(b ? { b } : {}) });
    }
  }
  return anzahl(aus) >= 20 ? aus : null;
}
function teile(zeilen, breite) {
  // Zweispaltig, wenn es in der Mitte eine Lücke gibt, links davon Preise stehen und rechts davon wieder Namen
  const voll = zeilen.filter(z => z.trim());
  if (breite < 60 || voll.length < 5) return [zeilen];
  let best = null;
  for (let x = Math.floor(breite * .3); x < breite * .72; x++) {
    const quer = voll.filter(z => /\S/.test(z.slice(Math.max(0, x - 1), x + 1))).length;
    if (quer > voll.length * .08) continue;
    const l = voll.filter(z => preise(z.slice(0, x)).p.length && /[a-zäöü]{3}/i.test(z.slice(0, x))).length, r = voll.filter(z => preise(z.slice(x)).p.length && /[a-zäöü]{3}/i.test(z.slice(x))).length;
    if (l >= 3 && r >= 3 && (!best || Math.min(l, r) > best.w || Math.min(l, r) === best.w && quer < best.quer)) best = { x, w: Math.min(l, r), quer };
  }
  return best ? [zeilen.map(z => z.slice(0, best.x)), zeilen.map(z => z.slice(best.x))] : [zeilen];
}

/** Reste der Webseite aus den Beschreibungen nehmen: Hinweise zu Videos, Adresszeile am Seitenende */
export function reste(gruppen) {
  for (const g of gruppen) for (const x of g.gerichte) if (x.b) {
    x.b = x.b.replace(/\s*(Ihr Browser kann|Your browser (can't|does)).*$/i, '').replace(/\s*\S+(\s\S+)?\s·\s.*\b\d{5}\b.*$/, '').replace(/(^|\s)\S+ (Straße|Str\.)? ?\d*.*Reservierung.*$/i, '').trim();
    const w = x.b.split(' '), z = x.n.split(' ').length, gleich = s => s.toLowerCase().replace(/ß/g, 'ss');   // Überschrift doppelt: „Schnelle Speisen“ / „Schnelle Speisen Bratwurst mit Senf“
    if (z > 1 && w.length > z && gleich(w.slice(0, z).join(' ')) === gleich(x.n)) { x.n = w.slice(z).join(' '); x.b = ''; }
    if (!x.b) delete x.b;
  }
  return gruppen;
}
export const anzahl = g => g.reduce((s, x) => s + x.gerichte.length, 0);
const ESSEN = /schnitzel|suppe|soep|salat|salade|pizza|pommes|friet|patat|kartoffel|aardappel|steak|burger|döner|gyros|nudel|pasta|spaghetti|reis|rijst|fisch|zalm|lachs|kip|hähnchen|huhn|kuchen|gebak|taart|kaffee|koffie|cappuccino|brot|brood|ei\b|eis\b|käse|kaas|sauce|saus|soße|bier|cola|wein|wijn|tee|thee|menü|menu|filet|spieß|bratwurst|frikandel|kroket|sushi|maki|bami|nasi|ente|tomaten|champignon|zwiebel|garnalen|garnelen|scampi/i;
/** Ist das wirklich eine Speisekarte? Genug Gerichte, und ein guter Teil klingt nach Essen. */
export function taugt(g) {
  const alle = g.flatMap(x => x.gerichte.map(y => x.name + ' ' + y.n + ' ' + (y.b || '')));
  return alle.length >= 4 && alle.filter(x => ESSEN.test(x)).length / alle.length >= .35;
}

/** Bewertet ein Leseergebnis: sauber klingende, verschiedene Namen zählen, abgehackte nicht. */
export function guete(g) {
  const n = g.flatMap(x => x.gerichte.map(y => y.n));
  return new Set(n.filter(x => /^["„“']?[A-ZÄÖÜ0-9]/.test(x) && x.length > 3 && !/\s(und|mit|met|en|de|der|die|das|für|von|van|1|2|im|in|als|auf)$|[.,]$/i.test(x) && !/^(scheibe|variante|pers|inklusive|exklusi)/i.test(x))).size - n.length * .3;
}
/** Texterkennung: verstümmelte Zeilen verwerfen. */
export function ocrSieben(g) {
  return g.map(x => ({ ...x, gerichte: x.gerichte.map(y => ({ ...y, n: y.n.replace(/\S*([nserv])\1{2,}\S*/gi, ' ').replace(/(\s+\S{1,2}|\s+\d{2,})+$/, '').replace(/\s+/g, ' ').trim() }))
    .filter(y => y.n.length > 3 && !/[a-zäöü]{22,}|[|{}\\_=]/i.test(y.n) && (y.n.match(/[a-zäöüéèß ]/gi) || []).length / y.n.length > .85 && /[aeiouäöü]/i.test(y.n) && /^[A-ZÄÖÜ]/.test(y.n) && y.p.every(p => p >= 1 && Math.round(p * 100) % 5 === 0 || Math.round(p * 100) % 10 === 9))
    .map(({ b, ...y }) => b && (b.match(/[a-zäöüéèß ,]/gi) || []).length / b.length > .9 && !/\b[A-Z]{2,3}\b|(.)\1{3}/.test(b) ? { ...y, b } : y) })).filter(x => x.gerichte.length);
}

/** Links einer Seite, die zur Speisekarte führen könnten, beste zuerst. */
export function kartenLinks(links, basis) {
  const host = new URL(basis).hostname.replace(/^www\./, ''), aus = new Map();
  for (const { href, t } of links) {
    let u; try { u = new URL(href, basis); } catch { continue; }
    if (!/^https?:$/.test(u.protocol)) continue; u.hash = '';
    const pdf = /\.pdf($|\?)/i.test(u.href), bild = /\.(jpe?g|png|webp)($|\?)/i.test(u.href), s = decodeURIComponentSicher(u.pathname + ' ' + t).toLowerCase();
    if (/facebook|instagram|google\.|tripadvisor|lieferando|thuisbezorgd|speisekarte\.(de|menu)|restaurantguru|whatsapp|booking\.com|youtube|ubereats|takeaway/.test(u.hostname)) continue;
    if (/impressum|datenschutz|privacy|agb|voorwaarden|cookie|kontakt|contact|jobs|karriere|vacature|login|account|galerie|foto|zimmer|kamers|gutschein|cadeau|allergen|kalender|hochzeit|catering|partyservice|arrangement|tagung|pauschal|bruiloft|feest|familienfeier|vergader/.test(s) && !/karte|menu|kaart/.test(s)) continue;
    let w = 0;
    if (/speise-?_?n?\s?-?karte|speisenkarte|menukaart|menu-?kaart|menükarte|spijskaart/.test(s)) w = 10;
    else if (/\bmen[uü]s?\b|\bkaart(en)?\b|dinerkaart|lunchkaart|\bkarten?\b|abendkarte|mittagskarte|dinnerkaart/.test(s)) w = 8;
    else if (/speisen|gerichte|gerechten|\blunch\b|\bdiner\b|bestell|afhaal|abholen|getränke|dranken|dessert|pizza|pasta|schnitzel|burger|snacks|vorspeise|hauptger|hoofdger|voorger|nagerecht|salat|frühstück|ontbijt|mittag|buffet|assortiment/.test(s)) w = 6;
    else if (/restaurant|küche|keuken|gastronomie|essen|eten|food|bistro|café|cafe|angebot|imbiss|bezorg/.test(s)) w = 3;
    else if (pdf) w = 2;
    if (!w) continue;
    const eigen = u.hostname.replace(/^www\./, '') === host;
    if (!eigen && !pdf && w < 8) continue;
    if (!eigen && !pdf && !/order|bestel|app|menu|karte|kaart|shop|resto|food|eat/.test(u.hostname + s)) continue;
    if (bild) w -= 1; if (pdf) w += 1; if (!eigen) w -= 1;
    const alt = aus.get(u.href); if (!alt || alt.w < w) aus.set(u.href, { url: u.href, w, pdf, bild });
  }
  return [...aus.values()].sort((a, b) => b.w - a.w);
}
const decodeURIComponentSicher = s => { try { return decodeURIComponent(s); } catch { return s; } };

/** speisen.emsland.app: Karte aus den Artikeln der Seite (die Strukturdaten nennen nur den kleinsten Preis), dazu das Datum der letzten Änderung */
export function emsland(html) {
  const flach = s => (s || '').replace(/<!--.*?-->/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const klein = s => /[A-ZÄÖÜ]{4}/.test(s) ? s.split(' ').map(w => /[A-ZÄÖÜ]{3}/.test(w) && w === w.toUpperCase() ? /^(MIT|UND|ODER|VOM|VON|AUS|DER|DIE|DAS|AUF|ZUM)$/.test(w) ? w.toLowerCase() : w.toLowerCase().replace(/(^|[-/("„])([a-zäöü])/g, (m, a, c) => a + c.toUpperCase()) : w).join(' ') : s;
  const euro = s => [...flach(s).matchAll(/(\d{1,3}(?:[.,]\d\d)?)\s*€/g)].map(m => +m[1].replace(',', '.')).filter(p => p > 0 && p < 400);
  const gruppen = [], h = html.replace(/<script[\s\S]*?<\/script>/g, '');
  for (const t of h.split(/<section(?=[^>]*data-category-id)/).slice(1)) {
    const name = klein(flach(t.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1])).replace(/^./, c => c.toUpperCase()), l = [];
    for (const [, x] of t.matchAll(/<article[^>]*>([\s\S]*?)<\/article>/g)) {
      const [, nr, n] = klein(flach(x.match(/<h4[^>]*>([\s\S]*?)<\/h4>/)?.[1])).match(/^(?:(\d{1,3}[a-z]?)\s*[–-]\s+)?(.*)$/), b = klein(flach(x.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1])).replace(/(^|\s)(?:Weizen|[a-n]|\d{1,2})(?:,\s?(?:Weizen|[a-n]|\d{1,2}))*$/, ''); // ohne Kennziffern für Zusatzstoffe
      const sorten = [...x.matchAll(/<li[^>]*>\s*<span[^>]*>([\s\S]*?)<\/span>([\s\S]*?)<\/li>/g)].map(m => [flach(m[1]), euro(m[2])[0]]).filter(s => s[1]), p = sorten.length ? sorten.map(s => s[1]) : euro(x.match(/<span data-preis[^>]*>([\s\S]*?)<\/span>/)?.[1]);
      if (!n || !p.length) continue;
      // „klein/groß“ passt als Preispaar in eine Zeile, längere Angaben werden eigene Einträge
      if (sorten.length > 1 && sorten.some(s => s[0].length > 12)) for (const [s, q] of sorten) l.push({ ...(nr ? { nr } : {}), n, p: [q], b: [s, b].filter(Boolean).join(', ') });
      else { const text = [b, sorten.length > 1 ? sorten.map(s => s[0]).join(' / ') : ''].filter(Boolean).join(' · '); l.push({ ...(nr ? { nr } : {}), n, p, ...(text ? { b: text } : {}) }); }
    }
    if (l.length) gruppen.push({ name, gerichte: l });
  }
  const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const d = html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ').match(/zuletzt geändert am\s+(\d{1,2})\.\s+([A-Zä-ü][a-zä]+)\s+(20\d\d)/);
  return { gruppen, datum: d && MON.includes(d[2]) ? `${d[3]}-${String(MON.indexOf(d[2]) + 1).padStart(2, 0)}-${d[1].padStart(2, 0)}` : '' };
}

/** Von Fotos abgeschriebene Karten (karten/*.txt): „stand“ = Datum der Karte, „seite“ = Stand der Fotoseite, „# Gruppe“, „Nr|Name|Beschreibung|Preis/Preis“ */
export function abschrift(text) {
  const gruppen = [], kopf = {};
  for (const z of text.split('\n').map(z => z.trim()).filter(Boolean)) {
    let m;
    if ((m = z.match(/^(stand|seite) (\d{4}-\d\d-\d\d)$/))) { kopf[m[1]] = m[2]; continue; }
    if (z.startsWith('# ')) { gruppen.push({ name: z.slice(2), gerichte: [] }); continue; }
    const [nr, n, b, p] = z.split('|'), q = p?.split('/').map(x => +x.replace(',', '.')); if (!n || !q?.every(x => x > 0)) throw new Error('Zeile nicht lesbar: ' + z);
    gruppen.at(-1).gerichte.push({ ...(nr ? { nr } : {}), n, p: q, ...(b ? { b } : {}) });
  }
  return { gruppen, ...kopf };
}

/** Vergleicht mit dem letzten Stand: Geänderte Preise merken sich den alten Preis (90 Tage lang sichtbar). */
export function vergleichen(neu, alt, heute) {
  const schluessel = (g, x) => (g.name + '|' + x.n).toLowerCase(), m = new Map();
  let doppelt = new Set();
  for (const g of alt || []) for (const x of g.gerichte) { const k = schluessel(g, x); if (m.has(k)) doppelt.add(k); m.set(k, x); }
  let geaendert = 0;
  for (const g of neu) for (const x of g.gerichte) {
    const k = schluessel(g, x), v = m.get(k); if (!v || doppelt.has(k)) continue;
    if (String(v.p) !== String(x.p) && v.p.length === x.p.length) { x.alt = v.p; x.seit = heute; geaendert++; }
    else if (v.alt && (Date.parse(heute) - Date.parse(v.seit)) < 90 * 864e5) { x.alt = v.alt; x.seit = v.seit; }
  }
  return geaendert;
}

/** robots.txt: gilt für uns die Gruppe „*“; längste passende Regel gewinnt. */
export function erlaubt(robots, pfad) {
  let an = false, kopf = false; const regeln = [];
  for (const z of (robots || '').split('\n')) {
    const m = z.replace(/#.*/, '').match(/^\s*(user-agent|allow|disallow)\s*:\s*(.*?)\s*$/i); if (!m) continue;
    if (/user-agent/i.test(m[1])) { if (!kopf) an = false; kopf = true; if (m[2] === '*') an = true; }
    else { kopf = false; if (an && m[2]) regeln.push([/^allow/i.test(m[1]), m[2]]); }
  }
  let best = [-1, true];
  for (const [ja, r] of regeln) { const re = new RegExp('^' + r.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$')); if (re.test(pfad) && (r.length > best[0] || r.length === best[0] && ja)) best = [r.length, ja]; }
  return best[1];
}
