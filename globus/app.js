'use strict';
/* Die Urlauber auf Tour – sprechender Globus. Daten in daten/, Texte in build/laender*.txt */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const misch = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const eins = a => a[Math.random() * a.length | 0];
const merk = { get(k, d) { try { return JSON.parse(localStorage.getItem('weltkieker.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('weltkieker.' + k, JSON.stringify(v)); } catch { /* ohne Speicher */ } } };

/* ---------- Sprechen ----------
   Alle Sätze sind mit einer freundlichen Stimme vorab eingesprochen (ton/*.mp3, Verzeichnis daten/ton.json).
   Fehlt ein Satz, springt die Stimme des Handys ein. */
const synth = window.speechSynthesis;
let stimmen = [], lauf = 0, halten = [], hinweis = false, TON = new Map(), ac, quelle = null;
const eigene = () => merk.get('stimme', '') !== '' && stimmen.some(v => v.voiceURI === merk.get('stimme'));
const tempo = () => merk.get('tempo', .95);
function ladeStimmen() { if (synth) stimmen = synth.getVoices(); }
if (synth) { ladeStimmen(); synth.addEventListener?.('voiceschanged', ladeStimmen); }
const code = v => v.lang.replace('_', '-').toLowerCase();
const deutsche = () => stimmen.filter(v => code(v).startsWith('de')).sort((a, b) => (b.localService !== false) - (a.localService !== false));
// Kurzer Schlüssel für einen Satz (muss zu build/ton.py passen: dort kommen die Schlüssel aus dieser Funktion)
function schluessel(t) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
function wecke() { // Tonausgabe braucht einen Fingertipp
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone: auch bei Stummschalter hörbar
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; try { ac = new A({ sampleRate: 24000 }); } catch { ac = new A(); } }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  } catch { ac = null; }
}
addEventListener('pointerup', wecke, true); addEventListener('click', wecke, true); addEventListener('keydown', wecke, true);
const spur = new Map(); // zuletzt gebrauchte Tondateien
function ladeTon(f) {
  let p = spur.get(f); if (p) { spur.delete(f); spur.set(f, p); return p; }
  p = fetch(`ton/${f}.mp3`).then(r => { if (!r.ok) throw Error(f); return r.arrayBuffer(); }).then(b => new Promise((ja, nein) => ac.decodeAudioData(b, ja, nein)));
  p.catch(() => spur.delete(f)); spur.set(f, p);
  for (const k of spur.keys()) { if (spur.size <= 5) break; if (k !== 'allgemein') spur.delete(k); }
  return p;
}
// Text in Sätze teilen
function saetze(t) {
  const r = []; let s = '';
  for (const w of t.split(' ')) { s += (s ? ' ' : '') + w; if (/[.!?]$/.test(w) && !/^(St\.|D\.C\.|\d{1,2}\.)$/.test(w)) { r.push(s); s = ''; } }
  if (s) r.push(s);
  return r;
}
function still() {
  lauf++; halten = []; if (quelle) { quelle.onended = null; try { quelle.stop(); } catch { /* war schon aus */ } quelle = null; }
  if (synth && (synth.speaking || synth.pending)) synth.cancel(); document.querySelectorAll('#text .an').forEach(e => e.classList.remove('an'));
}
// teile: [{t, el?, laut?, pause?}]; danach() wird aufgerufen, wenn alles gesprochen ist
function sprich(teile, danach) {
  still(); wecke();
  const nr = lauf; let i = 0;
  const naechster = pause => { if (nr === lauf) setTimeout(weiter, pause); };
  const weiter = async () => {
    if (nr !== lauf) return;
    halten[i - 1]?.el?.classList.remove('an');
    if (i >= halten.length) { danach?.(); return; }
    const p = halten[i++], ton = !eigene() && ac && TON.get(schluessel(p.t));
    if (p.el) filmSatz(p.t, p.el);
    if (p.el) { p.el.classList.add('an'); const b = $('text'); b.scrollTop = Math.max(0, p.el.offsetTop - b.offsetTop - 26); }
    if (ton) {
      try {
        const buf = await ladeTon(ton[0]); if (nr !== lauf) return;
        const q = quelle = ac.createBufferSource(); q.buffer = buf; q.connect(ac.destination);
        q.onended = () => { clearTimeout(uhr); if (quelle === q) quelle = null; naechster(p.pause ?? 130); };
        const uhr = setTimeout(() => { if (nr === lauf && quelle === q) { zeigHinweis('Tippe einmal auf den Bildschirm, dann kommt der Ton.'); wecke(); } }, ton[2] * 1000 + 2500);
        q.start(0, ton[1], ton[2]); return;
      } catch { if (nr !== lauf) return; }
    }
    geraet(p, nr, () => naechster(60));
  };
  halten = teile.filter(p => p.t);
  weiter();
}
function geraet(p, nr, danach) {
  const t = p.laut || p.t; let fertig = false, uhr;
  const ende = () => { if (fertig) return; fertig = true; clearTimeout(uhr); danach(); };
  if (!synth) { zeigHinweis('Der Ton konnte nicht geladen werden. Prüfe die Internetverbindung.'); uhr = setTimeout(ende, 900 + t.length * 65); return; }
  const u = new SpeechSynthesisUtterance(t.replace(/\bSt\. /g, 'Sankt ').replace(/D\.C\./g, 'D C'));
  const v = deutsche().find(v => v.voiceURI === merk.get('stimme')) || deutsche()[0];
  u.lang = 'de-DE'; if (v) u.voice = v; u.rate = tempo(); u.onend = ende;
  u.onerror = e => { if (e.error !== 'interrupted' && e.error !== 'canceled') setTimeout(ende, 600 + t.length * 60); };
  p.u = u; synth.speak(u); uhr = setTimeout(ende, 5000 + t.length * 130);
}
// Zeigt den Text an und liest ihn vor. Teile: Text, {gruss, laut, k} oder {zeig, sag}
function erzaehl(teile, danach) {
  const box = $('text'), sag = []; box.textContent = ''; box.scrollTop = 0;
  for (const p of teile) {
    if (typeof p === 'string') { for (const s of saetze(p)) { const e = document.createElement('span'); e.textContent = s; box.append(e, ' '); sag.push({ t: s, el: e }); } continue; }
    if (p.zeig !== undefined) { const e = document.createElement('span'); e.textContent = p.zeig; box.append(e, ' '); for (const t of p.sag) sag.push({ t, el: e, pause: 40 }); continue; }
    const e = document.createElement('b'); e.className = 'gruss'; e.textContent = p.gruss; if (p.fremd) { const k = document.createElement('small'); k.textContent = ' ' + p.laut; e.append(k); } box.append(e);
    sag.push({ t: 'gruss:' + p.k, laut: p.laut, el: e, pause: 900 }, { t: 'gruss:' + p.k, laut: p.laut, el: e, pause: 500 });
  }
  letztes = { teile, danach }; sprich(sag, danach);
}
let letztes = null;

function klang(gut) {
  try {
    wecke();
    (gut ? [523, 659, 784] : [240, 190]).forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .11;
      o.type = gut ? 'triangle' : 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + .22);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .24);
    });
  } catch { /* ohne Ton */ }
}

