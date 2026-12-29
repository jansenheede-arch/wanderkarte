// Speisekarten: Übersicht nach Art, Suche über alle Betriebe, Karte je Betrieb mit eigener Suche.
{
const $ = s => document.querySelector(s), inhalt = $('#inhalt'), suche = $('#suche');
const QUELLE = 'https://raw.githubusercontent.com/jansenheede-arch/wanderkarte/speisekarten-daten/daten.json';
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const euro = p => p.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const preis = p => p.map(euro).join(' / ') + ' €', km = k => k.toLocaleString('de-DE', { minimumFractionDigits: 1 }) + ' km';
const tag = d => new Date(d + (d.length === 10 ? 'T12:00' : '')).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const zahl = o => o.karte ? o.karte.gruppen.reduce((s, g) => s + g.gerichte.length, 0) : 0;
const sicher = u => /^https?:\/\//i.test(u || '') ? e(u) : '';
const merk = { lies: () => { try { return JSON.parse(localStorage.speisekarten || '{}'); } catch { return {}; } }, schreib() { try { localStorage.speisekarten = JSON.stringify(wahl); } catch {} } };
const wahl = { art: '', nur: true, folge: 'nah', ...merk.lies() };
let daten = null, text = '', hoehe = 0, offen = {}, voll = false;

const symbol = { karte: '<path d="M12 21s-7-6-7-11.500a7 7 0 0 1 14 0C19 15 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>', tel: '<path d="M6 3h3.500l1.500 5-2.500 1.500a12 12 0 0 0 6 6L16 13l5 1.500V18a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>', netz: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>', lupe: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>' };
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${symbol[n]}</svg>`;
function hervor(s) {
  // Treffer markieren, soweit das gesuchte Wort so im Text steht
  const ws = text.trim().split(/[\s,;+]+/).filter(w => w.length > 1).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ae|ä|a/gi, '(?:ä|ae|a)').replace(/oe|ö|o(?!\?)/gi, '(?:ö|oe|o)').replace(/ue|ü|u/gi, '(?:ü|ue|u)'));
  if (!ws.length) return e(s);
  return String(s ?? '').split(new RegExp('(' + ws.join('|') + ')', 'i')).map((t, i) => i % 2 ? `<mark>${e(t)}</mark>` : e(t)).join('');
}
const gericht = (x, o) => {
  let alt = '';
  if (x.alt) { const hoch = x.p[0] > x.alt[0]; alt = `<div class="alt"><span class="${hoch ? 'hoch' : 'runter'}">${hoch ? 'Teurer' : 'Günstiger'} seit ${tag(x.seit)}</span>, vorher ${preis(x.alt)}</div>`; }
  const innen = `<b>${x.nr ? e(x.nr) + '. ' : ''}${hervor(x.n)}</b><span class="p">${preis(x.p)}</span>${x.b ? `<p>${hervor(x.b)}</p>` : ''}${alt}`;
  return o ? `<a class="gericht" href="#o/${e(o.id)}">${innen}</a>` : `<div class="gericht">${innen}</div>`;
};
const ortVon = o => o.teil ? `${o.teil} (${o.ort.replace(/ \(.*/, '')})` : o.ort;
const zeile = o => `<a class="betrieb${o.karte ? '' : ' ohne'}" href="#o/${e(o.id)}"><h3>${hervor(o.name)}</h3><span class="km">${km(o.km)}</span><p>${e(ortVon(o))}${o.ort ? ' · ' : ''}${o.karte ? `${zahl(o)} Gerichte${spanne(o)}` : 'keine Karte im Netz'}</p></a>`;
function spanne(o) {
  const p = o.karte.gruppen.flatMap(g => g.gerichte.map(x => x.p[0])).sort((a, b) => a - b), m = p[Math.floor(p.length / 2)];
  return p.length > 7 ? `, meist um ${Math.round(m)} €` : '';
}
const auswahl = () => daten.orte.filter(o => !wahl.nur || o.karte);
const knopf = (n, w, t, zusatz = '') => `<button data-${n}="${e(w)}" aria-pressed="${String(wahl[n]) === String(w)}">${e(t)}${zusatz}</button>`;

function uebersicht() {
  const orte = auswahl(), jeArt = Object.groupBy ? Object.groupBy(orte, o => o.art) : orte.reduce((m, o) => ((m[o.art] ||= []).push(o), m), {});
  const arten = daten.arten.filter(a => jeArt[a]);
  if (wahl.art && !jeArt[wahl.art] && !text) wahl.art = '';
  let h = `<div class="wahl" role="group" aria-label="Art der Küche">${knopf('art', '', 'Alle', ` <small>${orte.length}</small>`)}${arten.map(a => knopf('art', a, a, ` <small>${jeArt[a].length}</small>`)).join('')}</div>
    <div class="wahl klein" role="group" aria-label="Filter">${knopf('nur', 'true', 'Mit Speisekarte')}${knopf('nur', 'false', 'Alle Betriebe')}</div>`;
  if (text.trim()) h += treffer(daten.orte.filter(o => !wahl.art || o.art === wahl.art)); // auch Betriebe ohne Karte, sonst wirken sie wie vergessen
  else {
    const zeigen = wahl.art ? [wahl.art] : arten;
    h += zeigen.map(a => { const l = jeArt[a] || [], kurz = !wahl.art && !offen[a] && l.length > 8 ? l.slice(0, 6) : l;
      return `<section><h2>${e(a)} <small>nächste zuerst</small></h2><div class="betriebe">${kurz.map(zeile).join('')}</div>${kurz.length < l.length ? `<button class="mehr" data-mehr="${e(a)}">Alle ${l.length} anzeigen</button>` : ''}</section>`; }).join('') || '<p class="leer">Für diese Auswahl gibt es keinen Betrieb.</p>';
  }
  return h;
}
function treffer(orte) {
  const r = Suche.suchen(orte, text), mit = r.filter(x => x.gerichte.length && !(x.betrieb && x.gerichte.length === zahl(x.o))), namen = r.filter(x => x.betrieb).sort((a, b) => !!b.o.karte - !!a.o.karte), n = mit.reduce((s, x) => s + x.gerichte.length, 0);
  if (!r.length) return `<p class="leer">Nichts gefunden für „${e(text)}“.${wahl.art ? ' Vielleicht hilft ein weiterer Filter oben.' : ''}</p>`;
  let h = '';
  if (namen.length) h += `<section><h2>Betriebe <small>${namen.length}</small></h2><div class="betriebe">${namen.slice(0, voll ? 999 : 40).map(x => zeile(x.o)).join('')}</div></section>`;
  if (n) {
    h += `<section><h2>Gerichte <small>${n} in ${mit.length} ${mit.length === 1 ? 'Karte' : 'Karten'}</small></h2><div class="wahl klein" role="group" aria-label="Reihenfolge">${knopf('folge', 'nah', 'Nächste zuerst')}${knopf('folge', 'preis', 'Günstigste zuerst')}</div>`;
    if (wahl.folge === 'preis') {
      const l = mit.flatMap(x => x.gerichte.map(g => ({ ...g, o: x.o }))).sort((a, b) => b.name - a.name || a.x.p[0] - b.x.p[0] || a.o.km - b.o.km);
      h += l.slice(0, voll ? 2000 : 60).map(g => gericht({ ...g.x, nr: '', b: `${g.o.name}, ${ortVon(g.o)} · ${km(g.o.km)}${g.x.b ? ' · ' + g.x.b : ''}` }, g.o)).join('') + '</section>';
      if (l.length > 60 && !voll) h += '<button class="mehr" data-voll="1">Alle Treffer anzeigen</button>';
    } else {
      h += '</section>' + mit.slice(0, voll ? 999 : 25).map(x => `<section><h2><a href="#o/${e(x.o.id)}">${e(x.o.name)}</a> <small>${e(ortVon(x.o))}, ${km(x.o.km)}</small></h2>${x.gerichte.slice(0, voll ? 200 : 5).map(g => gericht({ ...g.x, nr: '' }, x.o)).join('')}${x.gerichte.length > 5 && !voll ? `<a class="mehr" style="display:block" href="#o/${e(x.o.id)}">${x.gerichte.length - 5} weitere in dieser Karte</a>` : ''}</section>`).join('');
      if (mit.length > 25 && !voll) h += '<button class="mehr" data-voll="1">Alle Treffer anzeigen</button>';
    }
  }
  return h;
}
function betrieb(o) {
  const k = o.karte, ziel = `https://www.google.com/maps/dir/?api=1&destination=${o.ungefaehr ? encodeURIComponent([o.name, o.str, o.plz + ' ' + o.ort].join(', ')) : o.lat + ',' + o.lon}`, web = sicher(o.web), tel = (o.tel || '').split(';')[0].trim();
  let h = `<div class="angaben"><p>${e(o.art)} · ${km(o.km)}</p><p>${e([o.str, [o.plz, ortVon(o)].filter(Boolean).join(' ')].filter(Boolean).join(', '))}</p>${o.zeiten ? `<p>Geöffnet: ${e(zeiten(o.zeiten))}</p>` : ''}</div>
    <div class="tasten"><a href="${ziel}" target="_blank" rel="noopener">${svg('karte')}Route</a>${tel ? `<a href="tel:${e(tel.replace(/[^\d+]/g, ''))}">${svg('tel')}Anrufen</a>` : ''}${web ? `<a href="${web}" target="_blank" rel="noopener">${svg('netz')}Website</a>` : ''}${k ? '' : `<a href="https://www.google.com/search?q=${encodeURIComponent(o.name + ' ' + o.ort + ' Speisekarte')}" target="_blank" rel="noopener">${svg('lupe')}Karte suchen</a>`}</div>`;
  if (!k) {
    const grund = { 'nicht erreichbar': 'Die Website des Betriebs war bei der letzten Prüfung nicht erreichbar.', 'gesperrt': 'Die Website des Betriebs erlaubt kein automatisches Auslesen.', 'keine Preise': 'Auf der Website des Betriebs wurde keine lesbare Karte mit Preisen gefunden.', unvollstaendig: 'Die Karte ließ sich diesmal nicht vollständig lesen.' }[o.problem] || 'Für diesen Betrieb ist keine eigene Website bekannt.';
    return h + `<div class="hinweis"><b>Keine Speisekarte vorhanden</b>${grund} Beim nächsten Durchlauf wird wieder nachgesehen.</div>`;
  }
  const tageAlt = (Date.now() - Date.parse(k.geprueft)) / 864e5, jahre = k.datum ? (Date.now() - Date.parse(k.datum)) / 3.156e10 : 0;
  h += `<p class="hinweis">Zuletzt geprüft am ${tag(k.geprueft)}. Quelle: ${k.quellen.filter(sicher).slice(0, 4).map((q, i) => `<a href="${sicher(q)}" target="_blank" rel="noopener">${/\.pdf/i.test(q) ? 'PDF' : 'Karte'}${k.quellen.length > 1 ? ' ' + (i + 1) : ''} ${k.fremd ? 'bei ' + e(k.fremd) : 'des Betriebs'}</a>`).join(', ')}${k.fremd && k.datum && jahre <= 1.5 ? `, dort zuletzt geändert am ${tag(k.datum)}` : ''}.${k.fremd ? k.teil ? ' Der Betrieb selbst zeigt nur einen Teil seiner Karte.' : ' Der Betrieb selbst zeigt keine Karte im Netz.' : ''}</p>`;
  if (tageAlt > 10) h += `<div class="hinweis gelb"><b>Preise seit ${Math.floor(tageAlt)} Tagen nicht bestätigt</b>Die Website war bei den letzten Prüfungen nicht lesbar. Bitte vor dem Besuch nachfragen.</div>`;
  if (jahre > 1.5) h += `<div class="hinweis gelb"><b>Karte vom ${tag(k.datum)}</b>${k.fremd ? 'Eine neuere war nicht zu finden.' : 'Der Betrieb hat seitdem keine neuere Datei veröffentlicht.'} Die Preise vor Ort können höher sein.</div>`;
  if (k.foto) h += '<div class="hinweis gelb"><b>Von Fotos der Karte abgeschrieben</b>Neue Preise erscheinen hier erst, wenn dort neue Fotos eingestellt werden. Im Zweifel bitte anrufen.</div>';
  if (k.ocr) h += '<div class="hinweis gelb"><b>Von einem Foto abgelesen</b>Diese Karte gibt es nur als Bild. Einzelne Namen oder Preise können falsch erkannt sein.</div>';
  const g = Suche.inKarte(k.gruppen, text), alle = k.gruppen;
  if (!text.trim() && alle.filter(x => x.name).length > 2) h += `<div class="wahl" role="group" aria-label="Zu einem Abschnitt springen">${alle.map((x, i) => x.name ? `<button data-zu="g${i}">${e(x.name)}</button>` : '').join('')}</div>`;
  if (text.trim()) { const n = g.reduce((s, x) => s + x.gerichte.length, 0); h += n ? `<p class="angaben">${n} ${n === 1 ? 'Gericht' : 'Gerichte'} gefunden</p>` : `<p class="leer">„${e(text)}“ steht nicht auf dieser Karte.</p>`; }
  return h + g.map(x => `<section id="g${text.trim() ? '' : alle.indexOf(x)}"><h2>${hervor(x.name || 'Karte')}</h2>${x.gerichte.map(y => gericht(y)).join('')}</section>`).join('');
}
const zeiten = s => s.replace(/\bTu\b/g, 'Di').replace(/\bWe\b/g, 'Mi').replace(/\bTh\b/g, 'Do').replace(/\bSu\b/g, 'So').replace(/\bPH\b/g, 'Feiertage').replace(/\boff\b|\bclosed\b/g, 'geschlossen').replace(/;\s*/g, '; ').replace(/,(?=\S)/g, ', ').replace(/"/g, '');

const aktuell = () => location.hash.startsWith('#o/') && daten?.orte.find(o => o.id === decodeURIComponent(location.hash.slice(3)));
function zeichnen() {
  if (!daten) return;
  const o = aktuell();
  $('#zurueck').hidden = !o; $('#kopf').classList.toggle('klein', !!o); $('#titel').textContent = o ? o.name : 'Futtern wie bei Muttern'; document.title = o ? o.name + ' – Speisekarte' : 'Futtern wie bei Muttern';
  $('#stand').textContent = o ? ortVon(o) || o.art : `25 km um Neuheede, geprüft am ${tag(daten.stand)}`;
  const name = o ? 'In dieser Speisekarte suchen' : 'Restaurant oder Gericht suchen'; suche.placeholder = name; $('#sucheName').textContent = name; $('#suchzeile').hidden = !!o && !o.karte;
  const links = [...document.querySelectorAll('#inhalt .wahl')].map(x => x.scrollLeft);
  inhalt.innerHTML = o ? betrieb(o) : uebersicht();
  document.querySelectorAll('#inhalt .wahl').forEach((x, i) => { x.scrollLeft = links[i] || 0; });
}

// Vorschläge unter dem Suchfeld
const vor = $('#vor'); let liste = [], stelle = -1;
function schliessen() { vor.hidden = true; vor.innerHTML = ''; liste = []; stelle = -1; suche.setAttribute('aria-expanded', 'false'); suche.removeAttribute('aria-activedescendant'); }
function vorschlagen() {
  if (!daten) return; const o = aktuell(), l = Vorschlag.finde(o ? kartenListe(o) : daten.orte, daten.arten, suche.value, !!o);
  schliessen(); if (!l.length || l.length === 1 && l[0].art !== 'betrieb' && Suche.flach(l[0].text) === Suche.flach(suche.value.trim())) return;
  const neben = x => x.art === 'betrieb' ? `${ortVon(x.o)}${x.o.ort ? ', ' : ''}${km(x.o.km)}` : x.art === 'ort' ? `Ort, ${x.zahl} ${x.zahl === 1 ? 'Betrieb' : 'Betriebe'}` : x.art === 'kueche' ? 'Küche' : 'Gericht';
  liste = l; vor.innerHTML = l.map((x, i) => `<li role="option" id="vor${i}" aria-selected="false" data-i="${i}"><span>${e(x.text)}</span>${o ? '' : `<small>${e(neben(x))}</small>`}</li>`).join(''); vor.hidden = false; suche.setAttribute('aria-expanded', 'true');
}
const einzeln = new WeakMap(), kartenListe = o => { let l = einzeln.get(o); if (!l) einzeln.set(o, l = [o]); return l; };
function waehlen(x) {
  clearTimeout(warte); schliessen(); suche.blur(); voll = false;
  if (x.art === 'betrieb') { text = suche.value; gekommen = true; location.hash = 'o/' + encodeURIComponent(x.o.id); return; }
  if (x.art === 'kueche') { wahl.art = x.text; merk.schreib(); text = suche.value = ''; } else text = suche.value = x.text;
  zeichnen(); if (scrollY > $('#suchzeile').offsetTop + 5 && $('#suchzeile').offsetTop > 5) inhalt.scrollIntoView();
}
vor.onpointerdown = ev => ev.preventDefault();   // Suchfeld behält den Fokus, bis gewählt ist
vor.onclick = ev => { const l = ev.target.closest('li'); if (l) waehlen(liste[l.dataset.i]); };
document.addEventListener('pointerdown', ev => { if (!ev.target.closest('#suchzeile')) schliessen(); });
suche.onblur = () => setTimeout(() => { if (document.activeElement !== suche) schliessen(); }, 150);
suche.onfocus = () => { if (suche.value.trim()) vorschlagen(); };

let vorher = null, uebersichtText = '';
function wechsel() {
  schliessen(); clearTimeout(warte);
  const o = aktuell(), id = o ? o.id : '';
  if (vorher === id) return zeichnen();
  if (!vorher && vorher !== null) { hoehe = altHoehe; uebersichtText = text; }
  vorher = id; text = suche.value = id ? '' : uebersichtText; zeichnen();
  document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, id ? 0 : hoehe); document.documentElement.style.scrollBehavior = '';
  if (id) inhalt.focus({ preventScroll: true });
}
let altHoehe = 0; addEventListener('scroll', () => { if (!location.hash.startsWith('#o/')) altHoehe = scrollY; }, { passive: true });
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
addEventListener('hashchange', wechsel);
$('#zurueck').onclick = () => { if (gekommen) history.back(); else location.hash = ''; };
let gekommen = false, warte;
suche.oninput = () => { clearTimeout(warte); warte = setTimeout(() => { text = suche.value; voll = false; zeichnen(); vorschlagen(); if (scrollY > $('#suchzeile').offsetTop + 5 && $('#suchzeile').offsetTop > 5) inhalt.scrollIntoView(); }, 120); };
suche.onkeydown = ev => {
  if (ev.key === 'Enter') { if (stelle >= 0) { ev.preventDefault(); waehlen(liste[stelle]); } else { clearTimeout(warte); if (text !== suche.value) { text = suche.value; zeichnen(); } schliessen(); suche.blur(); } }
  else if (ev.key === 'Escape' && liste.length) { ev.preventDefault(); schliessen(); }
  else if (liste.length && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp')) {
    ev.preventDefault(); vor.children[stelle]?.setAttribute('aria-selected', 'false'); stelle = (stelle + (ev.key === 'ArrowDown' ? 1 : -1) + liste.length + (stelle < 0 && ev.key === 'ArrowUp' ? 1 : 0)) % liste.length;
    vor.children[stelle].setAttribute('aria-selected', 'true'); vor.children[stelle].scrollIntoView({ block: 'nearest' }); suche.setAttribute('aria-activedescendant', 'vor' + stelle);
  }
};
inhalt.onclick = ev => {
  if (ev.target.closest('a[href^="#o/"]')) { gekommen = true; return; }
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.zu) return document.getElementById(d.zu)?.scrollIntoView();
  if (d.mehr) offen[d.mehr] = true; else if (d.voll) voll = true;
  else for (const n of ['art', 'nur', 'folge']) if (n in d) { wahl[n] = n === 'nur' ? d[n] === 'true' : d[n]; merk.schreib(); }
  zeichnen();
};

// Mitgelieferter Stand sofort, danach der neueste aus dem Netz
const hole = u => fetch(u).then(r => r.ok ? r.json() : null).then(d => Array.isArray(d?.orte) && d.orte.length ? d : null).catch(() => null);
const nimm = d => { if (d && (!daten || d.stand > daten.stand)) { d.orte = d.orte.filter(o => !o.nl); daten = d; vorher === null ? wechsel() : zeichnen(); } };
Promise.all([hole('daten.json').then(nimm), hole(QUELLE).then(nimm)]).then(() => { if (!daten) { $('#stand').textContent = 'Keine Daten'; inhalt.innerHTML = '<p class="leer">Die Speisekarten konnten nicht geladen werden. Bitte die Internetverbindung prüfen und die Seite neu öffnen.</p>'; } });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
}
