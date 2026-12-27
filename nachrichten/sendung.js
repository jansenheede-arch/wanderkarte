// Stellt die gemischte Sendung zusammen: alle Länder, nie länger als MAX Sekunden.
(function (g) {
  const MAX = 900, LANGES_VIDEO = 240;
  const sprechtext = a => (a.t + (/[.!?…]$/.test(a.t) ? ' ' : '. ') + (a.x || '')).trim();
  const sprechdauer = a => Math.ceil(sprechtext(a).length / 12) + 3; // Sekunden, eher großzügig
  function sendung(artikel, videos, laender, max = MAX) {
    const teile = [], benutzt = new Set(); let summe = 0;
    const dazu = (o, land, rang, video) => {
      if (!o || benutzt.has(o.id)) return;
      const d = video ? o.d : sprechdauer(o);
      if (summe + d > max) return;
      benutzt.add(o.id); summe += d; teile.push({ land, rang, d, [video ? 'video' : 'artikel']: o });
    };
    const je = Object.fromEntries(laender.map(l => [l, artikel.filter(a => a.l === l && !a.doppelt)]));
    const kurzV = videos.filter(v => v.d <= LANGES_VIDEO);
    for (const l of laender) dazu(je[l][0], l, 1);                                   // jedes Land kommt sicher vor
    dazu(kurzV.find(v => /100 Sekunden/.test(v.t + v.th)), '', 0, true);             // Überblick zum Einstieg
    for (const l of laender) dazu(kurzV.find(v => v.l === l && !v.sport && !benutzt.has(v.id)), l, 2, true);
    dazu(kurzV.find(v => v.sport), 'sport', 1, true);
    dazu(artikel.find(a => a.r === 'Sport' && !a.doppelt && !benutzt.has(a.id)), 'sport', 2);
    for (let n = 1; n < 6; n++) for (const l of laender) dazu(je[l][n], l, 2 + n);
    const ort = l => l === '' ? -1 : l === 'sport' ? 99 : laender.indexOf(l);
    return { teile: teile.sort((a, b) => ort(a.land) - ort(b.land) || a.rang - b.rang), dauer: summe };
  }
  g.Sendung = { sendung, sprechtext, MAX };
})(globalThis);
