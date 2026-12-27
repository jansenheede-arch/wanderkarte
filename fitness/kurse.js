/* Flott: geführte Kurse mit Clips und die Brücke zu Apple Health. Nutzt die Helfer aus app.js. */
'use strict';
const RUHIG = matchMedia('(prefers-reduced-motion:reduce)');
const videoHtml = c => `<video src="clips/${c}.mp4" poster="clips/${c}.jpg" muted loop playsinline ${RUHIG.matches ? 'controls' : 'autoplay'} preload="metadata" aria-label="Video der Ausführung"></video>`;
/* Echte Videos bleiben Videos. Alles andere zeigt die Trainerin in 3D, zum Drehen und Heranholen; ohne WebGL läuft der fertige Clip. */
const clipHtml = (id, spiegel) => {
  const c = clipName(id); if (ECHT.has(c)) return `<figure class="clip">${videoHtml(c)}<figcaption>Video: Goulart, <a href="https://wger.de">wger.de</a>, CC BY-SA 4.0, gekürzt und zugeschnitten</figcaption></figure>`;
  if (Dreh.ohne) return `<figure class="clip">${videoHtml(c)}<figcaption>Vorgeführt von unseren computererzeugten Trainerinnen</figcaption></figure>`;
  const k = (n, t, d, an) => `<button type="button" data-a="dreh" data-n="${n}" aria-label="${t}"${an == null ? '' : ` aria-pressed="${an}"`}>${d}</button>`;
  return `<figure class="clip dreh" data-clip="${c}" ${spiegel ? 'data-spiegel="1"' : ''}><div class="flaeche"><img src="clips/${c}.jpg" alt=""><span class="laedt">3D-Ansicht lädt</span>
  <div class="drehrechts">${k('nah', 'Näher heran', ic(I.plus))}${k('weit', 'Weiter weg', ic(I.minus))}${k('gross', 'Große Ansicht', ic('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'), false)}</div></div>
  <div class="drehleiste">${[['vorn', 'Vorne'], ['seite', 'Seite'], ['hinten', 'Hinten'], ['oben', 'Oben']].map(([n, t]) => k(n, 'Ansicht ' + t.toLowerCase(), t)).join('')}${k('langsam', 'Zeitlupe', 'Zeitlupe', Dreh.langsam)}${k('halt', 'Bewegung anhalten', 'Anhalten', Dreh.halt)}${k('paar', 'Beide Trainerinnen zeigen', 'Zu zweit', !Z.allein)}${k('schweiss', 'Schweiß zeigen', 'Schweiß', !Z.ohneSchweiss)}</div>
  <figcaption>Unsere zwei computererzeugten Trainerinnen zeigen dir gleichzeitig beide Seiten. Mit einem Finger rundherum drehen, mit zwei Fingern zoomen, doppelt tippen für eine Körperstelle.</figcaption></figure>`;
};
const Dreh = { b: null, ohne: false, langsam: false, halt: RUHIG.matches, seit: 0, pause: 0,
  /* So lange trainiert sie schon mit: laufender Kurs, laufendes Training oder die Zeit seit dem Öffnen */
  minuten() { if (tab === 'kurs' && Z.kurs && !dlg.open) return kursZeit() / 60; if (Z.laufend) return (Date.now() - Z.laufend.start) / 6e4; return (Date.now() - Dreh.seit) / 6e4; },
  async zeige(f) {
    const el = f.querySelector('.flaeche');
    try {
      const m = await (Dreh.modul ||= import('./trainerin.js')); if (!m.kann()) throw Error('kein WebGL'); if (!Dreh.seit) Dreh.seit = Date.now();
      const b = Dreh.b = await m.trainerin(el, f.dataset.clip, { spiegel: !!f.dataset.spiegel }); b.minuten = Dreh.minuten; if (b.paar === !!Z.allein) b.zuZweit(!Z.allein); b.schweiss = !Z.ohneSchweiss; b.c.setAttribute('aria-label', 'Trainerinnen in 3D. Pfeiltasten drehen, Plus und Minus zoomen.'); b.verloren = () => { Dreh.ohne = true; Dreh.ersatz(document.querySelectorAll('.dreh')); }; Dreh.stand(); f.classList.add('da');
    } catch (e) { console.warn('3D-Ansicht:', e); if (!/ 404| 5\d\d|Failed|fetch|Load/i.test(e.message)) Dreh.ohne = true; Dreh.ersatz([f]); }
  },
  ersatz(l) { l.forEach(f => { f.classList.remove('dreh', 'gross'); f.innerHTML = videoHtml(f.dataset.clip) + '<figcaption>Vorgeführt von unseren computererzeugten Trainerinnen</figcaption>'; }); },
  stand() { const b = Dreh.b; if (!b) return; b.tempo = Dreh.langsam ? .4 : 1; b.laeuft = !Dreh.halt && !(tab === 'kurs' && Z.kurs && !Z.kurs.ab && !dlg.open); b.weiter(); }
};
new MutationObserver(() => { const l = document.querySelectorAll('.dreh:not([data-an])'); if (l.length) { l.forEach(f => f.dataset.an = 1); Dreh.zeige(l[l.length - 1]); } else if (Dreh.b && !Dreh.b.c.isConnected && tab === 'kurs' && !dlg.open) { const f = document.querySelector('.dreh'); if (f) Dreh.zeige(f); } }).observe(document.documentElement, { childList: true, subtree: true });
const bildchen = id => `<img class="bildchen" src="clips/${clipName(id)}.jpg" alt="" loading="lazy" width="72" height="72">`;
const kursMin = p => Math.max(1, Math.round(kursDauer(p) / 60));
const STUFE = ['Leicht', 'Mittel', 'Fordernd'];
const KEGEL = `<details class="mehr"><summary>Welche Muskeln und was es bringt</summary>
  <p>Der Beckenboden liegt wie eine Hängematte unten im Becken. Trainiert werden vor allem drei Muskeln:</p><ul class="punkte"><li><b>Musculus pubococcygeus:</b> trägt Blase und Darm und hilft beim Schließen.</li><li><b>Musculus ischiocavernosus:</b> unterstützt die Festigkeit der Erektion.</li><li><b>Musculus bulbospongiosus:</b> umschließt die Peniswurzel, hilft bei Erektion und Samenerguss und beim vollständigen Entleeren der Harnröhre.</li></ul>
  <p style="margin-top:12px">Regelmäßiges Training kann bei Erektionsproblemen, vorzeitigem Samenerguss, Nachtröpfeln und Harnverlust helfen, etwa nach einer Prostata-Operation. Eine Garantie gibt es nicht.</p>
  <h3>So findest du den Muskel</h3><p>Stell dir vor, du hältst Wind zurück und ziehst den Penis leicht nach innen. Du spürst eine Bewegung nach innen oben, die Hoden heben sich etwas. Bauch, Gesäß und Oberschenkel bleiben locker.</p>
  <h3>Aufbau</h3><ul class="punkte"><li><b>Woche 1 bis 2:</b> Kegel 1, täglich.</li><li><b>Woche 3 bis 6:</b> Kegel 2, drei- bis viermal in der Woche.</li><li><b>Ab Woche 7:</b> Kegel 3, dreimal in der Woche. Die kurze Einheit passt immer dazwischen.</li></ul><p style="margin-top:12px">Erste Fortschritte zeigen sich oft nach sechs bis zwölf Wochen.</p>
  <h3>Was zusätzlich hilft</h3><p>Ausdauer wie zügiges Gehen, Radfahren mit gutem Sattel oder Schwimmen, Kniebeugen und Beckenheben, ein gesundes Gewicht, genug Schlaf und Rauchstopp.</p>
  <p class="hinweis"><b>Wichtig:</b> Halten Erektionsprobleme länger als drei Monate an, lass sie ärztlich abklären. Sie können ein frühes Zeichen für Herz- und Gefäßkrankheiten oder Diabetes sein. Wird es durch das Training schlechter oder schmerzhaft, ist der Beckenboden vielleicht zu angespannt. Dann aufhören und nachfragen.</p></details>`;