/* ---------- Deutsch: Artikel und Zahlen ---------- */
const nom = l => (/[dp]/.test(l.a) ? 'die ' : l.a.includes('r') ? 'der ' : '') + l.n;
const akk = l => (/[dp]/.test(l.a) ? 'die ' : l.a.includes('r') ? 'den ' : '') + l.n;
const DATIV = { CD: 'Demokratischen Republik Kongo', CF: 'Zentralafrikanischen Republik', DO: 'Dominikanischen Republik', AE: 'Vereinigten Arabischen Emiraten', NL: 'Niederlanden', FO: 'Färöern', VC: 'St. Vincent und den Grenadinen' };
const dat = l => (l.a.includes('p') ? 'den ' : l.a.includes('d') ? 'der ' : l.a.includes('r') ? 'dem ' : '') + (DATIV[l.c] || l.n);
const inn = l => l.a.includes('a') ? 'auf ' + dat(l) : l.a.includes('r') ? 'im ' + l.n : 'in ' + dat(l);
const mz = l => l.a.includes('p');
const gross = s => s[0].toUpperCase() + s.slice(1);
const flagge = c => c === 'AQ' ? '🇦🇶' : String.fromCodePoint(...[...c].map(x => 127397 + x.charCodeAt(0)));
const zahl = n => n.toLocaleString('de-DE');
function rund(n) {
  if (n >= 1e9) return `${zahl(Math.round(n / 1e7) / 100)} Milliarden`;
  if (n >= 1e7) return `${zahl(Math.round(n / 1e6))} Millionen`;
  if (n >= 9.5e5) { const m = Math.round(n / 1e5) / 10; return m === 1 ? 'eine Million' : `${zahl(m)} Millionen`; }
  const s = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return zahl(Math.round(n / s) * s);
}
const liste = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a.at(-1);

/* ---------- Die Funktionen ---------- */
let L, LAND, GEBIET;
// Bild, Beschriftung, Kachelfarbe, „für …“, „Tippe auf …“
const FUNK = [
  ['land', 'Land', '#d9ecff', 'etwas über das Land', 'die Landkarte'], ['stadt', 'Stadt', '#e3e2fb', 'die Hauptstadt und die Menschen', 'die Hochhäuser'],
  ['sprache', 'Sprache', '#fff0bd', 'die Sprache', 'die Hand'], ['tiere', 'Tiere', '#ffe3c2', 'Tiere und Natur', 'den Löwen'],
  ['dinos', 'Dinos', '#d6f2cf', 'Dinosaurier', 'den Dinosaurier'], ['essen', 'Essen', '#ffdcd6', 'das Essen', 'die Pizza'],
  ['orte', 'Orte', '#dcefef', 'tolle Orte', 'die Burg'], ['staunen', 'Staunen', '#ffeeb0', 'etwas zum Staunen', 'das Sternengesicht'],
  ['schaetze', 'Schätze', '#fbe0ee', 'alte Schätze', 'die Krone'], ['flagge', 'Flagge', '#dfe9f7', 'die Flagge', 'die kleine Fahne'],
  ['feste', 'Feste', '#eedffa', 'Feste und Musik', 'das Konfetti'], ['quiz', 'Quiz', '#ffd98a', 'das Quiz', 'den Pokal'],
], QUIZ = 12;
const FELD = { 4: 0, 6: 1, 7: 2, 8: 3, 10: 4, 11: 5, 5: 6, 9: 7 }; // Funktion → Stelle in den Ländertexten
const ZAHLWORT = ['', 'Eins', 'Zwei', 'Drei'];
// Feste Sätze: einzeln eingesprochen
const SAG = {
  wahl: ['Was möchtest du wissen?', 'Such dir ein Bild aus!', 'Tippe auf ein Bild, dann erzähle ich dir etwas!', 'Was wollen wir entdecken?'],
  vor: { 4: ['Schau mal, wer hier lebt!', 'Jetzt geht es zu den Tieren!'], 5: ['Komm, wir gehen auf Dinosuche!', 'Achtung, jetzt geht es um Dinosaurier!'], 6: ['Mmh, jetzt wird es lecker!', 'Hast du Hunger? Dann hör mal zu!'], 7: ['Komm mit, ich zeige dir etwas!', 'Das würde ich gern mit dir besuchen!'],
    8: ['Pass auf, jetzt kommt etwas zum Staunen!', 'Wusstest du das schon?'], 9: ['Komm, wir gehen auf Schatzsuche!', 'Was haben die Forscher hier wohl entdeckt?'], 10: ['Schauen wir uns die Flagge an!'], 11: ['Jetzt wird gefeiert!', 'Musik an, es geht los!'] },
  gut: ['Richtig! Super gemacht!', 'Ja, genau! Ein Stern für dich!', 'Stimmt! Du kennst dich aus!', 'Klasse! Das ist richtig!'],
  gefunden: ['Gefunden! Bravo!', 'Ja, da ist es! Prima!', 'Volltreffer!'],
};
const tippZu = n => `Tippe auf ${FUNK[n - 1][4]} für ${FUNK[n - 1][3]}.`;
const FERTIG = 'Jetzt weißt du viel! Tippe auf den Pokal für das Quiz.';
const ergebnis = (n, m) => `Du hattest ${n} von ${m} richtig.`;
const sucheErgebnis = n => `Geschafft! Du hast ${n} von 5 Ländern selbst gefunden.`;
const HAUPT = {
  NL: ['Die Regierung arbeitet aber in Den Haag.'], BO: ['Die Regierung sitzt aber in La Paz.'],
  ZA: ['Dort sitzt die Regierung. Das Parlament ist in Kapstadt und das oberste Gericht in Bloemfontein.'],
  IL: ['Darüber wird aber gestritten. Die meisten Länder haben ihre Botschaft in Tel Aviv.'],
  PS: ['Dort arbeitet die Verwaltung. Als Hauptstadt beansprucht Palästina Ostjerusalem.', 'Der Sitz der Verwaltung ist Ramallah.'],
  LK: ['Das ist die größte Stadt. Das Parlament steht im Nachbarort Sri Jayewardenepura Kotte.', 'Die größte Stadt heißt Colombo.'],
  NR: ['Nauru hat eigentlich keine Hauptstadt. In Yaren steht aber das Parlament.', ''],
  EH: ['', 'Die größte Stadt heißt El Aaiún.'],
  CI: ['Die größte Stadt ist aber Abidjan.'], MM: ['Die größte Stadt ist aber Yangon.'], TZ: ['Die größte Stadt ist aber Daressalam.'],
};
const deKm = 357588;
function vergleich(l) {
  if (l.c === 'DE') return 'Unter den Ländern der Europäischen Union hat es die meisten Einwohner.';
  const q = l.km / deKm;
  if (q >= 1.7) return `Deutschland würde ungefähr ${Math.round(q)} Mal hineinpassen.`;
  if (q > 1.12) return 'Das ist größer als Deutschland.';
  if (q >= .88) return 'Das ist fast so groß wie Deutschland.';
  if (q > .6) return 'Das ist etwas kleiner als Deutschland.';
  const m = Math.round(1 / q);
  return m > 500 ? 'Das ist winzig: kleiner als viele deutsche Städte.' : `Es würde ungefähr ${m} Mal in Deutschland hineinpassen.`;
}
function geschichte(l, n) {
  const N = gross(nom(l)), viele = mz(l);
  if (l.c === 'AQ' && n < 4) return [[
    'Die Antarktis liegt rund um den Südpol. Sie ist kein Land, sondern ein Kontinent, und fast ganz mit Eis bedeckt. Sie ist etwa 40 Mal so groß wie Deutschland.',
    'Hier gibt es keine Hauptstadt und keine Städte. Nur Forscherinnen und Forscher wohnen hier, im Sommer einige tausend, im Winter etwa tausend.',
    'Hier hat niemand eine eigene Landessprache. Die Forscher kommen aus vielen Ländern. Und die Pinguine erkennen sich an ihren Rufen.'][n - 1]];
  if (n === 1) {
    const nb = l.nb.map(c => LAND[c]);
    return [`${N} ${viele ? 'liegen' : 'liegt'} ${REGION[l.reg]}.`,
      l.km < 1 ? `Das Land ist nur ungefähr einen halben Quadratkilometer groß.` : `Das Land ist rund ${rund(l.km)} Quadratkilometer groß.`, vergleich(l),
      nb.length > 6 ? `Es hat ${nb.length} Nachbarländer, zum Beispiel ${liste(nb.slice(0, 4).map(akk))}.`
        : nb.length ? `Es grenzt an ${liste(nb.map(akk))}.` : l.c === 'GL' || l.nb.length === 0 ? 'Es hat keinen Nachbarn an Land, denn rundherum ist Wasser.' : ''];
  }
  if (n === 2) {
    const [zusatz = '', statt] = HAUPT[l.c] || [], de = LAND.DE.ew;
    return [statt !== undefined ? statt : ['MC', 'VA', 'SG'].includes(l.c) ? `${N} ist ein Stadtstaat: Das ganze Land ist eine einzige Stadt.` : l.h === l.n ? 'Die Hauptstadt heißt genauso wie das Land.' : `Die Hauptstadt heißt ${l.h.replace(/\.$/, '')}.`, zusatz,
      `${gross(inn(l))} leben rund ${rund(l.ew)} Menschen.`,
      l.c === 'DE' ? '' : l.ew > de * 1.15 ? 'Das sind mehr als in Deutschland.' : l.ew < 1e5 ? 'Sie würden alle in ein sehr großes Fußballstadion passen.' : `Zum Vergleich: In Deutschland sind es rund ${rund(de)}.`,
      l.w ? `Das Geld heißt ${l.w}.` : ''];
  }
  if (n === 3) {
    const g = c => ({ k: c, gruss: SPRACHEN[c][1], laut: SPRACHEN[c][2], fremd: /[^\u0000-\u024f\u1e00-\u1eff！]/.test(SPRACHEN[c][1]) });
    const [a, b] = l.s, r = [`${gross(inn(l))} spricht man vor allem ${liste(l.s.map(c => SPRACHEN[c][0]))}.`];
    if (a === 'de' && !b) return [...r, 'Das kannst du schon! In vielen Gegenden klingt es aber ein bisschen anders, denn es gibt viele Dialekte.', g(a)];
    r.push(`Hallo auf ${SPRACHEN[a][0]} heißt:`, g(a));
    if (b) r.push(`Und auf ${SPRACHEN[b][0]}:`, g(b));
    return [...r, 'Jetzt bist du dran. Sprich es laut nach!'];
  }
  const t = l.t[FELD[n]];
  return [t === '?' ? 'Von hier kenne ich noch keinen berühmten Dinosaurierfund. Vielleicht entdeckst du eines Tages den ersten!' : t === 'V' ? 'Dieses Land ist erst aus dem Meer aufgetaucht, als die Dinosaurier schon ausgestorben waren. Hier gibt es also keine Dinoknochen.' : t];
}

