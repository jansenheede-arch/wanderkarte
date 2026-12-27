/* Flott-Coach: lernt aus den gespeicherten Trainings und berechnet das nächste. Läuft nur auf dem Gerät.
   Je Übung schätzt ein Kalman-Filter die aktuelle Kraft (geschätztes Maximum für eine Wiederholung) und das persönliche
   Fortschrittstempo. Verlauf: [{ d: 'JJJJ-MM-TT', s: [[kg, wdh, reserve|null]], modus, form }], älteste zuerst. */
const tageZw = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const e1 = (last, wdh) => last * (1 + Math.min(wdh, 30) / 30); // Epley; wdh einschließlich Reserve
const HALB = m => m.replace(/\d$/, '');
const GRUPPEN = ['Brust', 'Rücken', 'Schultern', 'Arme', 'Beine', 'Gesäß', 'Waden', 'Bauch'];
const gruppeVon = m => /Bizeps|Trizeps/.test(m) ? 'Arme' : /Schulter/.test(m) ? 'Schultern' : /Rücken/.test(m) ? 'Rücken' : /^Beine/.test(m) ? 'Beine' : GRUPPEN.find(g => m.startsWith(g)) || 'Bauch';

/* Pause in Sekunden: große Übungen und schwere Sätze länger, kleine kürzer */
function pauseFuer(x, wdh, saetze) {
  const b = HALB(x.muster);
  let p = x.kg && /^(knie|huefte)$/.test(b) ? 150 : /^(druckH|druckV|zugH|zugV|knie|huefte)$/.test(b) ? 120 : /^(rumpf|kondi)$/.test(b) ? 60 : 90;
  if (x.kg && wdh <= 6) p += 60; if (saetze >= 5) p -= 15;
  return p;
}
/* Pause aus dem Leistungsabfall lernen: fällt die Leistung stark, länger; bleibt sie gleich, kürzer */
function pauseLernen(alt, s) {
  const g = s.filter(x => x[2] != null && x[0] === s[0][0]); if (g.length < 3) return alt;
  const a = g[0][1] + g[0][2], z = g.at(-1)[1] + g.at(-1)[2], ab = 1 - z / a;
  return Math.min(300, Math.max(60, ab > .25 ? alt + 20 : ab < .06 && alt > 90 ? alt - 10 : alt));
}
function kraft(verlauf, heute, last = k => k, erfahrung = 'neu') {
  const obs = verlauf.filter(h => !h.modus && h.s.length).map(h => { let y = 0, r = .05; for (const [k, w, v] of h.s) { const e = e1(last(k, h.d), w + (v ?? 2)); if (e > y) { y = e; r = v == null ? .05 : v > 4 ? .06 : .025; } } return { d: h.d, y: Math.log(y), r: r * r }; }).filter(o => Number.isFinite(o.y));
  if (!obs.length) return null;
  const b0 = { neu: .0012, mittel: .0005, fit: .0002 }[erfahrung];
  let l = obs[0].y, b = b0, P = [obs[0].r, 0, b0 * b0], d = obs[0].d;
  const weiter = bis => {
    const t = Math.max(0, tageZw(d, bis)), n = Math.min(t, 10); l += b * n - Math.min(.15, Math.max(0, t - 14) * .002);
    P = [P[0] + 2 * n * P[1] + n * n * P[2] + .00002 * t, P[1] + n * P[2], P[2] + 4e-9 * t]; d = bis;
  };
  for (const o of obs.slice(1)) {
    weiter(o.d); const S = P[0] + o.r, k0 = P[0] / S, k1 = P[1] / S, f = o.y - l;
    l += k0 * f; b = Math.max(-.003, Math.min(.004, b + k1 * f)); P = [P[0] * (1 - k0), P[1] * (1 - k0), P[2] - k1 * P[1]];
  }
  const letzte = obs.at(-1).d; weiter(heute);
  return { e: Math.exp(l), woche: Math.exp(b * 7) - 1, n: obs.length, d: letzte, pause: tageZw(letzte, heute), obs: obs.map(o => ({ d: o.d, y: Math.exp(o.y) })) };
}
/* Aus Kraft, Wiederholungen und Reserve ein machbares Gewicht wählen. Rundung ab dem letzten Gewicht, damit es zu den Scheiben passt. */
function satzWahl(e, r, rir, schritt, anker, hoch) {
  const ziel = e / (1 + (r + rir) / 30), a = anker > 0 ? anker : Math.round(ziel / schritt) * schritt;
  let kg = a + Math.round((ziel - a) / schritt) * schritt; if (hoch) kg = Math.min(kg, a + Math.max(schritt, Math.floor(a * hoch / schritt) * schritt));
  const w = k => Math.round(30 * (e / k - 1) - rir);
  while (kg > schritt && w(kg) < r - 2) kg -= schritt;
  kg = Math.max(kg, Math.min(schritt, a)); if (kg <= 0) kg = schritt;
  return { kg: Math.round(kg * 100) / 100, w: Math.max(Math.max(1, r - 3), Math.min(r + 4, w(kg))) };
}
const FORM = { gut: 1, mittel: .97, schlecht: .92 };
const wieder = t => t > 28 ? .6 : t > 14 ? .75 : .88;
/* Trainingsphase: vier Wochen aufbauen, dann eine leichte. Nach mehr als zehn Tagen Pause Wiedereinstieg. */
function phase(tr, heute, { erfahrung = 'neu', jung = false, entlBis = null, entlAus = null } = {}) {
  const lang = erfahrung === 'neu' ? 6 : 4, vor = tr.at(-1);
  if (vor && tageZw(vor.d, heute) > 10) return { modus: 'wieder', rir: 4, woche: 1, lang };
  const w0 = tr.findLast((t, i) => t.modus === 'wieder' && !(tr[i - 1]?.modus === 'wieder' && tageZw(tr[i - 1].d, t.d) <= 10));
  if (w0 && tageZw(w0.d, heute) < 7) return { modus: 'wieder', rir: 4, woche: 1, lang };
  if (entlBis && heute <= entlBis) return { modus: 'entl', rir: 4, woche: lang + 1, lang };
  const e0 = tr.filter(t => t.modus === 'entl'), el = e0.length ? e0.findLast((t, i) => i === 0 || tageZw(e0[i - 1].d, t.d) > 7) : null;
  if (el && !entlAus && tageZw(el.d, heute) < 7) return { modus: 'entl', rir: 4, woche: lang + 1, lang };
  const ab = [tr.findLast(t => t.modus)?.d, entlAus].filter(Boolean).sort().at(-1), neu = tr.filter(t => !t.modus && (!ab || t.d > ab || t.d === entlAus));
  // Trainingswochen statt Kalenderwochen: Blöcke von sieben Tagen, in denen trainiert wurde
  let n = 0, start = null; for (const t of neu) if (!start || tageZw(start, t.d) >= 7) { n++; start = t.d; }
  const woche = Math.max(1, start && tageZw(start, heute) >= 7 ? n + 1 : n);
  if (woche > lang) return { modus: 'entl', rir: 4, woche: lang + 1, lang };
  const rir = erfahrung === 'neu' || jung ? (woche <= 2 ? 3 : 2) : [3, 2, 2, 1][woche - 1];
  return { modus: '', rir, woche, lang };
}
/* Eine Übung für heute berechnen. u = { r, s } aus dem Plan */
function uebungPlanen(x, u, verlauf, o) {
  const { heute, ph, form = 'gut', schritt = 2.5, erfahrung = 'neu', last } = o, L = last || (k => k), umkehr = x.hilfe;
  let n = u.s, rir = ph.rir + (form === 'schlecht' ? 1 : 0), g = [];
  if (ph.modus) n = Math.max(1, Math.ceil(n / 2)); else if (form === 'schlecht' && n > 2) n--;
  const alle = verlauf.filter(h => h.s.length), v = alle.filter(h => !h.modus), alt = v.at(-1) || alle.at(-1);
  const saetze = (kg, w) => Array.from({ length: n }, () => ({ kg, w, rir, ok: false }));
  if (ph.modus === 'entl') g.push('Leichte Woche: weniger Sätze, mehr Reserve.');
  if (ph.modus === 'wieder') g.push('Wiedereinstieg nach der Pause: bewusst leichter.');
  if (form === 'schlecht') g.push('Du bist nicht erholt, deshalb heute weniger.');
  if (!alt) return { s: saetze('', u.r), rir, neu: true, grund: [...g, x.kg ? `Kennenlernen: Wähle ein Gewicht, mit dem nach ${u.r} Wiederholungen noch etwa ${rir} gehen würden. Den Rest berechnet der Coach.` : 'Kennenlernen: Mach so viele, dass noch etwas Reserve bleibt.'].join(' ') };
  if (x.e === 's') {
    const m = Math.min(...alt.s.map(s => s[1])), k = ph.modus ? .7 : FORM[form], w = Math.max(10, Math.round((m + (k === 1 ? 5 : 0)) * k / 5) * 5);
    return { s: saetze('', Math.min(120, w)), rir, grund: [...g, w > m ? `${w - m} Sekunden mehr als zuletzt.` : ''].join(' ').trim() };
  }
  if (!x.kg) {
    const cap = Math.max(...alt.s.map(s => s[1] + (s[2] ?? 2))), w = Math.max(3, Math.min(30, Math.round(cap * (ph.modus ? .8 : FORM[form])) - rir + (ph.modus || form !== 'gut' ? 0 : 1))), vw = Math.max(...alt.s.map(s => s[1]));
    return { s: saetze('', w), rir, leicht: cap > 28, grund: [...g, w > vw ? `Zuletzt ${vw}, heute ${w} Wiederholungen.` : '', cap > 28 ? 'Die Übung ist für dich leicht geworden. Tausche sie gegen eine schwerere.' : ''].filter(Boolean).join(' ') };
  }
  const K = kraft(v.length ? v : alle.map(h => ({ ...h, modus: '' })), heute, L, erfahrung), akg = alt.s.reduce((a, s) => L(s[0], alt.d) > L(a, alt.d) ? s[0] : a, alt.s[0][0]);
  if (!K) return { s: saetze(akg || '', u.r), rir, grund: g.join(' ') };
  // Vorsprung nur zum Teil einplanen, im Wiedereinstieg nach Länge der Pause abschlagen
  const e = K.e * FORM[form] * (ph.modus === 'wieder' ? wieder(tageZw(alle.at(-1).modus ? (v.at(-1) || alt).d : alle.at(-1).d, heute)) : 1);
  let z;
  if (umkehr) { const bw = L(0, heute), t = satzWahl(e, u.r, rir, schritt, bw - akg, .05); z = { kg: Math.max(0, Math.round((bw - t.kg) * 100) / 100), w: t.w }; }
  else z = satzWahl(e, u.r, rir, schritt, akg, ph.modus ? 0 : .05);
  const f = x => String(x).replace('.', ','), d = Math.round((z.kg - akg) * 100) / 100, vw = Math.max(...alt.s.filter(s => s[0] === akg).map(s => s[1]));
  if (!ph.modus) g.push(d ? (umkehr ? `${f(Math.abs(d))} kg ${d < 0 ? 'weniger' : 'mehr'} Unterstützung als zuletzt.` : `${f(Math.abs(d))} kg ${d > 0 ? 'mehr' : 'weniger'} als zuletzt.`) : z.w > vw ? `Gleiches Gewicht, ${z.w - vw} ${z.w - vw === 1 ? 'Wiederholung' : 'Wiederholungen'} mehr.` : 'Gleiches Gewicht wie zuletzt.');
  return { s: saetze(z.kg, z.w), rir, e: K.e, n: K.n, woche: K.woche, grund: g.join(' ') };
}
/* Nach jedem Satz: die offenen Sätze der Übung an das wirklich Geschaffte anpassen */
function nachSatz(x, u, i, o) {
  const s = u.s[i], w = +s.w || 0, r = s.rir == null ? 2 : +s.rir, offen = u.s.slice(i + 1).filter(t => !t.ok && !t.hand); if (!w || !offen.length) return false;
  let neu;
  if (x.e === 's') return false;
  if (!x.kg) neu = { kg: '', w: Math.max(1, Math.min(40, w + r - offen[0].rir - (r <= 1 ? 1 : 0))) };
  else {
    const kg = +s.kg; if (!(kg >= 0) || s.kg === '') return false; const L = o.last || (k => k), l = L(kg, o.heute); if (!(l > 0)) return false;
    const e = e1(l, w + r) * .985, t = satzWahl(e, u.r, offen[0].rir, o.schritt, l, u.neu ? .3 : .1); neu = { kg: x.hilfe ? Math.max(0, Math.round((L(0, o.heute) - t.kg) * 100) / 100) : t.kg, w: t.w };
    // Kleine Abweichungen nicht hin und her schieben
    if (!u.neu && Math.abs(w + r - (u.r + offen[0].rir)) <= 1) neu = { kg, w: Math.max(1, Math.min(u.r + 4, w + r - offen[0].rir)) };
  }
  let anders = false; for (const t of offen) { if (t.kg !== neu.kg || +t.w !== neu.w) anders = true; Object.assign(t, neu); }
  return anders;
}
/* Umfang je Übung: Fortschritt = nichts ändern; Stillstand und erholt = Satz dazu; Stillstand und müde = Satz weg */
function umfang(x, verlauf, saetze, heute, last, erfahrung) {
  const v = verlauf.filter(h => !h.modus && h.s.length); if (v.length < 4 || !x.kg) return 0;
  const vier = v.slice(-4); if (vier.some(h => h.satzNeu)) return 0;
  const K = kraft(vier, heute, last, erfahrung), y = K.obs, hin = (y[2].y + y[3].y) / (y[0].y + y[1].y) - 1; if (hin > .005) return 0;
  const muede = vier.filter(h => h.form === 'schlecht').length * 2 + vier.filter(h => h.form === 'mittel').length;
  return muede >= 3 ? (saetze > 2 ? -1 : 0) : saetze < 5 ? 1 : 0;
}
/* Aufwärmsätze zum ersten schweren Satz */
const aufwaermen = (kg, schritt) => kg >= 20 ? [[.5, 8], [.7, 4], ...(kg >= 60 ? [[.85, 2]] : [])].map(([f, w]) => [Math.round(kg * f / schritt) * schritt, w]) : [];
/* Tatsächlicher Kalorienbedarf aus Gewichtstrend und Tagebuch. null, solange zu wenig Daten da sind */
function bedarfLernen(gewichte, essen, sport, formel) {
  if (gewichte.length < 5 || essen.length < 12) return null;
  const x = gewichte.map(g => Date.parse(g.d) / 864e5), n = x.length, mx = x.reduce((a, b) => a + b) / n, my = gewichte.reduce((a, g) => a + g.y, 0) / n;
  if (x.at(-1) - x[0] < 14) return null;
  const st = x.reduce((a, v, i) => a + (v - mx) * (gewichte[i].y - my), 0) / x.reduce((a, v) => a + (v - mx) ** 2, 0);
  const roh = essen.reduce((a, b) => a + b, 0) / essen.length - st * 7700 - sport;
  return Math.round(Math.max(formel * .85, Math.min(formel * 1.15, (roh + formel) / 2)) / 10) * 10;
}
if (typeof module !== 'undefined') module.exports = { kraft, satzWahl, phase, uebungPlanen, nachSatz, umfang, pauseFuer, pauseLernen, aufwaermen, bedarfLernen, gruppeVon, GRUPPEN, HALB, tageZw };