let kursFilter = { art: '', min: 0, stufe: '' };
function kurseTeil() {
  const p = PROGRAMME.find(x => x.id === Z.kurs?.id);
  return `<section class="teil"><header><h2>Kurse mit Video</h2><button class="text" data-a="kurse" data-art="">Alle</button></header>${p ? `<button class="taste breit" style="margin-bottom:14px" data-a="kursWeiter">${esc(p.n)} fortsetzen</button>` : ''}
  <div class="kursarten">${Object.keys(KURSARTEN).map(a => `<button data-a="kurse" data-art="${esc(a)}"><img src="clips/${{ Yoga: 'krieger2', Pilates: 'hundred', 'Bauch, Beine, Po': 'sumo', 'Kegelübungen': 'bb_sitz', Dehnen: 'spagat', Tanz: 'steptouch' }[a]}.jpg" alt="" loading="lazy"><span>${a}</span></button>`).join('')}</div></section>`;
}
function kurseBlatt() {
  const { art, min, stufe } = kursFilter, l = PROGRAMME.filter(p => (!art || (art === '★' ? Z.kursFav.includes(p.id) : p.art === art)) && (!min || (min === 99 ? kursMin(p) > 10 : kursMin(p) <= min)) && (stufe === '' || p.stufe === +stufe));
  const knopf = (k, v, t) => `<button data-a="kursFilter" data-k="${k}" data-v="${esc(v)}" aria-pressed="${String(kursFilter[k]) === String(v)}">${t}</button>`;
  blatt('Kurse', `<div class="reiter">${[['', 'Alle'], ['★', 'Favoriten'], ...Object.keys(KURSARTEN).map(a => [a, a])].map(([v, t]) => knopf('art', v, t)).join('')}</div>
  ${KURSARTEN[art] ? `<p class="${/Po$|Kegel/.test(art) ? 'hinweis' : 'leise'}" style="margin-top:12px">${KURSARTEN[art]}</p>` : ''}
  ${/Kegel/.test(art) ? KEGEL : ''}
  <div class="chips filter">${knopf('min', 0, 'Jede Länge')}${knopf('min', 5, 'Bis 5 Min.')}${knopf('min', 10, 'Bis 10 Min.')}${knopf('min', 99, 'Über 10 Min.')}</div><div class="chips filter">${knopf('stufe', '', 'Jede Stufe')}${STUFE.map((s, i) => knopf('stufe', i, s)).join('')}</div>
  ${l.length ? `<ul class="liste" style="margin-top:12px">${l.map(p => `<li><button class="zeile" data-a="kurs" data-id="${p.id}">${bildchen(p.p[Math.min(3, p.p.length - 1)][0])}<span style="flex:1"><b>${p.n}</b><small>${p.art}, ${kursMin(p)} Min., ${STUFE[p.stufe].toLowerCase()}<br>${p.k}</small></span>${ic(I.rechts)}</button></li>`).join('')}</ul>` : `<p class="leise" style="margin-top:16px">${art === '★' ? 'Öffne einen Kurs und tippe auf „Zu Favoriten“.' : 'Dazu gibt es keinen Kurs. Wähle eine andere Länge oder Stufe.'}</p>`}`, { voll: true });
}
function kursBlatt(p) {
  const akt = AKTIVITAETEN.find(a => a.id === p.t), einzeln = [...new Set(p.p.map(x => x[0]))].map(bewegung);
  blatt(p.n, `<p class="leise">${p.art}, ${kursMin(p)} Minuten, ${STUFE[p.stufe].toLowerCase()}, etwa ${nf(sportKcal(akt, p.stufe, kursMin(p), gewichtAm(heute())))} kcal</p><p style="margin-top:8px">${p.k}.</p>
  ${/Po$|Kegel/.test(p.art) ? `<p class="hinweis">${KURSARTEN[p.art]}</p>` : ''}
  ${/Kegel/.test(p.art) ? KEGEL : ''}
  <button class="taste breit" style="margin-top:16px" data-a="kursStart" data-id="${p.id}">Kurs starten</button>
  ${p.art === 'Tanz' ? `<label class="schalter"><input type="checkbox" id="rhythmus" ${Z.ohneRhythmus ? '' : 'checked'}><span>Einfachen Rhythmus dazu abspielen</span></label>` : ''}
  <button class="text" data-a="kursFav" data-id="${p.id}">${Z.kursFav.includes(p.id) ? 'Aus Favoriten entfernen' : 'Zu Favoriten'}</button>
  <h3 style="margin-top:18px">Übungen</h3><ul class="liste">${einzeln.map(b => `<li><button class="zeile" data-a="bewInfo" data-id="${b.id}" data-kurs="${p.id}">${bildchen(b.id)}<span style="flex:1">${b.n}<small>${b.ziel}</small></span>${ic(I.rechts)}</button></li>`).join('')}</ul>`, { voll: true, zurueck: kurseBlatt });
}
/* Player. Z.kurs = { id, ab: Startzeit oder null bei Pause, v: Sekunden bei Pause } */
const kursZeit = () => { const K = Z.kurs; return K.ab ? (Date.now() - K.ab) / 1000 : K.v; };
const kursStelle = (l, t) => { const i = l.findIndex(x => t < x.bis); return i < 0 ? l.length - 1 : i; };
let kursI = -1;
function kursTon() {
  const p = PROGRAMME.find(x => x.id === Z.kurs.id), l = ablauf(p), t = kursZeit(), marken = l.flatMap(x => [...(p.art === 'Tanz' ? [] : [[x.start, 'vor']]), [x.bis, 'gong']]).filter(m => m[0] >= t).map(([s, a]) => [s - t, a]);
  Klang.start({ dauer: l.at(-1).bis - t + 3, marken, bpm: p.art === 'Tanz' && !Z.ohneRhythmus ? [116, 126, 134][p.stufe] : 0, takte: [[0, l.at(-1).bis - t]], titel: p.n, weiter: () => kursSprung(1) });
}
function seiteKurs() {
  const p = PROGRAMME.find(x => x.id === Z.kurs.id), l = ablauf(p); kursI = kursStelle(l, kursZeit()); const x = l[kursI], b = bewegung(x.id), n = l[kursI + 1];
  return `<section class="bahnfeld"><div class="innen"><div class="datum"><button data-a="kursZu" aria-label="Kurs anhalten und zurück">${ic(I.links)}</button><span class="tag">${esc(p.n)}</span><button data-a="kursEnde" style="padding-inline:8px;font-weight:600">Beenden</button></div>
  <div class="schritte kursleiste" aria-label="Übung ${kursI + 1} von ${l.length}">${l.map((_, i) => `<i class="${i < kursI ? 'an' : ''}">${i === kursI ? '<b id="kursBalken"></b>' : ''}</i>`).join('')}</div></div></section>
  <div class="innen kurs"><div class="${x.seite === 'links' ? 'spiegel' : ''}">${clipHtml(b.id, x.seite === 'links')}</div><div><div class="kurskopf"><div><h1>${b.n}</h1><p class="leise">${x.seite ? (x.seite === 'rechts' ? 'Erste Seite' : 'Andere Seite') : b.ziel}</p></div><p class="kurszeit" id="kursZeit" role="timer"></p></div>
  <div class="reihe" style="margin-top:14px;flex-wrap:nowrap"><button class="taste hell" data-a="kursVor" data-n="-1">Zurück</button><button class="taste" data-a="kursPause">${Z.kurs.ab ? 'Pause' : 'Weiter'}</button><button class="taste hell" data-a="kursVor" data-n="1">Nächste</button></div>
  ${TAKT[b.id] ? '<p class="takt" id="takt" aria-live="off"></p>' : ''}<p style="margin-top:16px">${b.tipp}</p><details class="mehr"><summary>Ganze Anleitung</summary>${anleitungHtml(b.id)}</details>
  <p class="leise" style="margin-top:18px">${n ? `Danach: ${bewegung(n.id).n}${n.seite === 'links' ? ', andere Seite' : ''}` : 'Das ist die letzte Übung.'}</p></div></div>`;
}
function kursTicken() {
  const K = Z.kurs; if (!K || tab !== 'kurs') return; const l = ablauf(PROGRAMME.find(x => x.id === K.id)), t = kursZeit(), i = kursStelle(l, t), x = l[i];
  if (t >= l.at(-1).bis) { if (K.ab) { K.v = l.at(-1).bis; K.ab = null; sichern(); kursFertig(); } return; }
  if (i !== kursI && !dlg.open) { if (!Klang.laeuft() && K.ab) Klang.gong(); zeichnen(); return; }
  const z = $('#kursZeit'); if (!z) return; const vor = t < x.start; if (vor && Dreh.b && K.ab && x.start - t > 4) Dreh.b.wischen(); z.textContent = vor ? Math.ceil(x.start - t) : mmss(Math.ceil(x.bis - t)); z.classList.toggle('bereit', vor); z.title = vor ? 'Haltung einnehmen' : '';
  const T = TAKT[x.id], k = $('#takt'); if (k) { const s = Math.max(0, t - x.start) % (T[0] + T[1]), an = !vor && s < T[0]; k.textContent = vor ? 'Gleich geht es los' : an ? `Anspannen ${Math.ceil(T[0] - s)}` : `Loslassen ${Math.ceil(T[0] + T[1] - s)}`; k.classList.toggle('an', an); }
  $('#kursBalken').style.width = Math.max(0, (t - x.ab) / (x.bis - x.ab) * 100) + '%';
}
function kursSprung(n) { const l = ablauf(PROGRAMME.find(x => x.id === Z.kurs.id)), i = kursStelle(l, kursZeit()) + n; if (i >= l.length) return kursFertig(); const t = l[Math.max(0, i)].ab; if (Z.kurs.ab) Z.kurs.ab = Date.now() - t * 1000; else Z.kurs.v = t; if (Z.kurs.ab) kursTon(); fertig(); }
function kursHalt() { const K = Z.kurs; if (K?.ab) { K.v = kursZeit(); K.ab = null; } if (!Z.laufend?.pause) Klang.stopp(); }
function kursFertig() {
  kursHalt(); const p = PROGRAMME.find(x => x.id === Z.kurs.id), min = Math.min(kursMin(p), Math.round(Z.kurs.v / 60)); sperre?.release(); sichern();
  if (min < 1) { Z.kurs = null; tab = 'training'; fertig(); return toast('Kurs beendet'); }
  blatt('Kurs beenden', `<form data-f="kurs"><p>${esc(p.n)}: ${min} ${min === 1 ? 'Minute' : 'Minuten'}</p>${gruppe('Wie anstrengend war es?', wahl('stufe', [[0, 'Locker'], [1, 'Mittel'], [2, 'Hart']], p.stufe, true))}<div class="reihe knopfende"><button class="taste">Speichern</button><button type="button" class="taste hell" data-a="kursWeg">Nicht speichern</button></div></form>`);
}

