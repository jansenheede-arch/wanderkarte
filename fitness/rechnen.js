/* Flott: alle Formeln, ohne Oberfläche. Getestet mit test.mjs (node fitness/test.mjs). */
const KCAL_JE_KG = 7700;
const bmi = (kg, cm) => kg / (cm / 100) ** 2;
const kgBeiBmi = (b, cm) => b * (cm / 100) ** 2;
const mindestKcal = g => g === 'm' ? 1500 : g === 'w' ? 1200 : 1350;
const grundumsatz = (g, kg, cm, alter) => 10 * kg + 6.25 * cm - 5 * alter + (g === 'm' ? 5 : g === 'w' ? -161 : -78); // Mifflin-St. Jeor

/* Aus Profil und aktuellem Gewicht wird der Tagesplan. */
function tagesplan(p, kg, jahr) {
  const alter = jahr - p.jahrgang, bmr = grundumsatz(p.geschlecht, kg, p.groesse, alter), bedarf = bmr * p.alltag + (p.bedarfPlus || 0);
  const b = bmi(kg, p.groesse), hinweise = [];
  let ziel = p.ziel, delta = 0;
  if (ziel === 'ab' && alter < 18) { ziel = 'halt'; hinweise.push('Unter 18 rechnet Flott kein Kaloriendefizit. Sprich beim Abnehmen bitte mit deiner Kinder- oder Hausarztpraxis.'); }
  else if (ziel === 'ab' && b < 18.5) { ziel = 'halt'; hinweise.push('Dein Gewicht liegt unter dem Normalbereich. Flott rechnet deshalb kein Defizit.'); }
  else if (ziel === 'ab' && kg <= p.zielGewicht) { ziel = 'halt'; hinweise.push('Zielgewicht erreicht. Flott rechnet jetzt mit Gewicht halten.'); }
  else if (ziel === 'zu' && kg >= p.zielGewicht) { ziel = 'halt'; hinweise.push('Zielgewicht erreicht. Flott rechnet jetzt mit Gewicht halten.'); }
  if (ziel === 'ab') delta = -Math.min(p.tempo, kg * 0.01) * KCAL_JE_KG / 7;
  if (ziel === 'zu') delta = p.tempo * KCAL_JE_KG / 7;
  let kcal = bedarf + delta;
  const min = Math.min(mindestKcal(p.geschlecht), bedarf);
  if (ziel === 'ab' && kcal < min) { kcal = min; hinweise.push(`Das Tempo wäre zu streng. Flott plant nicht unter ${Math.round(min)} kcal, dafür dauert es etwas länger.`); }
  if (p.kcalManuell) kcal = Math.max(p.kcalManuell, min);
  kcal = Math.round(kcal / 10) * 10;
  const jeWoche = (kcal - bedarf) * 7 / KCAL_JE_KG;
  const rest = p.zielGewicht - kg;
  const wochen = ziel !== 'halt' && Math.abs(jeWoche) > 0.03 && Math.sign(rest) === Math.sign(jeWoche) ? rest / jeWoche : null;
  // Eiweiß nach Körpergewicht, bei höherem BMI nach dem Gewicht bei BMI 25
  const bezug = Math.min(kg, kgBeiBmi(25, p.groesse));
  const p1 = Math.min(bezug * (p.makro === 'eiweiss' ? 2.1 : ziel === 'halt' ? 1.3 : 1.7), kcal * 0.35 / 4);
  const c = p.makro === 'lowcarb' ? kcal * 0.2 / 4 : (kcal * 0.7 - p1 * 4) / 4;
  const f = (kcal - p1 * 4 - c * 4) / 9;
  return { kcal, bedarf: Math.round(bedarf), bmr: Math.round(bmr), p: Math.round(p1), c: Math.round(c), f: Math.round(f), jeWoche, wochen, hinweise, wirklich: ziel, alter, bmi: b };
}

/* Zusätzlich verbrannte Kalorien, also ohne den Ruheumsatz, der schon im Tagesbedarf steckt.
   Mit Strecke nach den ACSM-Formeln (ml Sauerstoff je kg und Meter, 5 kcal je Liter). */
function sportKcal(akt, stufe, min, kg, km, hm) {
  if (!(min > 0) || !(kg > 0)) return 0;
  const jeM = { lauf: 0.2, geh: 0.1, berg: 0.12 }[akt.art];
  if (km > 0 && jeM) {
    const tempo = km / (min / 60), m = akt.art === 'lauf' && tempo < 7 ? 0.13 : jeM;
    return Math.round((m * km * 1000 + 1.8 * (hm || 0) * (akt.art === 'lauf' ? 0.5 : 1)) * kg / 1000 * 5);
  }
  let met = akt.met[stufe];
  if (km > 0 && akt.art === 'rad') { const v = km / (min / 60); met = v < 16 ? 4 : v < 19 ? 6.8 : v < 22.5 ? 8 : v < 25.5 ? 10 : 12; }
  let k = (met - 1) * kg * min / 60;
  if (hm > 0) k += 1.8 * hm * kg / 1000 * 5 * (akt.art === 'rad' ? 0.6 : 1);
  return Math.round(k);
}