/* ---------- Zustand und Bedienfeld ---------- */
let zustand = 'start', land = null, war = {}, spiel = null, sterne = merk.get('sterne', 0);
const tasten = $('tasten');
function blattNeu() { requestAnimationFrame(() => { messen(); male(); }); }
function kopf(titel, fl = '') { $('name').textContent = titel; $('flagge').textContent = fl; }
const ICO = { such: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', ziel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/>', wurf: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9h.01M15 15h.01M15 9h.01M9 15h.01"/>', ton: '<path d="M4 9v6h4l5 4V5L8 9H4Z"/><path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a9 9 0 0 1 0 12"/>', stopp: '<rect x="6" y="6" width="12" height="12" rx="2"/>' };
const ico = n => `<svg viewBox="0 0 24 24">${ICO[n]}</svg>`;

function heim(sagen) {
  filmEnde();
  zustand = 'heim'; land = null; spiel = null; markiert = null;
  kopf('Wohin reisen wir?'); $('zu').hidden = $('nochmal').hidden = true; tasten.className = '';
  tasten.innerHTML = [['such', 'suchen', 'Land suchen', '#d9ecff'], ['ziel', 'ziel', 'Suchspiel', '#ffdcd6'], ['wurf', 'zufall', 'Zufall', '#d6f2cf'], ['ton', 'stimme', 'Stimme', '#fff0bd']]
    .map(([a, b, t, f]) => `<button data-a="${a}" style="--f:${f}"><img src="bilder/${b}.svg" alt="">${t}</button>`).join('');
  const t = 'Dreh den Globus mit dem Finger und tippe auf ein Land.';
  if (sagen) { $('nochmal').hidden = true; erzaehl([sagen, t]); } else { still(); erzaehlStumm(t + (sterne ? ` Du hast schon ${sterne} ${sterne === 1 ? 'Stern' : 'Sterne'} gesammelt.` : '')); }
  blattNeu();
}
function erzaehlStumm(t) { $('text').textContent = t; letztes = { teile: [t] }; }

function zeigeLand(l, vorweg = '') {
  if (zustand === 'start') return; filmEnde();
  zustand = 'land'; land = l; markiert = l.c; spiel = null;
  kopf(l.n, flagge(l.c)); $('zu').hidden = false; menue();
  const hallo = `${vorweg ? vorweg + ' ' : ''}${dasIst(l)}`;
  if (ac && !eigene()) ladeTon(l.c).catch(() => {});
  erzaehl([hallo, ...(erste ? ['Was möchtest du wissen?', 'Tippe auf ein Bild, dann erzähle ich dir etwas!'] : [eins(SAG.wahl)])]); erste = false;
  blattNeu(); fliegZu(l);
}
let erste = true;
const dasIst = l => `Das ${mz(l) ? 'sind' : 'ist'} ${nom(l)}.`, woIst = l => `Wo ${mz(l) ? 'sind' : 'ist'} ${nom(l)}?`, hierIst = l => `Schau, hier ${mz(l) ? 'sind' : 'ist'} ${nom(l)}.`;
function nochmal(aktiv) { const b = $('nochmal'); b.hidden = false; b.innerHTML = ico(aktiv ? 'stopp' : 'ton'); b.setAttribute('aria-label', aktiv ? 'Stopp' : 'Nochmal hören'); b.dataset.stopp = aktiv ? 1 : ''; }
function menue(aktiv) {
  tasten.className = '';
  tasten.innerHTML = FUNK.map(([b, t, f], i) => `<button data-n="${i + 1}" class="${aktiv === i + 1 ? 'lauft ' : ''}${war[land.c]?.[i + 1] ? 'war' : ''}" style="--f:${f}"><img src="bilder/${b}.svg" alt="">${t}</button>`).join('') + (land.c === 'DE' ? '<button data-ems class="extra" style="--f:#d6f2cf"><img src="bilder/emsland.svg" alt="">Extra: das Emsland</button>' : '');
  tasten.classList.add('bilder'); nochmal(aktiv);
}
function drueck(n) {
  if (n === QUIZ) return quizStart();
  const w = war[land.c] ||= {}; w[n] = 1; menue(n);
  const l = land, naechste = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].find(i => !w[i]);
  const tipp = naechste ? tippZu(naechste) : w[QUIZ] ? '' : FERTIG;
  filmStart(n, l);
  erzaehl([l.c !== 'AQ' && SAG.vor[n] ? eins(SAG.vor[n]) : '', ...geschichte(l, n), tipp].filter(Boolean), () => { if (zustand === 'land' && land === l) { menue(); filmEnde(3500); } });
  letztes.film = [n, l];
  blattNeu();
}