/* ---------- Apple Health über Kurzbefehle ---------- */
const istIphone = /iPhone|iPod/.test(navigator.userAgent);
const HEALTH = { gewicht: ['Flott Gewicht', 'Gewicht', 'kg'], energie: ['Flott Energie', 'Nahrungsenergie', 'kcal'], wasser: ['Flott Wasser', 'Wasser', 'ml'], sport: ['Flott Sport', 'Aktive Energie', 'kcal'] };
function healthOffen() {
  const h = heute(), g = Z.health.gesendet[h] || {}, t = lese(h), r = [];
  if (Z.gewicht[h] && Z.gewicht[h] !== g.gewicht) r.push(['gewicht', Z.gewicht[h], Z.gewicht[h]]);
  for (const [k, v] of [['energie', Math.round(summe(t.e).k)], ['wasser', t.w], ['sport', sportAm(h)]]) if (v - (g[k] || 0) > 0) r.push([k, v - (g[k] || 0), v]);
  return r;
}
function healthBlatt() {
  const w = Z.health.wartet, offen = healthOffen(), nr = t => `<li>${t}</li>`;
  blatt('Apple Health', `${istIphone ? '' : '<p class="hinweis">Das funktioniert nur auf dem iPhone. Öffne Flott dort.</p>'}<p>Apple lässt Web-Apps nicht direkt an Health. Der Weg führt deshalb über die App „Kurzbefehle“, die auf dem iPhone schon installiert ist. Du richtest sie einmal ein, danach genügt ein Tippen.</p>
  ${w ? `<div class="hinweis"><b>Ist ${HEALTH[w.k][1]} (${nf(w.n, 1)} ${HEALTH[w.k][2]}) in Health angekommen?</b><div class="reihe" style="margin-top:10px"><button class="taste" data-a="healthJa">Ja</button><button class="taste hell" data-a="healthNein">Nein</button></div></div>` : ''}
  <h3 style="margin-top:22px">Heute an Health senden</h3>${offen.length ? `<ul class="liste">${offen.map(([k, n]) => `<li><button class="zeile" data-a="healthSenden" data-k="${k}"><span>${HEALTH[k][1]}<small>Kurzbefehl „${HEALTH[k][0]}“</small></span><span class="wert">${nf(n, 1)} ${HEALTH[k][2]}</span>${ic(I.rechts)}</button></li>`).join('')}</ul><p class="leise klein">Gesendet wird nur, was seit dem letzten Mal dazugekommen ist. So zählt nichts doppelt.</p>` : '<p class="leise">Für heute gibt es nichts Neues zu senden.</p>'}
  <h3 style="margin-top:22px">Schritte und Gewicht aus Health holen</h3><button class="taste breit" style="margin-top:8px" data-a="healthHolen">Kurzbefehl „Flott Holen“ starten</button>
  <form data-f="health"><label class="feld"><span>Danach hier einfügen</span><input name="t" id="healthText" autocomplete="off" placeholder="schritte: 8000 gewicht: 80,5"></label><div class="reihe" style="margin-top:10px"><button type="button" class="taste hell" data-a="healthEinfuegen">Einfügen</button><button class="taste">Übernehmen</button></div></form>
  <details style="margin-top:18px"><summary>Einmalig einrichten: senden</summary><ol class="schrittliste">${nr('Öffne „Kurzbefehle“ und tippe oben rechts auf das Plus.')}${nr('Suche nach „Health“ und wähle die Aktion, die einen Messwert protokolliert (englisch: Log Health Sample).')}${nr('Wähle als Art „Gewicht“ und als Einheit kg. Tippe auf das Wertfeld und wähle „Kurzbefehleingabe“.')}${nr('Nenne den Kurzbefehl genau „Flott Gewicht“.')}${nr('Lege ebenso an, was du brauchst: „Flott Energie“ (Nahrungsenergie, kcal), „Flott Wasser“ (Wasser, ml) und „Flott Sport“ (Aktive Energie, kcal).')}</ol></details>
  <details><summary>Einmalig einrichten: holen</summary><ol class="schrittliste">${nr('Neuer Kurzbefehl mit dem Namen „Flott Holen“.')}${nr('Aktion zum Suchen von Health-Messwerten: Art „Schritte“, Startdatum ist heute. Danach die Aktion „Statistik berechnen“ mit „Summe“.')}${nr('Noch einmal Health-Messwerte suchen: Art „Gewicht“, neueste zuerst, höchstens 1.')}${nr('Aktion „Text“ mit dem Inhalt „schritte: [Summe] gewicht: [Gewicht]“. Setze für die Klammern die Ergebnisse ein.')}${nr('Zum Schluss „In Zwischenablage kopieren“.')}</ol></details>
  <p class="leise klein" style="margin-top:12px">Trägst du mit einer Apple Watch auf, sende „Aktive Energie“ besser nicht, sonst zählt Health den Sport doppelt. Flott überträgt nichts über das Internet, die Werte gehen direkt an die Kurzbefehle auf deinem iPhone.</p>`, { voll: true });
}
const kurzbefehl = (name, text) => { location.href = `shortcuts://run-shortcut?name=${encodeURIComponent(name)}${text == null ? '' : `&input=text&text=${encodeURIComponent(text)}`}`; };
/* Liest „schritte: 8.123 gewicht: 80,4 kg“ in deutscher und englischer Schreibweise */
function healthLesen(t) {
  const z = n => { const m = String(t).match(new RegExp(n + '\\D{0,12}?(\\d[\\d.,\\u2019\' ]*)', 'i')); return m ? m[1].trim().replace(/[.,]$/, '') : ''; };
  const s = z('schritte|steps'.replace(/^/, '(?:') + ')'), g = z('(?:gewicht|weight)'), schritte = parseInt(s.replace(/[.,]\d{1,2}$/, '').replace(/\D/g, ''), 10), gewicht = parseFloat(g.replace(',', '.'));
  return { schritte: schritte >= 0 && schritte < 150000 ? schritte : null, gewicht: gewicht >= 30 && gewicht <= 350 ? Math.round(gewicht * 10) / 10 : null };
}