/* Trainingsplan aus Ort, Tagen, Erfahrung, Zeit und Schwerpunkten. H = Funktionen aus coach.js */
function trainingsplan(p, uebungen, H) {
  const T = {
    'Ganzkörper A': 'knie druckH zugH huefte2 seit rumpf', 'Ganzkörper B': 'huefte druckV zugV knie2 druckH2 rumpf2', 'Ganzkörper C': 'knie2 druckH zugH2 huefte hinten rumpf3',
    'Oberkörper A': 'druckH zugH druckV zugV bizeps trizeps', 'Oberkörper B': 'druckH2 zugV2 zugH2 seit hinten trizeps', 'Unterkörper A': 'knie huefte2 knie2 waden rumpf kondi', 'Unterkörper B': 'huefte knie2 huefte2 waden rumpf2 rumpf3',
    'Drücken': 'druckH druckV druckH2 seit brust trizeps', 'Ziehen': 'zugV zugH hinten zugH2 bizeps rumpf', 'Beine': 'knie huefte knie2 huefte2 waden rumpf2'
  };
  const G = 'Ganzkörper ', O = 'Oberkörper ', U = 'Unterkörper ', fokus = p.fokus || [], aus = p.auslassen || [], ohne = p.ohne || [], min = p.dauer || 60;
  const tage = { 1: [G + 'A'], 2: [G + 'A', G + 'B'], 3: [G + 'A', G + 'B', G + 'C'], 4: [O + 'A', U + 'A', O + 'B', U + 'B'], 5: [O + 'A', U + 'A', 'Drücken', 'Ziehen', 'Beine'], 6: ['Drücken', 'Ziehen', 'Beine', 'Drücken', 'Ziehen', 'Beine'] }[p.tage];
  const zuhause = p.geraete === 'hantel' ? 'K' : 'H';
  return tage.map((name, i) => {
    const ort = p.ort === 'studio' ? 'S' : p.ort === 'zuhause' ? zuhause : i % 2 ? zuhause : 'S', u = [];
    const frei = uebungen.filter(x => x.ort.includes(ort) && !ohne.includes(x.id) && !aus.includes(H.gruppeVon(x.m)));
    for (const m of T[name].split(' ')) {
      const e = frei.find(x => x.muster === m) || frei.find(x => H.HALB(x.muster) === H.HALB(m) && !u.some(y => y.id === x.id));
      if (!e || u.some(x => x.id === e.id)) continue;
      const kraft = p.schwerpunkt === 'kraft' && /^(knie|huefte|druck|zug)/.test(m) && p.erfahrung !== 'neu', f = fokus.includes(H.gruppeVon(e.m)) ? 1 : 0;
      u.push({ id: e.id, s: (p.erfahrung === 'neu' ? 2 : p.erfahrung === 'fit' ? 4 : 3) + f, r: e.e === 's' ? (p.erfahrung === 'neu' ? 25 : 40) : e.kg ? (kraft ? 5 : p.ziel === 'zu' ? 8 : 10) : 12, f });
    }
    // Auf die gewünschte Zeit kürzen: erst Sätze bei kleinen Übungen, dann ganze Übungen, betonte Muskeln zuletzt
    const x = id => uebungen.find(y => y.id === id);
    kuerzen(u, min, x, H);
    return { n: name, ort: ort === 'S' ? 'Studio' : 'Zu Hause', u: u.map(({ id, s, r }) => ({ id, s, r })) };
  });
}
function kuerzen(u, min, x, H) {
  while (u.length > 2 && minuten({ u }, x, H) > min + 3) { const j = u.findLastIndex(y => !y.f && y.s > 2), k = u.findLastIndex(y => !y.f); if (j > 0) u[j].s--; else u.splice(k > 0 ? k : u.length - 1, 1); }
  return u;
}
const minuten = (e, x, H) => 4 + e.u.reduce((s, u) => { const y = x(u.id); return y ? s + 1.5 + u.s * .7 + (u.s - 1) * H.pauseFuer(y, u.r, u.s) / 60 : s; }, 0);
if (typeof module !== 'undefined') module.exports = { bmi, kgBeiBmi, mindestKcal, grundumsatz, tagesplan, sportKcal, trainingsplan, kuerzen, minuten };