/* ---------- Emsland: Extra-Seite bei Deutschland ---------- */
const HEEDE = [7.3, 52.99];
const EMS = [
  ['emsland', 'Emsland', '#d6f2cf', 'Das Emsland liegt ganz im Nordwesten von Deutschland, direkt neben den Niederlanden. Es heißt nach dem Fluss Ems. Der Landkreis Emsland ist sogar größer als das ganze Saarland.'],
  ['heede', 'Heede', '#ffe3c2', 'Heede ist ein Dorf an der Ems. Bis zur Grenze der Niederlande ist es nur ein kurzes Stück. Hier gibt es eine uralte Linde, einen großen Badesee und einen bekannten Ort zum Beten.'],
  ['maria', 'Maria', '#fff0bd', 'Im November 1937 erzählten vier Mädchen aus Heede, dass ihnen die Mutter Gottes erschienen ist. Drei Jahre lang berichteten sie immer wieder davon. Bis heute kommen viele Menschen nach Heede, um dort zu beten und eine Kerze anzuzünden.'],
  ['linde', 'Linde', '#dff0c4', 'Die dicke Linde von Heede ist ungefähr 1000 Jahre alt. Einmal um den Stamm herum sind es rund 17 Meter. Ungefähr zwölf Kinder müssen sich an den Händen halten, um sie zu umarmen. Im Jahr 2019 wurde sie der erste Nationalerbe-Baum in Deutschland.'],
  ['see', 'Heeder See', '#d9ecff', 'Der Heeder See war früher ein Baggersee. Heute kannst du hier baden, denn der Strand ist etwa 700 Meter lang. Beim Wasserski zieht dich ein langes Seil über das Wasser. Halt dich gut fest!'],
  ['moor', 'Moor', '#e8dccb', 'Früher war im Emsland überall Moor. Der Boden dort ist weich und nass wie ein Schwamm. Im Moormuseum in Groß Hesepe kannst du riesige Pflüge sehen, die das Moor umgegraben haben.'],
  ['werft', 'Schiffe', '#ffdcd6', 'In Papenburg baut die Meyer Werft riesige Kreuzfahrtschiffe. Wenn eins fertig ist, fährt es ganz vorsichtig über die schmale Ems bis zur Nordsee. Dann stehen viele Menschen am Ufer und winken.'],
], EMS_FILM = [7, 7, 9, 7, 7, 7, 7], EMS_HALLO = ['Willkommen im Emsland!', 'Tippe auf ein Bild, dann erzähle ich dir etwas!'];
function emsMenue(aktiv) {
  tasten.className = 'bilder ems';
  tasten.innerHTML = [...EMS, ['zurueck', 'Zurück', '#eef0f5']].map(([b, t, f], i) => `<button data-e="${i}" class="${aktiv === i ? 'lauft ' : ''}${war.EMS?.[i] ? 'war' : ''}" style="--f:${f}"><img src="bilder/${b}.svg" alt="">${t}</button>`).join('');
  nochmal(aktiv !== undefined);
}
function emsland() {
  filmEnde(); zustand = 'ems'; kopf('Emsland', '🌲'); $('zu').hidden = false; emsMenue();
  erzaehl(EMS_HALLO); blattNeu(); requestAnimationFrame(() => { messen(); flug({ p: HEEDE, z: 26 }); });
}
function emsDrueck(i) {
  if (i === EMS.length) return zeigeLand(LAND.DE);
  (war.EMS ||= {})[i] = 1; kopf(EMS[i][1], '🌲'); emsMenue(i);
  filmStart(EMS_FILM[i], LAND.DE);
  erzaehl([EMS[i][3]], () => { if (zustand === 'ems') { emsMenue(); filmEnde(3500); } }); letztes.film = [EMS_FILM[i], LAND.DE]; blattNeu();
}

/* ---------- Quiz zu einem Land ---------- */
function falsche(l, n, ok) {
  const nah = L.filter(x => x !== l && ok(x) && x.reg === l.reg), rest = L.filter(x => x !== l && ok(x) && x.ew > 3e6 && !nah.includes(x));
  return [...misch(nah), ...misch(rest)].slice(0, n);
}
function fragen(l) {
  const f = [], N = nom(l), staat = x => x.h && !HAUPT[x.c]?.some((_, i, a) => i === 1) && x.h !== x.n;
  if (staat(l)) f.push({ q: `Wie heißt die Hauptstadt von ${dat(l)}?`, r: l.h, x: falsche(l, 2, staat).map(x => x.h) });
  f.push({ q: `Welche Flagge gehört zu ${dat(l)}?`, r: flagge(l.c), x: falsche(l, 2, x => x.c !== 'AQ').map(x => flagge(x.c)), fl: 1 });
  const nb = l.nb.map(c => LAND[c]);
  if (nb.length) { const r = eins(nb); f.push({ q: `Welches Land ist ein Nachbar von ${dat(l)}?`, r: r.n, x: falsche(l, 40, x => !l.nb.includes(x.c)).slice(0, 2).map(x => x.n) }); }
  if (l.s.length && l.c !== 'AQ') f.push({ q: `Welche Sprache spricht man ${inn(l)}?`, r: SPRACHEN[l.s[0]][0], x: misch([...new Set(L.filter(x => x.ew > 1e7).map(x => x.s[0]))].filter(c => c && !l.s.includes(c))).slice(0, 2).map(c => SPRACHEN[c][0]) });
  if (l.c !== 'AQ') {
    const kont = r => /Europe/.test(r) ? 'Europa' : /Asia/.test(r) ? 'Asien' : /Africa/.test(r) ? 'Afrika' : /America|Caribbean/.test(r) ? 'Amerika' : 'Ozeanien';
    if (!['TR', 'RU', 'CY', 'GE', 'AM', 'AZ', 'KZ', 'EG'].includes(l.c)) f.push({ q: `Auf welchem Teil der Erde ${mz(l) ? 'liegen' : 'liegt'} ${N}?`, r: kont(l.reg), x: misch(['Europa', 'Asien', 'Afrika', 'Amerika', 'Ozeanien'].filter(k => k !== kont(l.reg))).slice(0, 2) });
    const g = L.filter(x => x !== l && x.ew > 3e6 && (x.ew > l.ew * 2 || x.ew < l.ew / 2));
    if (g.length) { const x = eins(g), r = x.ew > l.ew ? x : l; f.push({ q: 'Wo leben mehr Menschen?', r: r.n, x: [(r === l ? x : l).n] }); }
  }
  return f;
}
function quizStart() {
  if (land.c === 'AQ') { drueckQuizAQ(); return; }
  (war[land.c] ||= {})[QUIZ] = 1;
  spiel = { art: 'quiz', l: land, fr: misch(fragen(land)).slice(0, 3), i: -1, gut: 0 };
  zustand = 'quiz'; quizFrage('Los geht es mit drei Fragen!');
}
function drueckQuizAQ() { menue(QUIZ); erzaehl(['In der Antarktis gibt es kein Quiz, die Pinguine schlafen gerade. Such dir ein anderes Land aus.'], () => land?.c === 'AQ' && menue()); }
function quizFrage(vor = '') {
  filmEnde();
  const s = spiel; s.i++;
  if (s.i >= s.fr.length) return quizEnde();
  const f = s.fr[s.i]; s.zeit = false; s.antw = misch([f.r, ...f.x]);
  kopf(`Frage ${s.i + 1} von ${s.fr.length}`); $('zu').hidden = false;
  tasten.className = 'quiz';
  tasten.innerHTML = s.antw.map((a, i) => `<button data-q="${i}" class="${f.fl ? 'fl' : ''}" style="--f:#e6eefb"><strong>${i + 1}</strong><span>${esc(a)}</span></button>`).join('');
  nochmal(); const t = [vor, f.q].filter(Boolean);
  erzaehl(t, () => { if (spiel === s && !s.zeit && !f.fl) sprich(s.antw.flatMap((a, i) => [{ t: ZAHLWORT[i + 1] + '.', pause: 30 }, { t: punkt(a), pause: 250 }])); });
  blattNeu();
}
const punkt = a => a.replace(/\.$/, '') + '.';
function quizAntwort(i) {
  const s = spiel, f = s.fr[s.i]; if (s.zeit || i >= s.antw.length) return; s.zeit = true;
  const ok = s.antw[i] === f.r; if (ok) { s.gut++; merk.set('sterne', ++sterne); }
  klang(ok);
  tasten.querySelectorAll('[data-q]').forEach((b, k) => b.classList.add(s.antw[k] === f.r ? 'gut' : k === i ? 'schlecht' : 'x'));
  const k = s.antw.indexOf(f.r) + 1, r = f.fl ? [`Richtig ist die Nummer ${k}.`] : [{ zeig: `Richtig ist: ${punkt(f.r)}`, sag: ['Richtig ist:', punkt(f.r)] }];
  erzaehl(ok ? [eins(SAG.gut)] : ['Das war es leider nicht.', ...r], () => setTimeout(() => { if (spiel === s && s.zeit) quizFrage(); }, 500));
}
function quizEnde() {
  const s = spiel, l = s.l; spiel = null; zustand = 'land'; land = l; markiert = l.c; kopf(l.n, flagge(l.c)); menue();
  erzaehl(['Fertig!', ergebnis(s.gut, s.fr.length), s.gut === s.fr.length ? 'Fantastisch, alles richtig!' : s.gut ? 'Das war gut!' : 'Tippe erst auf die anderen Bilder und versuch es dann noch einmal!', { zeig: `Du hast jetzt ${sterne} ${sterne === 1 ? 'Stern' : 'Sterne'}.`, sag: [] }]);
  blattNeu();
}

