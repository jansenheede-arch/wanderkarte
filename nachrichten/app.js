'use strict';
const DATEN = 'https://raw.githubusercontent.com/jansenheede-arch/wanderkarte/nachrichten-daten/nachrichten.enc.json';
const LAENDER = { emsland: 'Emsland', deutschland: 'Deutschland', russland: 'Russland', indien: 'Indien', suedkorea: 'Südkorea', china: 'China', usa: 'Amerika' };
const LNAMEN = { ...LAENDER, welt: 'Welt', sport: 'Sport', '': 'Überblick' };
const RUBRIKEN = ['Politik', 'Wirtschaft', 'Panorama', 'Kultur', 'Wissen', 'KI & Technik', 'Sport'];
const THEMEN = [['', 'Alles'], ['KI', 'KI'], ['Autos', 'Autos'], ['Roboter', 'Roboter'], ['Technik', 'Chips & Technik']];
const SPRACHEN = { en: 'Englischen', ru: 'Russischen', hi: 'Hindi', ko: 'Koreanischen', zh: 'Chinesischen' };
const TAG = 864e5, $ = s => document.querySelector(s), inhalt = $('#inhalt');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const webadresse = u => /^https?:\/\//i.test(u || '') ? u : '';
const uhr = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const SVG = p => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const I = { play: SVG('M8 5v14l11-7z'), pause: SVG('M8 5v14M16 5v14'), weiter: SVG('M6 5l9 7-9 7zM18 5v14'), zurueck: SVG('M18 5l-9 7 9 7zM6 5v14'), zu: SVG('M6 6l12 12M18 6 6 18'), ton: SVG('M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11') };

let daten = null, ladefehler = false, passwort = '', gesperrt = '';
try { passwort = localStorage.getItem('nachrichten-passwort') || ''; } catch {}
let z = { b: 'heute', land: '', rubrik: '', art: 'zeitung', kiland: '', thema: '' };
try { z = { ...z, ...JSON.parse(localStorage.getItem('nachrichten-ansicht') || '{}') }; } catch {}