const KURS_A = {
  kurse: b => { kursFilter = { art: b.dataset.art, min: 0, stufe: '' }; kurseBlatt(); }, kursFilter: b => { const k = b.dataset.k; kursFilter[k] = k === 'min' ? +b.dataset.v : b.dataset.v; kurseBlatt(); },
  kurs: b => kursBlatt(PROGRAMME.find(p => p.id === b.dataset.id)),
  kursFav: b => { const id = b.dataset.id, da = Z.kursFav.includes(id); Z.kursFav = da ? Z.kursFav.filter(x => x !== id) : [...Z.kursFav, id]; b.textContent = da ? 'Zu Favoriten' : 'Aus Favoriten entfernen'; sichern(); },
  dreh: b => { const n = b.dataset.n, f = b.closest('.dreh'), d = Dreh.b, um = v => b.setAttribute('aria-pressed', v); if (n === 'gross') { const g = f.classList.toggle('gross'); um(g); return; } if (!d) return;
    if (n === 'nah') d.zoom(.78); else if (n === 'weit') d.zoom(1.28); else if (n === 'langsam') { um(Dreh.langsam = !Dreh.langsam); Dreh.stand(); } else if (n === 'paar') { Z.allein = !Z.allein; d.zuZweit(!Z.allein); um(!Z.allein); sichern(); } else if (n === 'schweiss') { Z.ohneSchweiss = !Z.ohneSchweiss; d.schweiss = !Z.ohneSchweiss; um(d.schweiss); sichern(); } else if (n === 'halt') { um(Dreh.halt = !Dreh.halt); Dreh.stand(); } else d.ansicht(n); },
  bewInfo: b => { const x = bewegung(b.dataset.id), p = PROGRAMME.find(p => p.id === b.dataset.kurs); blatt(x.n, `${clipHtml(x.id)}<p class="leise" style="margin-top:12px">${x.ziel}</p>${anleitungHtml(x.id, x.tipp)}`, { zurueck: () => kursBlatt(p) }); },
  kursStart: b => { const r = $('#rhythmus'); if (r) Z.ohneRhythmus = !r.checked; Z.kurs = { id: b.dataset.id, ab: Date.now(), v: 0 }; tab = 'kurs'; dlg.close(); kursTon(); fertig(); scrollTo(0, 0); wach(); },
  kursWeiter: () => { tab = 'kurs'; if (!Z.kurs.ab) Z.kurs.ab = Date.now() - Z.kurs.v * 1000; kursTon(); fertig(); scrollTo(0, 0); wach(); },
  kursPause: () => { if (Z.kurs.ab) { kursHalt(); fertig(); } else KURS_A.kursWeiter(); }, kursVor: b => kursSprung(+b.dataset.n),
  kursZu: () => { kursHalt(); sperre?.release(); tab = 'training'; fertig(); }, kursEnde: () => kursFertig(), kursWeg: () => { Z.kurs = null; tab = 'training'; dlg.close(); fertig(); },
  health: healthBlatt, healthHolen: () => kurzbefehl('Flott Holen'),
  healthSenden: b => { const [k, n, v] = healthOffen().find(x => x[0] === b.dataset.k); Z.health.wartet = { k, n, v, d: heute() }; sichern(); healthBlatt(); kurzbefehl(HEALTH[k][0], String(n).replace('.', ',')); },
  healthJa: () => { const w = Z.health.wartet; (Z.health.gesendet[w.d] ||= {})[w.k] = w.v; for (const d of Object.keys(Z.health.gesendet)) if (d < plusTage(heute(), -7)) delete Z.health.gesendet[d]; Z.health.wartet = null; sichern(); healthBlatt(); },
  healthNein: () => { Z.health.wartet = null; sichern(); healthBlatt(); toast('Prüfe, ob der Kurzbefehl genau so heißt wie hier angegeben.'); },
  healthEinfuegen: async () => { try { $('#healthText').value = await navigator.clipboard.readText(); } catch { toast('Tippe lange in das Feld und wähle „Einfügen“.'); } }
};
const KURS_F = {
  kurs: f => { const p = PROGRAMME.find(x => x.id === Z.kurs.id), min = Math.max(1, Math.min(kursMin(p), Math.round(Z.kurs.v / 60))), st = +daten(f).stufe, a = { id: uid(), t: p.t, n: `${p.art}: ${p.n}`, min, stufe: st, k: sportKcal(AKTIVITAETEN.find(x => x.id === p.t), st, min, gewichtAm(heute())) }; TAG(heute()).a.push(a); Z.kurs = null; tab = 'training'; dlg.close(); fertig(); scrollTo(0, 0); toast(`${p.n} gespeichert: ${nf(a.k)} kcal`); },
  health: f => { const w = healthLesen(daten(f).t); if (w.schritte == null && w.gewicht == null) return toast('Darin stehen keine Schritte und kein Gewicht.'); const h = heute(); if (w.schritte != null) TAG(h).s = w.schritte; if (w.gewicht != null) { Z.gewicht[h] = w.gewicht; (Z.health.gesendet[h] ||= {}).gewicht = w.gewicht; } dlg.close(); fertig(); toast([w.schritte != null && nf(w.schritte) + ' Schritte', w.gewicht != null && nf(w.gewicht, 1) + ' kg'].filter(Boolean).join(' und ') + ' übernommen'); }
};