/* ---------- Suchspiel: Finde das Land ---------- */
const LEICHT = 'DE FR ES IT GB PL SE NO FI TR UA RU EG DZ LY ZA MG SD CD NG KE ET US CA MX GL BR AR CL PE CO AU NZ PG IN CN MN JP ID SA IR KZ PK TH IS GR PT AT CH NL DK IE HU RO'.split(' ');
function sucheStart() { land = null; zustand = 'suche'; spiel = { art: 'suche', ziele: misch(LEICHT).slice(0, 5).map(c => LAND[c]), i: -1, gut: 0 }; markiert = null; sucheFrage('Wir spielen Länder suchen!'); }
function sucheFrage(vor = '') {
  const s = spiel; s.i++; s.fehl = 0; s.zeit = false; markiert = null;
  if (s.i >= s.ziele.length) { const g = s.gut; return heim(sucheErgebnis(g) + (g > 3 ? ' Du bist ein echter Weltentdecker!' : '')); }
  const l = s.ziele[s.i]; kopf(`Finde ${akk(l)}!`, flagge(l.c)); $('zu').hidden = false;
  tasten.className = 'drei';
  nochmal(); if (ac && !eigene()) ladeTon(l.c).catch(() => {});
  tasten.innerHTML = `<button data-a="tipp" style="--f:#ff9f2e">${ico('such')}Tipp</button><button data-a="zeig" style="--f:#1f6fd1;--s:#fff">${ico('ziel')}Zeig es mir</button>`;
  erzaehl([vor, woIst(l), 'Tippe auf den Globus!'].filter(Boolean)); blattNeu();
}
const WEG = { Osten: 'Du musst weiter nach Osten, also nach rechts.', Westen: 'Du musst weiter nach Westen, also nach links.', Norden: 'Du musst weiter nach Norden, also nach oben.', Süden: 'Du musst weiter nach Süden, also nach unten.', Nordosten: 'Du musst weiter nach Nordosten.', Nordwesten: 'Du musst weiter nach Nordwesten.', Südosten: 'Du musst weiter nach Südosten.', Südwesten: 'Du musst weiter nach Südwesten.' };
function richtung(a, b) { // von a nach b, grob
  const [x0, y0] = a.p, [x1, y1] = b.p; let dx = x1 - x0; if (dx > 180) dx -= 360; if (dx < -180) dx += 360;
  const w = Math.atan2(y1 - y0, dx * Math.cos((y0 + y1) / 2 * Math.PI / 180)) * 180 / Math.PI;
  return ['Osten', 'Nordosten', 'Norden', 'Nordwesten', 'Westen', 'Südwesten', 'Süden', 'Südosten'][(Math.round(w / 45) + 8) % 8];
}
function sucheTipp(l) {
  const s = spiel, z = s.ziele[s.i]; if (s.zeit) return;
  if (l === z) {
    s.zeit = true; markiert = z.c; klang(true); if (!s.gezeigt && s.fehl < 3) { s.gut++; merk.set('sterne', ++sterne); }
    erzaehl([eins(SAG.gefunden)], () => setTimeout(() => { if (spiel === s && s.zeit) sucheFrage(); }, 400));
  } else {
    s.fehl++; klang(false); markiert = l.c;
    if (s.fehl >= 3) return sucheZeig();
    erzaehl([dasIst(l), WEG[richtung(l, z)]]);
  }
  male();
}
function sucheZeig() {
  const s = spiel, z = s.ziele[s.i]; if (s.zeit) return; s.zeit = true; markiert = z.c; fliegZu(z);
  erzaehl([hierIst(z), 'Das nächste schaffst du!'], () => setTimeout(() => { if (spiel === s && s.zeit) sucheFrage(); }, 700));
}

/* ---------- Dialoge ---------- */
const dlg = $('dlg');
function dialog(titel, html) { still(); $('dlgT').textContent = titel; $('dlgI').innerHTML = html; dlg.showModal ? dlg.open || dlg.showModal() : dlg.setAttribute('open', ''); }
$('dlgZu').onclick = () => dlg.close();
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
function suchen() {
  dialog('Land suchen', '<input id="such" type="search" placeholder="Name des Landes" autocomplete="off" aria-label="Name des Landes"><div id="liste"></div>');
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), alle = L.slice().sort((a, b) => a.n.localeCompare(b.n, 'de'));
  const zeig = () => {
    const q = norm($('such').value.trim()), t = alle.filter(l => norm(l.n).includes(q) || (q.length > 1 && norm(l.h).includes(q))).sort((a, b) => norm(b.n).startsWith(q) - norm(a.n).startsWith(q));
    $('liste').innerHTML = t.map(l => `<button data-c="${l.c}"><i>${flagge(l.c)}</i>${esc(l.n)}</button>`).join('') || '<p>Kein Land gefunden. Versuch einen anderen Namen.</p>';
  };
  $('such').oninput = zeig; zeig();
  $('liste').onclick = e => { const b = e.target.closest('button'); if (b) { dlg.close(); zeigeLand(LAND[b.dataset.c]); } };
}
function stimmeDlg() {
  ladeStimmen(); const d = deutsche(), an = eigene() ? merk.get('stimme') : '';
  dialog('Stimme', `<label for="wer">Wer soll sprechen?</label><select id="wer"><option value="">Unsere Stimme (empfohlen)</option>${d.map(v => `<option value="${esc(v.voiceURI)}"${v.voiceURI === an ? ' selected' : ''}>Handy: ${esc(v.name)}</option>`).join('')}</select>
    <div id="schnell"${an ? '' : ' hidden'}><label>Wie schnell?</label><div class="wahl">${[['Langsam', .8], ['Normal', .95], ['Schnell', 1.15]].map(([t, v]) => `<button data-v="${v}" class="${tempo() === v ? 'an' : ''}">${t}</button>`).join('')}</div></div>
    <p><button class="haupt" id="probe">Stimme anhören</button></p>
    <p><b>Kein Ton?</b> Dreh die Lautstärke hoch. Schalte beim iPhone auch den Stummschalter aus.</p>
    <p><small>Unsere Stimme ist computererzeugt. Bilder: Fluent Emoji. Karte: Natural Earth. Länderdaten: world-countries (ODbL), Unicode CLDR. Einwohnerzahlen und Flächen sind gerundet. Der Fortschritt bleibt nur auf diesem Gerät.</small></p><p class="recht"><a href="impressum.html#impressum">Impressum</a> <a href="impressum.html#datenschutz">Datenschutz</a></p>`);
  const probe = () => sprich(saetze(PROBE).map(t => ({ t })));
  $('wer').onchange = e => { merk.set('stimme', e.target.value); $('schnell').hidden = !e.target.value; probe(); };
  $('probe').onclick = probe;
  $('dlgI').querySelector('.wahl').onclick = e => { const b = e.target.closest('button'); if (!b) return; merk.set('tempo', +b.dataset.v); b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('an', x === b)); probe(); };
}
const PROBE = 'Hallo! Schön, dass du da bist. Ich bin dein Globus! Wohin reisen wir heute?';
dlg.addEventListener('close', () => still());
function zeigHinweis(t) { if (hinweis) return; hinweis = true; const e = document.createElement('small'); e.textContent = t; $('text').append(e); }