function vor(t) {
  const m = Math.max(0, Math.round((Date.now() - t) / 6e4));
  return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} Min.` : m < 1440 ? `vor ${Math.round(m / 60)} Std.` : m < 2880 ? 'vor 1 Tag' : `vor ${Math.floor(m / 1440)} Tagen`;
}
// Auch bei älterer Ausgabe nie Meldungen über 24 Stunden zeigen
const frisch = o => o.z > Date.now() - TAG;
const news = () => daten.artikel.filter(frisch);
// Reine Technikmeldungen stehen im Bereich KI; in „Heute“ nur, wenn mehrere Medien berichten
const allgemein = () => news().filter(a => a.r !== 'KI & Technik' || a.auch?.length);
const videos = () => daten.videos.filter(v => frisch(v) && v.d <= 900);

// ---------- Bausteine ----------
const herkunft = a => a.ot && SPRACHEN[a.sp] ? `aus dem ${SPRACHEN[a.sp]} übersetzt` : '';
const meldung = (a, gross) => `<button class="m${gross ? ' gross' : ''}" data-a="${esc(a.id)}"><h3>${esc(a.t)}</h3>${a.x ? `<p>${esc(a.x)}</p>` : ''}
  <span class="info"><b>${esc(LNAMEN[a.l])}</b> · ${esc(a.q)} · ${vor(a.z)}${herkunft(a) ? ' · ' + herkunft(a) : ''}${a.auch?.length ? ` · auch in ${a.auch.length} ${a.auch.length > 1 ? 'weiteren Medien' : 'weiterem Medium'}` : ''}</span></button>`;
const film = v => `<button class="v" data-v="${esc(v.id)}"><span class="zeit">${I.play}${uhr(v.d)}</span><span><h3>${esc(v.t)}</h3><span class="info">${esc(v.th && v.th !== v.t ? v.th + ' · ' : '')}${esc(v.q)} · ${vor(v.z)}</span></span></button>`;
const wahl = (feld, eintraege, klein) => `<div class="wahl${klein ? ' klein' : ''}" role="group">${eintraege.map(([w, n]) => `<button data-feld="${feld}" data-wert="${esc(w)}" aria-pressed="${z[feld] === w}">${esc(n)}</button>`).join('')}</div>`;
const laenderwahl = () => wahl('land', [['', 'Alle gemischt'], ...Object.entries(LAENDER)]);
const leer = t => `<p class="leer">${t}</p>`;

// Gemischt: reihum das jeweils Wichtigste jedes Landes, damit kein Land alles verdrängt
function gemischt(liste, n) {
  const je = Object.keys(LAENDER).map(l => liste.filter(a => a.l === l && !a.doppelt)), aus = [];
  for (let i = 0; aus.length < n && je.some(x => x[i]); i++) aus.push(...je.map(x => x[i]).filter(Boolean).sort((a, b) => b.s - a.s));
  return aus.slice(0, n);
}
const auswahl = (liste, n) => z.land ? liste.filter(a => a.l === z.land && !a.doppelt).slice(0, n) : gemischt(liste, n);

// ---------- Ansichten ----------
const ansicht = {
  heute() {
    const l = auswahl(allgemein(), z.land ? 25 : 28), s = baueSendung();
    const v = videos().filter(v => !v.sport && (!z.land || v.l === z.land)).slice(0, 3);
    return laenderwahl()
      + (s.teile.length ? `<button class="sendung" id="sendung"><i class="los">${I.play}</i><span><b>${z.land ? esc(LAENDER[z.land]) + ' in' : 'Die Welt in'} ${Math.max(1, Math.ceil(s.dauer / 60))} Minuten</b><span>${s.teile.length} Beiträge, Videos und vorgelesene Meldungen</span></span></button>` : '')
      + (l.length ? `<div class="liste">${l.map((a, i) => meldung(a, !i)).join('')}</div>` : leer('Aus den letzten 24 Stunden liegt hier nichts vor.'))
      + (v.length ? `<section><h2>Im Fernsehen</h2><div class="videos">${v.map(film).join('')}</div></section>` : '');
  },
  tv() {
    const alle = videos().filter(v => !z.land || v.l === z.land);
    const teile = z.land ? [[z.land, alle]] : [...Object.keys(LAENDER).map(l => [l, alle.filter(v => v.l === l && !v.sport)]), ['welt', alle.filter(v => v.l === 'welt' && !v.sport)], ['sport', alle.filter(v => v.sport)]];
    return laenderwahl() + (teile.filter(([, l]) => l.length).map(([l, vs]) => `<section><h2>${LNAMEN[l]}</h2><div class="videos">${vs.map(film).join('')}</div></section>`).join('')
      || leer(`In den Mediatheken gibt es dazu gerade kein Video aus den letzten 24 Stunden.${z.land ? ' Unter „Heute“ kannst du dir die Meldungen als Sendung vorlesen lassen.' : ''}`));
  },
  zeitungen() {
    const heft = z.art === 'zeitschrift';
    const passt = daten.artikel.filter(a => (heft ? a.a === 'zeitschrift' : a.a !== 'zeitschrift' && frisch(a)) && a.z > Date.now() - 7 * TAG && (!z.land || a.l === z.land) && (!z.rubrik || a.r === z.rubrik));
    const je = new Map();
    for (const a of passt) { const k = a.ps ? 'ps|' + a.l : a.q + '|' + (a.q.startsWith('tagesschau') ? '' : a.l); je.has(k) ? je.get(k).push(a) : je.set(k, [a]); }
    const reihe = Object.keys(LAENDER);
    const blaetter = [...je].sort(([, a], [, b]) => reihe.indexOf(a[0].l) - reihe.indexOf(b[0].l) || !!a[0].ps - !!b[0].ps || b.length - a.length);
    return wahl('art', [['zeitung', 'Zeitungen'], ['zeitschrift', 'Zeitschriften']]) + laenderwahl().replace('Alle gemischt', 'Alle Länder')
      + wahl('rubrik', [['', 'Alle Rubriken'], ...RUBRIKEN.map(r => [r, r])], true)
      + (heft ? '<p class="info">Zeitschriften erscheinen seltener. Hier siehst du die letzten 7 Tage.</p>' : '')
      + (blaetter.length ? `<div class="zeitungen">${blaetter.map(([, l]) => {
        const a = l[0], name = a.ps ? 'Weitere Medien' : a.q, hin = daten.hinweise?.[a.q];
        return `<section><div class="zk"><h2>${esc(name)}</h2><small>${esc(LNAMEN[a.l])}${hin ? ', ' + esc(hin) : ''}</small></div><div class="liste">${l.slice(0, z.land ? 12 : 5).map(x => meldung(x)).join('')}</div></section>`;
      }).join('')}</div>` : leer('Für diese Auswahl gibt es gerade nichts. Wähle ein anderes Land oder eine andere Rubrik.'));
  },
  ki() {
    const alle = kiMeldungen(), s = baueSendung(), l = [];
    const je = ['china', 'usa'].map(x => alle.filter(a => a.l === x)); // abwechselnd China und Amerika
    for (let i = 0; l.length < 60 && je.some(x => x[i]); i++) l.push(...je.map(x => x[i]).filter(Boolean));
    const v = videos().filter(v => v.k && (z.kiland ? v.l === z.kiland : v.l === 'china' || v.l === 'usa') && (!z.thema || v.k.includes(z.thema)));
    return wahl('kiland', [['', 'China und Amerika'], ['china', 'China'], ['usa', 'Amerika']]) + wahl('thema', THEMEN, true)
      + (s.teile.length > 1 ? `<button class="sendung" id="sendung"><i class="los">${I.play}</i><span><b>${esc(THEMEN.find(t => t[0] === z.thema && t[0])?.[1] || 'KI und Technik')} in ${Math.max(1, Math.ceil(s.dauer / 60))} Minuten</b><span>${s.teile.length} Beiträge zum Anhören</span></span></button>` : '')
      + (l.length ? `<div class="liste">${l.map((a, i) => meldung(a, !i)).join('')}</div>` : leer('Dazu gibt es aus den letzten 24 Stunden nichts. Wähle ein anderes Thema.'))
      + (v.length ? `<section><h2>Im Fernsehen</h2><div class="videos">${v.map(film).join('')}</div></section>` : '');
  },
  sport() {
    const l = auswahl(news().filter(a => a.r === 'Sport'), 40), v = videos().filter(v => v.sport && (!z.land || v.l === z.land));
    return laenderwahl() + (l.length ? `<div class="liste">${l.map((a, i) => meldung(a, !i)).join('')}</div>` : leer('Aus den letzten 24 Stunden liegt hier kein Sport vor.'))
      + (v.length ? `<section><h2>Sport im Fernsehen</h2><div class="videos">${v.map(film).join('')}</div></section>` : '');
  },
};
const kiMeldungen = () => news().filter(a => a.k?.length && !a.doppelt && (z.kiland ? a.l === z.kiland : a.l === 'china' || a.l === 'usa') && (!z.thema || a.k.includes(z.thema)));
function baueSendung() {
  if (z.b === 'ki') return Sendung.sendung(kiMeldungen(), videos().filter(v => v.k && (!z.thema || v.k.includes(z.thema))), z.kiland ? [z.kiland] : ['china', 'usa']);
  const l = z.land ? [z.land] : Object.keys(LAENDER);
  return Sendung.sendung(allgemein().filter(a => l.includes(a.l)), videos().filter(v => !z.land || v.l === z.land), l);
}
function zeichne() {
  document.querySelectorAll('#reiter button').forEach(b => b.dataset.b === z.b ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  document.body.classList.toggle('gesperrt', !!gesperrt);
  if (gesperrt) { $('#stand').textContent = 'Privat'; inhalt.innerHTML = `<form id="tuer"><h2>Diese App ist privat</h2><label for="pw">Passwort</label><input type="text" name="username" value="Nachrichten" autocomplete="username" hidden><input id="pw" type="password" autocomplete="current-password" required><p role="alert">${esc(gesperrt === 'falsch' ? 'Das Passwort stimmt nicht.' : '')}</p><button class="taste haupt">Öffnen</button></form>`; return; }
  if (!daten) { inhalt.innerHTML = ladefehler ? leer('Die Nachrichten konnten nicht geladen werden. Prüfe die Internetverbindung und tippe oben rechts auf „Neu laden“.') : ''; $('#stand').textContent = ladefehler ? 'Keine Verbindung' : 'Lädt …'; return; }
  const alt = Date.now() - daten.stand > 4 * 36e5;
  $('#stand').textContent = `Letzte 24 Stunden · aktualisiert ${vor(daten.stand)}${alt ? ' (älter als üblich)' : ''}`;
  inhalt.innerHTML = (ansicht[z.b] || ansicht.heute)();
  try { localStorage.setItem('nachrichten-ansicht', JSON.stringify(z)); } catch {}
}
async function lade() {
  if (!passwort) { gesperrt = 'offen'; zeichne(); return; }
  $('#neu').classList.add('dreht');
  let paket = null;
  try { const r = await fetch(DATEN, { cache: 'no-cache' }); if (!r.ok) throw 0; paket = await r.json(); ladefehler = false; } catch { ladefehler = true; }
  if (paket) try { daten = await Tresor.auf(paket, passwort); gesperrt = ''; try { localStorage.setItem('nachrichten-passwort', passwort); } catch {} }
    catch { passwort = ''; daten = null; gesperrt = 'falsch'; try { localStorage.removeItem('nachrichten-passwort'); } catch {} }
  $('#neu').classList.remove('dreht'); zeichne();
}

// ---------- Artikel lesen ----------
const lesen = $('#lesen');
function oeffne(a) {
  const u = webadresse(a.u), fremd = a.sp !== 'de';
  lesen.innerHTML = `<button class="zu" data-zu aria-label="Schließen">${I.zu}</button><span class="info">${esc(LNAMEN[a.l])} · ${esc(a.r)}</span><h2 id="lesenT">${esc(a.t)}</h2>${a.x ? `<p>${esc(a.x)}</p>` : ''}
    <span class="info">${esc(a.q)}${daten.hinweise?.[a.q] ? ' (' + esc(daten.hinweise[a.q]) + ')' : ''} · ${vor(a.z)}</span>
    ${a.auch?.length ? `<span class="info">Auch bei: ${a.auch.map(esc).join(', ')}</span>` : ''}
    ${a.ot ? `<details><summary>Automatisch ${herkunft(a) || 'übersetzt'}. Original anzeigen</summary><p lang="${esc(a.sp)}"><b>${esc(a.ot)}</b></p><p lang="${esc(a.sp)}">${esc(a.ox)}</p></details>` : ''}
    <div class="tasten">${u ? (fremd ? `<a class="taste haupt" target="_blank" rel="noopener" href="https://translate.google.com/translate?sl=auto&amp;tl=de&amp;u=${encodeURIComponent(u)}">Ganzen Artikel auf Deutsch lesen</a><a class="taste" target="_blank" rel="noopener" href="${esc(u)}">Original öffnen</a>` : `<a class="taste haupt" target="_blank" rel="noopener" href="${esc(u)}">Ganzen Artikel lesen</a>`) : ''}
    ${'speechSynthesis' in window ? `<button class="taste" id="vor">${I.ton}Vorlesen</button>` : ''}</div>`;
  lesen.showModal();
  $('#vor')?.addEventListener('click', () => spiele([{ land: a.l, artikel: a, d: 0 }]));
}

// ---------- Spieler: Videos und vorgelesene Meldungen nacheinander ----------
const spieler = $('#spieler');
let P = null; // laufende Wiedergabe
function stimme() { const v = speechSynthesis.getVoices().filter(v => /^de/i.test(v.lang)); return v.find(v => /siri|premium|enhanced|natural|google/i.test(v.name)) || v.find(v => /DE$/i.test(v.lang)) || v[0]; }
function stille() { if (P) { clearTimeout(P.frist); P.lauf++; } if ('speechSynthesis' in window) speechSynthesis.cancel(); }

function spiele(teile) {
  if (!teile.length) return;
  stille(); clearInterval(P?.takt);
  P = { teile, i: 0, an: true, lauf: 0, zeit: 0, grenze: teile.length > 1 ? Sendung.MAX : Infinity };
  spieler.innerHTML = `<div class="sk"><span id="spZeit"></span><button class="zu" data-zu aria-label="Schließen">${I.zu}</button></div>
    <div class="balken">${teile.length > 1 ? teile.map(t => `<i style="flex:${t.d}"></i>`).join('') : ''}</div>
    <div class="buehne" aria-live="polite"><video id="film" playsinline controls hidden></video><div id="karte"></div></div>
    <div class="st"><button id="spZ" aria-label="Zurück">${I.zurueck}</button><button id="spP" class="mitte" aria-label="Pause">${I.pause}</button><button id="spW" aria-label="Weiter">${I.weiter}</button></div>`;
  const film = $('#film');
  film.onended = () => springe(1);
  film.onerror = () => { if (film.getAttribute('src')) { $('#karte').insertAdjacentHTML('beforeend', '<p>Dieses Video lässt sich gerade nicht abspielen.</p>'); const l = P.lauf; if (P.teile.length > 1) P.frist = setTimeout(() => l === P.lauf && springe(1), 2500); } };
  film.onplay = () => zeigeAn(true); film.onpause = () => { if (!film.ended && P.teile[P.i]?.video) zeigeAn(false); };
  $('#spZ').onclick = () => springe(-1); $('#spW').onclick = () => springe(1); $('#spP').onclick = pause;
  if (!spieler.open) spieler.showModal();
  P.takt = setInterval(() => { // die 15 Minuten gelten auch, wenn die Stimme langsamer spricht
    if (!P.an) return; P.zeit += .5; uhrzeit(); if (P.zeit >= P.grenze) schliesse();
  }, 500);
  zeigeTeil(); $('#spP').focus();
}
function uhrzeit() { $('#spZeit').textContent = P.teile.length > 1 ? `Beitrag ${P.i + 1} von ${P.teile.length} · ${uhr(P.zeit)} von höchstens 15:00` : ''; }
function zeigeAn(an) { P.an = an; $('#spP').innerHTML = an ? I.pause : I.play; $('#spP').setAttribute('aria-label', an ? 'Pause' : 'Abspielen'); }
function zeigeTeil() {
  stille(); const t = P.teile[P.i], o = t.video || t.artikel, film = $('#film');
  spieler.querySelectorAll('.balken i').forEach((e, i) => e.classList.toggle('an', i <= P.i));
  $('#spZ').disabled = !P.i; $('#spW').disabled = P.teile.length < 2; uhrzeit();
  film.hidden = !t.video;
  $('#karte').innerHTML = (t.video ? '' : `<p class="ort">${esc(LNAMEN[t.land] || '')}</p>`) + `<h2>${esc(o.t)}</h2>${!t.video && o.x ? `<p>${esc(o.x)}</p>` : ''}<span class="info">${esc(t.video ? [LNAMEN[o.l], o.th, o.q].filter(Boolean).join(' · ') : o.q)}</span>`;
  $('.buehne').scrollTop = 0; zeigeAn(true);
  if (t.video) { film.src = webadresse(o.v); film.play().catch(e => { if (e.name === 'NotAllowedError') zeigeAn(false); }); }
  else { film.pause(); film.removeAttribute('src'); film.load(); lies(o); }
}
function lies(a) {
  const lauf = P.lauf, fertig = () => { if (P && lauf === P.lauf) { clearTimeout(P.frist); P.lauf++; P.teile.length > 1 ? P.frist = setTimeout(springe, 500, 1) : zeigeAn(false); } };
  const text = Sendung.sprechtext(a), lesezeit = text.length / 12 * 1000 + 3000;
  if (!('speechSynthesis' in window)) { P.frist = setTimeout(fertig, lesezeit); return; }
  const s = new SpeechSynthesisUtterance(text); s.lang = 'de-DE'; const v = stimme(); if (v) s.voice = v;
  s.onend = fertig; s.onerror = e => { if (!/interrupted|canceled/.test(e.error)) { clearTimeout(P.frist); if (lauf === P.lauf) P.frist = setTimeout(fertig, lesezeit); } };
  P.rede = s; // Verweis halten, sonst bleibt onend in manchen Browsern aus
  speechSynthesis.speak(s);
  P.frist = setTimeout(fertig, lesezeit * 1.8); // Notbremse, falls die Stimme hängt
}
function pause() {
  const t = P.teile[P.i], film = $('#film');
  if (t.video) { film.paused ? film.play().catch(() => {}) : film.pause(); return; }
  if (P.an) { stille(); zeigeAn(false); } else { zeigeAn(true); lies(t.artikel); } // liest die Meldung von vorn
}
function springe(n) { if (P.i + n >= P.teile.length) return schliesse(); P.i = Math.max(0, P.i + n); zeigeTeil(); }
function schliesse() { spieler.close(); }
spieler.addEventListener('close', () => { stille(); clearInterval(P?.takt); const f = $('#film'); if (f) { f.onerror = null; f.pause(); f.removeAttribute('src'); f.load(); } spieler.innerHTML = ''; });

// ---------- Bedienung ----------
document.addEventListener('submit', e => { e.preventDefault(); passwort = $('#pw').value; gesperrt = ''; zeichne(); lade(); });
document.addEventListener('click', e => {
  const k = e.target.closest('button'); if (e.target === lesen) lesen.close(); if (!k) return;
  const d = k.dataset;
  if ('zu' in d) k.closest('dialog').close();
  else if (d.b) { z.b = d.b; zeichne(); scrollTo(0, 0); }
  else if (d.feld) { z[d.feld] = d.wert; const x = k.parentElement.scrollLeft; zeichne(); const n = inhalt.querySelector(`[data-feld="${d.feld}"][data-wert="${CSS.escape(d.wert)}"]`); if (n) { n.parentElement.scrollLeft = x; n.focus({ preventScroll: true }); } }
  else if (d.a) { const a = daten.artikel.find(a => a.id === d.a); if (a) oeffne(a); }
  else if (d.v) { const v = daten.videos.find(v => v.id === d.v); if (v) spiele([{ land: v.l, video: v, d: v.d }]); }
  else if (k.id === 'sendung') spiele(baueSendung().teile);
  else if (k.id === 'neu') lade();
});
// Fernbedienung: mit den Pfeiltasten zum nächstliegenden Knopf
document.addEventListener('keydown', e => {
  const r = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], hier = document.activeElement;
  if (!r || e.altKey || e.ctrlKey || e.metaKey || hier?.tagName === 'VIDEO') return;
  const feld = document.querySelector('dialog[open]') || document, start = hier && hier !== document.body && hier !== inhalt;
  if (!start && matchMedia('(pointer:fine)').matches && r[1]) return; // normales Scrollen am Rechner
  const m = b => { const q = b.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, [x, y] = start ? m(hier) : [0, 0];
  let best, wert = Infinity;
  for (const b of feld.querySelectorAll('button:not(:disabled),a[href],summary')) {
    if (b === hier || !b.offsetParent && !b.closest('dialog,#reiter')) continue;
    const [bx, by] = m(b), vorn = (bx - x) * r[0] + (by - y) * r[1], quer = Math.abs((bx - x) * r[1]) + Math.abs((by - y) * r[0]);
    if (vorn > 4 && vorn + quer * 2.5 < wert) { best = b; wert = vorn + quer * 2.5; }
  }
  if (best) { e.preventDefault(); best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && passwort && !spieler.open && !lesen.open && (!daten || Date.now() - daten.stand > 36e5)) lade(); });
if ('speechSynthesis' in window) speechSynthesis.getVoices();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
zeichne(); lade();
