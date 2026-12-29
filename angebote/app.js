// Angebote: beim Öffnen zuerst die Lieblingsmarken, dann alle Angebote mit Suche; dazu Märkte und Prospekte.
{
const $ = s => document.querySelector(s), inhalt = $('#inhalt');
const QUELLE = 'https://raw.githubusercontent.com/jansenheede-arch/wanderkarte/angebote-daten/daten.json';
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const euro = p => p.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const km = k => k.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km';
const sicher = u => /^https:\/\//i.test(u || '') ? e(u) : '';
const heute = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const tag = (d, lang) => new Date(d.slice(0, 10) + 'T12:00').toLocaleDateString('de-DE', lang ? { day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'numeric' });
const lies = (k, x) => { try { return JSON.parse(localStorage[k]) ?? x; } catch { return x; } }, schreib = (k, w) => { try { localStorage[k] = JSON.stringify(w); return true; } catch { return false; } };
let lieblinge = lies('angebote-lieblinge', []), wahl = { kette: '', gruppe: '', sorte: '', pack: '', folge: 'nah', ...lies('angebote-wahl', {}) }, daten = null, text = '', anzahl = 60, meldung = '', melderAuf = false; const auf = new Set();
if (!Array.isArray(lieblinge)) lieblinge = [];

const kette = k => daten.ketten[k] || { name: k };
const naechster = k => daten.maerkte.find(m => m.kette === k);           // maerkte ist nach Entfernung sortiert
const gueltig = () => daten.angebote.filter(a => (!a.bis || a.bis >= heute()) && naechster(a.k));
const zeit = a => a.von && a.von > heute() ? `ab ${tag(a.von)}${a.bis ? ' bis ' + tag(a.bis) : ''}` : a.bis ? (a.bis === heute() ? 'nur noch heute' : `bis ${tag(a.bis)}`) : kette(a.k).shop ? 'Preis im Onlineshop' : '';
const karte = a => { const m = naechster(a.k), u = sicher(a.url || kette(a.k).prospekt);
  return `<article class="angebot${a.von && a.von > heute() ? ' bald' : ''}"><div><h3>${e(a.n)}</h3>${a.b ? `<p>${e(a.b)}</p>` : ''}<p class="wo"><b>${e(kette(a.k).name)}</b> ${e(m.ort)}, ${km(m.km)}${zeit(a) ? ` · ${zeit(a)}` : ''}${u ? ` · <a href="${u}" target="_blank" rel="noopener">ansehen</a>` : ''}</p></div>
    <div class="preis">${a.p ? `<strong>${euro(a.p)}<span> €</span></strong>` : `<strong class="aktion">${e(a.r)}</strong>`}${a.p && a.r ? `<small>${e(a.r)}</small>` : ''}${a.alt ? `<s>${euro(a.alt)} €</s>` : ''}${a.app ? '<small>nur mit Kunden-App</small>' : ''}${a.e ? `<small>${e(a.e)}</small>` : ''}</div></article>`; };
const rabatt = a => a.alt && a.p ? 1 - a.p / a.alt : 0;
const ordne = l => l.sort((a, b) => wahl.folge === 'preis' ? (a.p || 1e6) - (b.p || 1e6) : wahl.folge === 'rabatt' ? rabatt(b) - rabatt(a) : naechster(a.k).km - naechster(b.k).km);
const treffer = l => gueltig().filter(a => Passen.passt(l, a)).sort((a, b) => (a.von > heute()) - (b.von > heute()) || (a.p || 1e6) - (b.p || 1e6));
const PACK = { kiste: 'Kiste', traeger: '6er-Träger', palette: 'Dosen & Paletten', gross: 'Große Flasche', fass: 'Fass' };
const SCHNELL = [['Kiste Bier', 'Bier', 'kiste'], ['Kiste Cola', 'Cola', 'kiste'], ['Kiste Wasser', 'Wasser', 'kiste'], ['6er-Träger', '', 'traeger'], ['Dosen & Paletten', '', 'palette'], ['Große Flasche Whisky', 'Whisky', 'gross'], ['Große Flasche Cola', 'Cola', 'gross'], ['Bierfass', 'Bier', 'fass']];
const trinkt = (a, sorte, pack) => { const x = Passen.getraenk(a); return x.sorten.length > 0 && (!sorte || sorte === '*' || x.sorten.includes(sorte)) && (!pack || x.pack === pack); };
const knopf = (n, w, t, z = '') => `<button data-${n}="${e(w)}" aria-pressed="${wahl[n] === w}">${e(t)}${z}</button>`;

function hinweis() {
  if (!lieblinge.length) return `<section class="melder leer"><h2>Welche Marken magst du?</h2><p>Trag zum Beispiel „Kiste Becks“ oder „Nutella“ ein. Dann steht hier beim Öffnen sofort, wo es gerade im Angebot ist.</p><a class="taste" href="#lieblinge">Lieblingsmarken eintragen</a></section>`;
  const da = lieblinge.map(l => ({ l, t: treffer(l) })).filter(x => x.t.length);
  if (!da.length) return `<section class="melder leer"><h2>Heute nichts von deinen Lieblingsmarken</h2><p>Gesucht: ${lieblinge.map(e).join(', ')}. <a href="#lieblinge">Ändern</a></p></section>`;
  // Erst nur der Hinweis; die Angebote erscheinen nach dem Antippen
  return `<section class="melder"><button class="klapp" data-melder="1" aria-expanded="${melderAuf}"><span><b>${da.length === 1 ? `${e(da[0].l)} ist im Angebot` : `${da.length} deiner Lieblingsmarken sind im Angebot`}</b>${da.length > 1 ? `<small>${da.map(x => e(x.l)).join(', ')}</small>` : ''}</span><i>${melderAuf ? 'Zuklappen' : 'Ansehen'}</i></button>${melderAuf ? da.map(x => `${da.length > 1 ? `<h3 class="marke">${e(x.l)}</h3>` : ''}${x.t.slice(0, 3).map(karte).join('')}${x.t.length > 3 ? `<a class="mehr" href="#lieblinge" data-alle="${e(x.l)}">${x.t.length - 3} weitere</a>` : ''}`).join('') : ''}</section>`;
}
function liste() {
  const alle = gueltig().filter(a => !text.trim() || Passen.sucht(text, a, kette(a.k).name)), l = ordne(alle.filter(a => (!wahl.kette || a.k === wahl.kette) && (!wahl.gruppe || a.g === wahl.gruppe) && (!(wahl.sorte || wahl.pack) || trinkt(a, wahl.sorte, wahl.pack))));
  if (!l.length) return `<p class="nichts">${daten.angebote.length ? `Kein Angebot gefunden${text ? ` für „${e(text)}“` : ''}.` : 'Es sind noch keine Angebote geladen. Die Prospekte findest du unter „Märkte“.'}</p>`;
  return `<p class="zahl">${l.length} ${l.length === 1 ? 'Angebot' : 'Angebote'}</p>${l.slice(0, anzahl).map(karte).join('')}${l.length > anzahl ? '<button class="mehr" data-mehr="1">Mehr anzeigen</button>' : ''}`;
}
function filter() {
  const g = gueltig(), n = k => g.filter(a => a.k === k).length, ketten = Object.keys(daten.ketten).filter(k => naechster(k) && n(k)).sort((a, b) => naechster(a).km - naechster(b).km), gruppen = [...new Set(g.map(a => a.g).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
  if (wahl.kette && !ketten.includes(wahl.kette)) wahl.kette = ''; if (wahl.gruppe && !gruppen.includes(wahl.gruppe)) wahl.gruppe = '';
  const hier = g.filter(a => (!wahl.kette || a.k === wahl.kette) && trinkt(a)), zahl = (s, p) => hier.filter(a => trinkt(a, s, p)).length, klein = z => ` <small>${z}</small>`;
  const an = wahl.sorte || wahl.pack, offen = an || /Getr|Bier/.test(wahl.gruppe), sorten = Passen.SORTEN.filter(s => s === wahl.sorte || zahl(s, wahl.pack)), packs = Object.keys(PACK).filter(p => p === wahl.pack || zahl(wahl.sorte, p));
  return `<p class="reihe">Getränke schnell finden</p><div class="wahl" role="group" aria-label="Getränke schnell finden">${SCHNELL.map(([t, s, p], i) => `<button data-schnell="${i}" aria-pressed="${wahl.sorte === s && wahl.pack === p}">${t}${klein(zahl(s, p))}</button>`).join('')}</div>
    ${offen ? `<div class="wahl" role="group" aria-label="Getränk">${an ? '<button data-leer="1">Filter löschen</button>' : ''}<button data-sorte="*" aria-pressed="${!!an && (!wahl.sorte || wahl.sorte === '*')}">Alle Getränke</button>${sorten.map(s => knopf('sorte', s, s, klein(zahl(s, wahl.pack)))).join('')}</div><div class="wahl" role="group" aria-label="Größe">${knopf('pack', '', 'Jede Größe')}${packs.map(p => knopf('pack', p, PACK[p], klein(zahl(wahl.sorte, p)))).join('')}</div>` : ''}
    <div class="wahl" role="group" aria-label="Markt">${knopf('kette', '', 'Alle Märkte')}${ketten.map(k => knopf('kette', k, kette(k).name, ` <small>${n(k)}</small>`)).join('')}</div>
    ${gruppen.length > 1 && !an ? `<div class="wahl" role="group" aria-label="Warengruppe">${knopf('gruppe', '', 'Alles')}${gruppen.map(x => knopf('gruppe', x, x)).join('')}</div>` : ''}
    <div class="wahl klein" role="group" aria-label="Reihenfolge">${knopf('folge', 'nah', 'Nächster Markt')}${knopf('folge', 'preis', 'Günstigste')}${knopf('folge', 'rabatt', 'Größter Rabatt')}</div>`;
}
const SEITEN = {
  angebote: () => `${hinweis()}<section><h2>Alle Angebote</h2><label class="nur-vorlesen" for="suche">Angebote durchsuchen</label><input id="suche" type="search" placeholder="Produkt oder Marke suchen" value="${e(text)}" autocomplete="off" autocapitalize="off" enterkeyhint="search"><div id="filter">${filter()}</div><div id="liste">${liste()}</div></section>`,
  lieblinge: () => `<section><h2>Lieblingsmarken</h2><form id="neu"><label for="marke">Marke oder Artikel</label><div><input id="marke" maxlength="60" placeholder="z. B. Kiste Becks" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"><button class="taste">Merken</button></div><ul id="vor" aria-label="Vorschläge" aria-live="polite"></ul><p id="fehler" role="alert">${e(meldung)}</p></form>
    <p class="klein">Es geht auch genauer: „Kiste Bier“, „6er Träger Cola“, „große Flasche Whisky“. Die Liste bleibt auf diesem Gerät.</p></section>${lieblinge.map((l, i) => { const t = treffer(l); return `<section class="liebling"><h2>${e(l)} <button data-weg="${i}" aria-label="${e(l)} entfernen">Entfernen</button></h2>${t.length ? `<button class="mehr" data-auf="${e(l)}" aria-expanded="${auf.has(l)}">${auf.has(l) ? 'Zuklappen' : `${t.length} ${t.length === 1 ? 'Angebot' : 'Angebote'} ansehen`}</button>${auf.has(l) ? t.map(karte).join('') : ''}` : '<p class="nichts">Zurzeit nicht im Angebot.</p>'}</section>`; }).join('')}`,
  maerkte: () => { const ketten = Object.keys(daten.ketten).filter(naechster).sort((a, b) => naechster(a).km - naechster(b).km);
    return `<section><h2>Märkte und Prospekte</h2>${ketten.map(k => { const c = kette(k), m = daten.maerkte.filter(x => x.kette === k), n = gueltig().filter(a => a.k === k).length, u = sicher(c.prospekt);
      return `<article class="markt"><h3>${e(c.name)}</h3><p>${n ? `${n} ${n === 1 ? 'Angebot' : 'Angebote'}, geprüft am ${tag(c.geprueft, 1)}${c.shop ? '. Preise aus dem Onlineshop, im Markt können sie abweichen' : ''}` : c.liest ? 'Angebote ließen sich zuletzt nicht lesen' : 'Lässt sich nicht automatisch lesen, deshalb hier nur der Link'}</p>${u ? `<a class="taste" href="${u}" target="_blank" rel="noopener">Zu den Angeboten</a>` : ''}
        <details><summary>${m.length} ${m.length === 1 ? 'Markt' : 'Märkte'}, nächster ${e(m[0].ort || '')} ${km(m[0].km)}</summary><ul>${m.map(x => `<li><a href="https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lon}" target="_blank" rel="noopener">${e([x.str, x.ort].filter(Boolean).join(', ') || x.name)}</a> <span>${km(x.km)}</span></li>`).join('')}</ul></details></article>`; }).join('')}</section>`; },
};
const seite = () => SEITEN[location.hash.slice(1)] ? location.hash.slice(1) : 'angebote';
function zeichnen() {
  if (!daten) return; const s = seite();
  document.querySelectorAll('#reiter a').forEach(a => a.hash === '#' + s ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#stand').textContent = `25 km um Neuheede, Stand ${tag(daten.stand, 1)}`; inhalt.innerHTML = SEITEN[s]();
}
const nurListe = () => { const l = [...document.querySelectorAll('#filter .wahl')].map(x => x.scrollLeft); $('#filter').innerHTML = filter(); const z = [...document.querySelectorAll('#filter .wahl')]; z.forEach((x, i) => { const w = l.length === z.length ? l[i] : x.getAttribute('aria-label') === 'Getränke schnell finden' ? l[0] : 0, b = x.querySelector('[aria-pressed=true]'); x.scrollLeft = w || 0; if (b && (b.offsetLeft < x.scrollLeft || b.offsetLeft + b.offsetWidth > x.scrollLeft + x.clientWidth)) x.scrollLeft = b.offsetLeft - 60; }); $('#liste').innerHTML = liste(); };
addEventListener('hashchange', () => { meldung = ''; zeichnen(); scrollTo(0, 0); });
let warte;
const vorschlaege = s => {
  const g = gueltig(), l = Vorschlag.finde(s, daten.angebote, lieblinge), eigen = s.replace(/\s+/g, ' ').trim(), zahl = x => { const n = g.filter(a => Passen.passt(x, a)).length; return n ? ` <small>${n}-mal im Angebot</small>` : ''; };
  // Auch Unbekanntes lässt sich merken
  const frei = eigen.length > 2 && l.length < 3 && ![...l, ...lieblinge].some(x => Passen.flach(x) === Passen.flach(eigen)) && Passen.lesen(eigen).muss.length;
  return l.map(x => `<li><button type="button" data-vor="${e(x)}">${e(x)}${zahl(x)}</button></li>`).join('') + (frei ? `<li><button type="button" data-vor="${e(eigen)}">„${e(eigen)}“ so merken${zahl(eigen)}</button></li>` : '');
};
function merken(roh) {
  const w = roh.replace(/\s+/g, ' ').trim();
  if (!Passen.lesen(w).muss.length) meldung = w ? 'Bitte auch die Marke oder den Artikel nennen, zum Beispiel „Kiste Becks“.' : 'Bitte eine Marke oder einen Artikel eintragen.';
  else if (lieblinge.some(l => Passen.flach(l) === Passen.flach(w))) meldung = `„${w}“ steht schon auf deiner Liste.`;
  else { lieblinge.unshift(w); meldung = schreib('angebote-lieblinge', lieblinge) ? '' : 'Dein Browser erlaubt kein Speichern. Die Liste gilt nur, bis du die App schließt.'; }
  zeichnen();
}
inhalt.oninput = ev => {
  if (ev.target.id === 'marke' && daten) { $('#vor').innerHTML = vorschlaege(ev.target.value); $('#fehler').textContent = meldung = ''; }
  if (ev.target.id === 'suche') { clearTimeout(warte); warte = setTimeout(() => { text = ev.target.value; anzahl = 60; if ($('#liste')) nurListe(); }, 120); } };
inhalt.onkeydown = ev => { if (ev.target.id === 'suche' && ev.key === 'Enter') ev.target.blur(); };
inhalt.onsubmit = ev => {
  ev.preventDefault(); merken($('#marke').value); $('#marke').focus();
};
inhalt.onclick = ev => {
  const alle = ev.target.closest('[data-alle]'); if (alle) auf.add(alle.dataset.alle);
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.vor) return merken(d.vor);
  if (d.melder) { melderAuf = !melderAuf; b.closest('.melder').outerHTML = hinweis(); return $('.klapp').focus({ preventScroll: true }); }
  if (d.auf) { auf.has(d.auf) ? auf.delete(d.auf) : auf.add(d.auf); const y = scrollY; zeichnen(); scrollTo(0, y); return [...document.querySelectorAll('[data-auf]')].find(x => x.dataset.auf === d.auf)?.focus({ preventScroll: true }); }
  if (d.weg) { lieblinge.splice(+d.weg, 1); schreib('angebote-lieblinge', lieblinge); return zeichnen(); }
  if (d.leer) { wahl.sorte = wahl.pack = ''; anzahl = 60; schreib('angebote-wahl', wahl); }
  else if (d.schnell) { const [, s, p] = SCHNELL[d.schnell], an = wahl.sorte === s && wahl.pack === p; Object.assign(wahl, { sorte: an ? '' : s, pack: an ? '' : p, gruppe: '' }); anzahl = 60; schreib('angebote-wahl', wahl); }
  else if (d.mehr) anzahl += 100; else { const n = ['kette', 'gruppe', 'sorte', 'pack', 'folge'].find(x => x in d); if (!n) return; wahl[n] = d[n]; if (n === 'gruppe') wahl.sorte = wahl.pack = ''; else if (n === 'sorte' || n === 'pack') wahl.gruppe = wahl.sorte || wahl.pack ? '' : wahl.gruppe; anzahl = 60; schreib('angebote-wahl', wahl); }
  nurListe();
};
const hole = u => fetch(u).then(r => r.ok ? r.json() : null).then(d => Array.isArray(d?.maerkte) && Array.isArray(d.angebote) ? d : null).catch(() => null);
const nimm = d => { if (d && (!daten || d.stand > daten.stand)) { const tippt = document.activeElement?.id === 'marke'; // Ältere Stände enthalten noch niederländische Märkte
  d.maerkte = d.maerkte.filter(m => !m.nl); const da = new Set(d.maerkte.map(m => m.kette)); d.angebote = d.angebote.filter(a => da.has(a.k)); daten = d; if (!tippt) zeichnen(); } };
Promise.all([hole('daten.json').then(nimm), hole(QUELLE).then(nimm)]).then(() => { if (!daten) { $('#stand').textContent = 'Keine Daten'; inhalt.innerHTML = '<p class="nichts">Die Angebote konnten nicht geladen werden. Bitte die Internetverbindung prüfen und die Seite neu öffnen.</p>'; } });
// Bleibt die App im Hintergrund offen, beim Zurückkehren neu nachsehen
document.addEventListener('visibilitychange', () => { if (!document.hidden && daten) hole(QUELLE).then(nimm); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
}