tasten.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.e) return emsDrueck(+d.e); if ('ems' in d) return emsland();
  if (d.n) return drueck(+d.n);
  if (d.q) return quizAntwort(+d.q);
  if (d.a === 'such') suchen();
  if (d.a === 'ziel') sucheStart();
  if (d.a === 'wurf') zeigeLand(eins(L.filter(l => l !== land)), 'Wir fliegen los!');
  if (d.a === 'ton') stimmeDlg();
  if (d.a === 'tipp') { const z = spiel.ziele[spiel.i]; if (!spiel.zeit) erzaehl([geschichte(z, 1)[0], z.t[0]]); }
  if (d.a === 'zeig') sucheZeig();
  });
$('nochmal').onclick = () => { if ($('nochmal').dataset.stopp) { still(); filmEnde(); if (zustand === 'ems') emsMenue(); else if (land) menue(); } else if (letztes && !spiel?.zeit) { const f = letztes.film; if (f) filmStart(...f); erzaehl(letztes.teile, letztes.danach); letztes.film = f; } };
$('zu').onclick = () => { if (zustand === 'quiz') { const l = spiel.l; spiel = null; zustand = 'land'; land = l; still(); kopf(l.n, flagge(l.c)); menue(); erzaehlStumm('Tippe auf ein Bild.'); blattNeu(); } else if (zustand === 'ems') zeigeLand(LAND.DE); else heim(); };
addEventListener('keydown', e => {
  if (dlg.open || e.ctrlKey || e.metaKey || e.altKey) return; const n = +e.key;
  if (zustand === 'quiz' && n >= 1 && n <= 3) quizAntwort(n - 1);
  if (e.key === 'Escape' && !$('zu').hidden) $('zu').click();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { still(); if (zustand === 'land') menue(); } });

