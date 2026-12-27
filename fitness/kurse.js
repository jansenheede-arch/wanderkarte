/* Flott: geführte Kurse mit Clips und die Brücke zu Apple Health. Nutzt die Helfer aus app.js. */
'use strict';
const clipHtml = id => {
  const c = clipName(id), echt = ECHT.has(c), ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches;
  return `<figure class="clip"><video src="clips/${c}.mp4" poster="clips/${c}.jpg" muted loop playsinline ${ruhig ? 'controls' : 'autoplay'} preload="metadata" aria-label="Video der Ausführung"></video><figcaption>${echt ? 'Video: Goulart, <a href="https://wger.de">wger.de</a>, CC BY-SA 4.0, gekürzt und zugeschnitten' : 'Vorgeführt von unserer computererzeugten Trainerin'}</figcaption></figure>`;
};
const bildchen = id => `<img class="bildchen" src="clips/${clipName(id)}.jpg" alt="" loading="lazy" width="72" height="72">`;
const kursMin = p => Math.max(1, Math.round(kursDauer(p) / 60));
const STUFE = ['Leicht', 'Mittel', 'Fordernd'];
let kursFilter = { art: '', min: 0, stufe: '' };
function kurseTeil() {
  const p = PROGRAMME.find(x => x.id === Z.kurs?.id);
  return `<section class="teil"><header><h2>Kurse mit Video</h2><button class="text" data-a="kurse" data-art="">Alle</button></header>${p ? `<button class="taste breit" style="margin-bottom:14px" data-a="kursWeiter">${esc(p.n)} fortsetzen</button>` : ''}
  <div class="kursarten">${Object.keys(KURSARTEN).map(a => `<button data-a="kurse" data-art="${esc(a)}"><img src="clips/${{ Yoga: 'krieger2', Pilates: 'hundred', 'Bauch, Beine, Po': 'sumo', Beckenboden: 'bb_sitz', Dehnen: 'ausfall_t', Tanz: 'steptouch' }[a]}.jpg" alt="" loading="lazy"><span>${a}</span></button>`).join('')}</div></section>`;
}
function kurseBlatt() {
  const { art, min, stufe } = kursFilter, l = PROGRAMME.filter(p => (!art || (art === '★' ? Z.kursFav.includes(p.id) : p.art === art)) && (!min || (min === 99 ? kursMin(p) > 10 : kursMin(p) <= min)) && (stufe === '' || p.stufe === +stufe));
  const knopf = (k, v, t) => `<button data-a="kursFilter" data-k="${k}" data-v="${esc(v)}" aria-pressed="${String(kursFilter[k]) === String(v)}">${t}</button>`;
  blatt('Kurse', `<div class="reiter">${[['', 'Alle'], ['★', 'Favoriten'], ...Object.keys(KURSARTEN).map(a => [a, a])].map(([v, t]) => knopf('art', v, t)).join('')}</div>
  ${KURSARTEN[art] ? `<p class="${/Po$|Becken/.test(art) ? 'hinweis' : 'leise'}" style="margin-top:12px">${KURSARTEN[art]}</p>` : ''}
  <div class="chips filter">${knopf('min', 0, 'Jede Länge')}${knopf('min', 5, 'Bis 5 Min.')}${knopf('min', 10, 'Bis 10 Min.')}${knopf('min', 99, 'Über 10 Min.')}</div><div class="chips filter">${knopf('stufe', '', 'Jede Stufe')}${STUFE.map((s, i) => knopf('stufe', i, s)).join('')}</div>
  ${l.length ? `<ul class="liste" style="margin-top:12px">${l.map(p => `<li><button class="zeile" data-a="kurs" data-id="${p.id}">${bildchen(p.p[Math.min(3, p.p.length - 1)][0])}<span style="flex:1"><b>${p.n}</b><small>${p.art}, ${kursMin(p)} Min., ${STUFE[p.stufe].toLowerCase()}<br>${p.k}</small></span>${ic(I.rechts)}</button></li>`).join('')}</ul>` : `<p class="leise" style="margin-top:16px">${art === '★' ? 'Öffne einen Kurs und tippe auf „Zu Favoriten“.' : 'Dazu gibt es keinen Kurs. Wähle eine andere Länge oder Stufe.'}</p>`}`, { voll: true });
}
function kursBlatt(p) {
  const akt = AKTIVITAETEN.find(a => a.id === p.t), einzeln = [...new Set(p.p.map(x => x[0]))].map(bewegung);
  blatt(p.n, `<p class="leise">${p.art}, ${kursMin(p)} Minuten, ${STUFE[p.stufe].toLowerCase()}, etwa ${nf(sportKcal(akt, p.stufe, kursMin(p), gewichtAm(heute())))} kcal</p><p style="margin-top:8px">${p.k}.</p>
  ${/Po$|Becken/.test(p.art) ? `<p class="hinweis">${KURSARTEN[p.art]}</p>` : ''}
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
  <div class="innen kurs"><div class="${x.seite === 'links' ? 'spiegel' : ''}">${clipHtml(b.id)}</div><div><div class="kurskopf"><div><h1>${b.n}</h1><p class="leise">${x.seite ? (x.seite === 'rechts' ? 'Erste Seite' : 'Andere Seite') : b.ziel}</p></div><p class="kurszeit" id="kursZeit" role="timer"></p></div>
  <div class="reihe" style="margin-top:14px;flex-wrap:nowrap"><button class="taste hell" data-a="kursVor" data-n="-1">Zurück</button><button class="taste" data-a="kursPause">${Z.kurs.ab ? 'Pause' : 'Weiter'}</button><button class="taste hell" data-a="kursVor" data-n="1">Nächste</button></div>
  <p style="margin-top:16px">${b.tipp}</p>
  <p class="leise" style="margin-top:18px">${n ? `Danach: ${bewegung(n.id).n}${n.seite === 'links' ? ', andere Seite' : ''}` : 'Das ist die letzte Übung.'}</p></div></div>`;
}
function kursTicken() {
  const K = Z.kurs; if (!K || tab !== 'kurs') return; const l = ablauf(PROGRAMME.find(x => x.id === K.id)), t = kursZeit(), i = kursStelle(l, t), x = l[i];
  if (t >= l.at(-1).bis) { if (K.ab) { K.v = l.at(-1).bis; K.ab = null; sichern(); kursFertig(); } return; }
  if (i !== kursI && !dlg.open) { if (!Klang.laeuft() && K.ab) Klang.gong(); zeichnen(); return; }
  const z = $('#kursZeit'); if (!z) return; const vor = t < x.start; z.textContent = vor ? Math.ceil(x.start - t) : mmss(Math.ceil(x.bis - t)); z.classList.toggle('bereit', vor); z.title = vor ? 'Haltung einnehmen' : '';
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
  bewInfo: b => { const x = bewegung(b.dataset.id), p = PROGRAMME.find(p => p.id === b.dataset.kurs); blatt(x.n, `${clipHtml(x.id)}<p class="leise" style="margin-top:12px">${x.ziel}</p><p style="margin-top:8px">${x.tipp}</p>`, { zurueck: () => kursBlatt(p) }); },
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