/* ---------- Globus zeichnen ---------- */
const cv = $('globus'), g = cv.getContext('2d');
const FARBE = ['#ffd35c', '#f58a6b', '#9ccc65', '#c79be0', '#ffab4a', '#f2a5bd'];
const proj = d3.geoOrthographic().precision(.4), pfad = d3.geoPath(proj, g), GRAD = d3.geoGraticule().step([20, 20])();
let fein = [], grob = [], B = 0, H = 0, R = 100, cx = 0, cy = 0, zoom = 1, dreh = [-10, -30], bewegt = false, markiert = null, bild = 0, ruhe = 0;
const ZMAX = 45, rad = Math.PI / 180;
function teile(t) { // Umrisse in einzelne Flächen mit Umkreis zerlegen, um Unsichtbares zu überspringen
  return t.objects.l.geometries.flatMap(o => {
    const f = topojson.feature(t, o), ps = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    return ps.map(p => { const G = { type: 'Polygon', coordinates: p }, m = d3.geoCentroid(G); let r = 0; for (const q of p[0]) r = Math.max(r, d3.geoDistance(m, q)); return { c: o.properties.c, G, m, r }; });
  });
}
function messen() {
  B = innerWidth; H = cv.clientHeight || innerHeight; const dpr = Math.min(devicePixelRatio || 1, 2.5);
  if (cv.width !== Math.round(B * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(B * dpr); cv.height = Math.round(H * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const e = (zustand === 'start' ? $('start').firstElementChild : $('blatt')).getBoundingClientRect(), quer = e.width < B * .75 && e.left > B * .3;
  const w = quer ? e.left : B, h = quer ? H : e.top;
  zielLage = [w / 2, h / 2 + 4, Math.max(70, Math.min(w / 2 - 14, h / 2 - 16))];
  if (!cx) [cx, cy, R] = zielLage; else if (!fahrt) gleite();
}
let zielLage = [0, 0, 100], fahrt = null;
function gleite() { flug({}); }
const seite = () => Math.max(2, Math.hypot(Math.max(cx, B - cx), Math.max(cy, H - cy)));
function mitte(p) { const v = proj.rotate(), d = d3.geoDistance(p, [-v[0], -v[1]]); return d; }
function male() { if (!bild) bild = requestAnimationFrame(() => { bild = 0; zeichne(); }); }
function zeichne() {
  if (!B) return;
  const S = R * zoom, weit = bewegt && zoom < 2.2, winkel = S > seite() ? Math.asin(seite() / S) : Math.PI / 2;
  proj.scale(S).translate([cx, cy]).rotate(dreh).clipExtent([[-20, -20], [B + 20, H + 20]]);
  g.clearRect(0, 0, B, H);
  g.fillStyle = '#e9a800'; g.beginPath(); g.arc(cx + S * .02, cy + S * .035, S * 1.02, 0, 7); g.fill();
  const meer = g.createRadialGradient(cx - S * .35, cy - S * .4, S * .1, cx, cy, S);
  meer.addColorStop(0, '#5cc4f0'); meer.addColorStop(1, '#1c86c9'); g.fillStyle = meer; g.beginPath(); g.arc(cx, cy, S, 0, 7); g.fill();
  if (zoom < 6) { g.beginPath(); pfad(GRAD); g.strokeStyle = '#ffffff40'; g.lineWidth = 1; g.stroke(); }
  g.lineJoin = 'round'; g.lineWidth = zoom > 4 ? 1.4 : .9; g.strokeStyle = '#fff';
  const sicht = weit ? grob : fein;
  const gr = {};
  for (const t of sicht) if (mitte(t.m) < winkel + t.r + .02) (gr[t.c] ||= []).push(t.G);
  for (const c in gr) {
    g.beginPath(); for (const G of gr[c]) pfad(G);
    const l = LAND[c] || LAND[GEBIET[c]?.zu]; g.fillStyle = c === markiert ? '#e2402b' : c === 'AQ' || c === 'GL' ? '#f7fbff' : FARBE[l?.f ?? 0]; g.fill(); g.stroke();
  }
  const licht = g.createRadialGradient(cx - S * .3, cy - S * .35, S * .5, cx, cy, S);
  licht.addColorStop(0, '#0a2a5000'); licht.addColorStop(1, '#0a2a5055'); g.fillStyle = licht; g.beginPath(); g.arc(cx, cy, S, 0, 7); g.fill();
  beschrifte(S, winkel);
  if (zustand === 'ems') { const [x, y] = proj(HEEDE) || []; if (x !== undefined) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = '#17264a'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.font = '600 18px Fredoka, system-ui, sans-serif'; g.lineWidth = 5; g.strokeText('Heede', x, y - 22); g.fillText('Heede', x, y - 22); } }
}
const pxRadius = (l, S) => l.r * rad * S;
const klein = (l, S) => pxRadius(l, S) < 7;
function beschrifte(S, winkel) {
  const belegt = [], frei = (x, y, w, h) => { for (const b of belegt) if (Math.abs(b[0] - x) < (b[2] + w) / 2 && Math.abs(b[1] - y) < (b[3] + h) / 2) return false; belegt.push([x, y, w, h]); return true; };
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (zustand === 'ems') belegt.push([...proj(HEEDE), 90, 90]);
  for (const l of NACHGROESSE) {
    const an = l.c === markiert; if (mitte(l.p) > Math.min(winkel + .05, 1.35)) continue;
    const [x, y] = proj(l.p) || []; if (x === undefined || x < -30 || x > B + 30 || y < -10 || y > H) continue;
    const pr = pxRadius(l, S), kl = klein(l, S);
    if (kl && (zoom > 1.7 || an)) { g.beginPath(); g.arc(x, y, an ? 7 : 4, 0, 7); g.fillStyle = an ? '#e2402b' : FARBE[l.f]; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); }
    if (spielt() && !an) continue;
    const zeigBild = !kl && pr > 24, zeigName = an || pr > 34 || (kl && zoom > 7);
    let yy = y;
    if (zeigBild) { const gz = Math.min(38, 13 + pr * .22); if (frei(x, y, gz, gz)) { g.font = gz + 'px system-ui'; g.fillStyle = '#17264a'; g.fillText(l.e, x, y); yy = y + gz * .5 + 9; } }
    else if (kl) yy = y + 17;
    else if (an) yy = y + pr + 14;
    if (zeigName) {
      const fz = an ? 17 : 14; g.font = `600 ${fz}px Fredoka, system-ui, sans-serif`; const w = g.measureText(l.n).width;
      if (an || (w < pr * 2.6 || kl) && frei(x, yy, w + 6, fz)) { if (an) belegt.push([x, yy, w, fz]); g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText(l.n, x, yy); g.fillStyle = '#17264a'; g.fillText(l.n, x, yy); }
    }
  }
}
const spielt = () => zustand === 'suche';

/* ---------- Bewegung ---------- */
const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
const sanft = matchMedia('(prefers-reduced-motion: reduce)');
function flug({ p, z }) { // zu Ort p und Zoom z gleiten; Blatthöhe gleitet mit
  schwung = null; cancelAnimationFrame(fahrt?.id);
  const a = { d: dreh.slice(), z: zoom, l: [cx, cy, R] }, zz = z || zoom, ziel = p ? [-p[0], klemm(-p[1], -85, 85)] : dreh.slice();
  let dl = ((ziel[0] - a.d[0] + 540) % 360 + 360) % 360 - 180;
  const weg = p ? d3.geoDistance([-a.d[0], -a.d[1]], p) : 0, dauer = sanft.matches ? 1 : p ? 500 + weg * 500 : 220, t0 = performance.now(), huepf = weg > .5 ? Math.min(zz, a.z, 1.2) : 0;
  fahrt = {}; bewegt = true; const f = fahrt;
  const schritt = t => {
    if (fahrt !== f) return; const k = klemm((t - t0) / dauer, 0, 1), e = k < .5 ? 4 * k ** 3 : 1 - ((-2 * k + 2) ** 3) / 2;
    dreh = [a.d[0] + dl * e, a.d[1] + (ziel[1] - a.d[1]) * e];
    const gerade = Math.exp(Math.log(a.z) + (Math.log(zz) - Math.log(a.z)) * e); zoom = huepf ? gerade + (Math.min(huepf, gerade) - gerade) * Math.sin(Math.PI * e) : gerade;
    cx = a.l[0] + (zielLage[0] - a.l[0]) * e; cy = a.l[1] + (zielLage[1] - a.l[1]) * e; R = a.l[2] + (zielLage[2] - a.l[2]) * e;
    if (k < 1) f.id = requestAnimationFrame(schritt); else { fahrt = null; bewegt = false; }
    zeichne();
  };
  f.id = requestAnimationFrame(schritt);
}
function fliegZu(l) { requestAnimationFrame(() => { messen(); flug({ p: l.p, z: klemm(32 / Math.max(l.r, .1), 1, 26) }); }); }
function zoomUm(f) { flug({ z: klemm(zoom * f, .8, ZMAX) }); }
$('plus').onclick = () => zoomUm(1.7); $('minus').onclick = () => zoomUm(1 / 1.7);

const finger = new Map(); let schwung = null, start0 = null, zug = null;
const stopp = () => { cancelAnimationFrame(fahrt?.id); fahrt = null; schwung = null; };
const lage = () => { const f = [...finger.values()]; return f.length > 1 ? { x: (f[0].x + f[1].x) / 2, y: (f[0].y + f[1].y) / 2, d: Math.hypot(f[0].x - f[1].x, f[0].y - f[1].y), n: 2 } : { ...f[0], n: 1 }; };
function drehUm(dx, dy) { const k = 1 / (R * zoom * rad); dreh = [dreh[0] + dx * k / Math.max(.35, Math.cos(dreh[1] * rad)), klemm(dreh[1] - dy * k, -88, 88)]; }
cv.addEventListener('pointerdown', e => {
  if (zustand === 'start') return; e.preventDefault(); stopp(); [cx, cy, R] = zielLage; try { cv.setPointerCapture(e.pointerId); } catch { /* egal */ }
  finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (finger.size === 1) start0 = { x: e.clientX, y: e.clientY, t: performance.now(), tipp: true }; else if (start0) start0.tipp = false;
  zug = { ...lage(), vx: 0, vy: 0, t: performance.now() };
});
cv.addEventListener('pointermove', e => {
  if (!finger.has(e.pointerId)) return; finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (start0?.tipp && Math.hypot(e.clientX - start0.x, e.clientY - start0.y) > 9) start0.tipp = false;
  if (start0?.tipp) return;
  const n = lage(), t = performance.now(), dt = Math.max(1, t - zug.t); bewegt = true;
  if (n.n === zug.n) { if (n.n === 2 && zug.d > 0) zoom = klemm(zoom * n.d / zug.d, .8, ZMAX); drehUm(n.x - zug.x, n.y - zug.y); }
  const m = .7; zug = { ...n, vx: n.n === 1 ? zug.vx * (1 - m) + (n.x - zug.x) / dt * m : 0, vy: n.n === 1 ? zug.vy * (1 - m) + (n.y - zug.y) / dt * m : 0, t }; male();
});
function los(e) {
  if (!finger.delete(e.pointerId)) return;
  if (finger.size) { zug = { ...lage(), vx: 0, vy: 0, t: performance.now() }; return; }
  if (start0?.tipp && e.type === 'pointerup' && performance.now() - start0.t < 700) { bewegt = false; tippe(e.clientX, e.clientY); return; }
  if (performance.now() - zug.t < 60 && Math.hypot(zug.vx, zug.vy) > .15 && !sanft.matches) {
    const s = schwung = { x: zug.vx, y: zug.vy }; let t0 = performance.now();
    const lauf = t => { if (schwung !== s) return; const dt = Math.min(40, Math.max(0, t - t0)); t0 = t; drehUm(s.x * dt, s.y * dt); const b = Math.exp(-dt / 260); s.x *= b; s.y *= b; if (Math.hypot(s.x, s.y) > .02) requestAnimationFrame(lauf); else { schwung = null; bewegt = false; } zeichne(); };
    requestAnimationFrame(lauf);
  } else { bewegt = false; male(); }
}
cv.addEventListener('pointerup', los); cv.addEventListener('pointercancel', los);
cv.addEventListener('wheel', e => { e.preventDefault(); if (zustand === 'start') return; stopp(); zoom = klemm(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), .8, ZMAX); bewegt = true; male(); clearTimeout(ruhe); ruhe = setTimeout(() => { bewegt = false; male(); }, 160); }, { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());

const gebietSatz = g => `Du bist hier: ${g.n}. Das Gebiet gehört zu ${dat(LAND[g.zu])}.`;
function tippe(x, y) {
  const S = R * zoom; if (Math.hypot(x - cx, y - cy) > S) return;
  proj.scale(S).translate([cx, cy]).rotate(dreh);
  const p = proj.invert([x, y]); if (!p || isNaN(p[0])) return;
  let ziel = null, best = 17;
  for (const l of L) if (klein(l, S) && (zoom > 1.7 || l.c === markiert) && mitte(l.p) < 1.4) { const q = proj(l.p), d = Math.hypot(q[0] - x, q[1] - y); if (d < best) { best = d; ziel = l.c; } }
  ziel ||= fein.filter(t => d3.geoDistance(t.m, p) <= t.r + .01).find(t => d3.geoContains(t.G, p))?.c;
  if (!ziel) { best = 15; for (const [a, b] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) { const q = proj.invert([x + a, y + b]); if (q && !isNaN(q[0])) ziel ||= fein.filter(t => t.r < .06 && d3.geoDistance(t.m, q) <= t.r + .002).find(t => d3.geoContains(t.G, q))?.c; } }
  if (zustand === 'quiz') return;
  const geb = GEBIET[ziel], l = LAND[ziel] || LAND[geb?.zu];
  if (zustand === 'suche') { if (l) sucheTipp(l); else if (!spiel.zeit) erzaehl(['Das ist Wasser. Versuch es an Land!']); return; }
  if (!l) return meer(p);
  zeigeLand(l, geb ? gebietSatz(geb) : ziel === 'FR' && p[0] < -40 && p[1] < 10 ? 'Das ist Französisch-Guayana. Es liegt in Südamerika, gehört aber zu Frankreich.' : '');
}
const meerSatz = m => `Das ist ${m[0][0].toLowerCase() + m[0].slice(1)}.`;
const OZEANE = [['Der Indische Ozean', , , , 'Er ist der wärmste Ozean. Hier leben Walhaie, Mantarochen und viele Schildkröten.'], ['Der Atlantische Ozean', , , , 'Er trennt Europa und Afrika von Amerika. Jedes Jahr wird er ein paar Zentimeter breiter.'],
  ['Der Pazifische Ozean', , , , 'Er ist der größte Ozean. Alle Länder der Erde würden zusammen hineinpassen. Hier liegt auch die tiefste Stelle der Welt, der Marianengraben.']];
function meer(p) {
  const m = MEERE.filter(m => d3.geoDistance([m[1], m[2]], p) < m[3] * rad).sort((a, b) => a[3] - b[3])[0];
  const [lo, la] = p, oz = m || (lo > 20 && lo < (la < -10 ? 146 : 100) && la < 30 ? OZEANE[0]
    : lo > -70 && lo < 25 || lo <= -70 && la > 8 && lo > -100 ? OZEANE[1]
      : OZEANE[2]);
  zustand = 'heim'; land = null; heimLeise(oz[0].replace(/^(Der|Die|Das) /, '')); nochmal(); erzaehl([meerSatz(oz), oz[4]]); blattNeu();
}
function heimLeise(t) { heim(); kopf(t); $('zu').hidden = false; }

/* ---------- Start ---------- */
let NACHGROESSE = [];
async function init() {
  messen(); addEventListener('resize', () => { messen(); male(); });
  const hol = async n => { const r = await fetch('daten/' + n + '.json'); if (!r.ok) throw Error(n); return r.json(); };
  try {
    const [l, geb, k1, k2] = await Promise.all(['laender', 'gebiete', 'karte-grob', 'karte-fein'].map(hol));
    L = l; LAND = Object.fromEntries(l.map(x => [x.c, x])); GEBIET = Object.fromEntries(geb.map(x => [x.c, x])); NACHGROESSE = l.slice().sort((a, b) => b.r - a.r);
    grob = teile(k1); fein = teile(k2);
  } catch { $('los').textContent = 'Neu laden'; $('los').disabled = false; $('los').onclick = () => location.reload(); return; }
  try { for (const [f, a] of Object.entries(await hol('ton'))) for (const [k, s, d] of a) TON.set(k, [f, s, d]); } catch { /* dann spricht das Handy */ }
  zeichne(); document.fonts?.ready.then(male);
  $('los').textContent = 'Los geht’s'; $('los').disabled = false;
  $('los').onclick = () => { zustand = 'heim'; $('start').hidden = true; ladeStimmen(); wecke(); heim('Hallo! Schön, dass du da bist. Ich bin dein Globus!'); };
}
init();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});

/* Für build/: alle Sätze, die gesprochen werden können, nach Tondatei geordnet */
function alleSaetze() {
  const r = {}, da = new Set(), dazu = (f, ...t) => { for (const x of t) for (const s of saetze(x)) if (s && !da.has(s)) { da.add(s); (r[f] ||= []).push(s); } };
  const a = 'allgemein', stumm = new Set();
  dazu(a, 'Hallo! Schön, dass du da bist. Ich bin dein Globus!', PROBE, 'Dreh den Globus mit dem Finger und tippe auf ein Land.', 'Wir fliegen los!', ...SAG.wahl, ...Object.values(SAG.vor).flat(), ...SAG.gut, ...SAG.gefunden,
    ...FUNK.slice(0, 11).map((_, i) => tippZu(i + 1)), FERTIG, 'Los geht es mit drei Fragen!', 'Wo leben mehr Menschen?', ...ZAHLWORT.slice(1, 4).map(z => z + '.'),
    'Das war es leider nicht.', 'Richtig ist die Nummer 1.', 'Richtig ist die Nummer 2.', 'Richtig ist die Nummer 3.', 'Fertig!', 'Fantastisch, alles richtig!', 'Das war gut!', 'Tippe erst auf die anderen Bilder und versuch es dann noch einmal!',
    ...[0, 1, 2, 3].map(n => ergebnis(n, 3)), ...[0, 1, 2, 3, 4, 5].map(sucheErgebnis), 'Du bist ein echter Weltentdecker!', 'Wir spielen Länder suchen!', 'Tippe auf den Globus!', 'Das nächste schaffst du!', 'Das ist Wasser. Versuch es an Land!', ...Object.values(WEG));
  da.add('Richtig ist:'); r[a].push('Richtig ist:');
  const zahl = {}; for (const l of L) for (let n = 1; n < QUIZ; n++) for (const t of geschichte(l, n)) if (typeof t === 'string') for (const s of new Set(saetze(t))) zahl[s] = (zahl[s] || 0) + 1;
  dazu(a, ...Object.keys(zahl).filter(s => zahl[s] > 2));
  for (const c of new Set(L.flatMap(l => l.s))) r.gruesse = [...(r.gruesse || []), 'gruss:' + c];
  for (const m of [...MEERE, ...OZEANE]) dazu('meere', meerSatz(m), m[4]);
  for (const g of Object.values(GEBIET)) dazu(g.zu, gebietSatz(g));
  dazu('FR', 'Das ist Französisch-Guayana. Es liegt in Südamerika, gehört aber zu Frankreich.'); dazu('AQ', 'In der Antarktis gibt es kein Quiz, die Pinguine schlafen gerade. Such dir ein anderes Land aus.');
  dazu('emsland', ...EMS_HALLO, ...EMS.map(e => e[3]));
  for (const l of L) { dazu(l.c, dasIst(l), woIst(l), hierIst(l)); for (let n = 1; n < QUIZ; n++) dazu(l.c, ...geschichte(l, n).filter(t => typeof t === 'string')); for (let i = 0; i < 4; i++) dazu(l.c, ...fragen(l).map(f => f.q)); }
  dazu('namen', ...L.map(l => punkt(l.n)), ...['Europa', 'Asien', 'Afrika', 'Amerika', 'Ozeanien'].map(punkt), ...Object.values(SPRACHEN).map(s => punkt(s[0]))); dazu('staedte', ...L.filter(l => l.h).map(l => punkt(l.h)));
  return Object.fromEntries(Object.entries(r).map(([f, t]) => [f, t.map(s => [schluessel(s), s])]));
}
