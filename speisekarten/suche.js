// Suche in Gerichten und Betrieben: ohne Umlaut- und Akzentregeln, Deutsch findet auch Niederländisch. Test: build/suche.test.mjs
(function (w) {
  const flach = s => (s || '').toLowerCase().replace(/ß/g, 'ss').replace(/ae|ä/g, 'a').replace(/oe|ö/g, 'o').replace(/ue|ü/g, 'u').replace(/ij/g, 'y').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`´]/g, '');
  // Gleichbedeutende Wörter; jede Zeile ist eine Gruppe
  const GLEICH = ['pommes friet patat fritten', 'suppe soep', 'hähnchen huhn hühner kip chicken', 'lachs zalm', 'garnelen garnalen scampi', 'pfannkuchen pannenkoek pannekoek', 'eis ijs', 'kartoffel aardappel', 'käse kaas', 'fisch vis', 'salat salade', 'rind rund', 'schwein varken', 'zwiebel ui uien', 'ente eend', 'kuchen gebak taart torte', 'frühstück ontbijt', 'döner doner kebab kebap', 'pilz champignon', 'thunfisch tonijn tonno', 'spargel asperge', 'brot brood', 'getränke dranken', 'apfel appel', 'knoblauch knoflook', 'vegetarisch vegetarier']
    .map(z => z.split(' ').map(flach));
  // Kurze Wörter nur am Wortanfang suchen, sonst findet „ui“ jedes „Gemüse“
  const drin = (text, wort) => wort.length > 2 && !/^(uien|eis|ys|vis|kip|tee|bier|rind|ente|eend|lam|aal|cola|reis|brot)$/.test(wort) ? text.includes(wort) : new RegExp('(^|[^a-z])' + wort.replace(/[^a-z0-9]/g, '.')).test(text);
  function woerter(eingabe) {
    return flach(eingabe).split(/[\s,;+]+/).filter(Boolean).map(x => { const g = GLEICH.find(z => z.some(y => y === x || x.length > 4 && y.startsWith(x))); return g ? [...new Set([x, ...g])] : [x]; });
  }
  const passt = (text, ws) => ws.every(alle => alle.some(x => drin(text, x)));
  /** Liefert [{o, betrieb: ja/nein, gerichte: [{x, g}]}]: Betriebe, deren Name passt, und Betriebe mit passenden Gerichten. */
  function suchen(orte, eingabe) {
    const ws = woerter(eingabe); if (!ws.length) return [];
    const aus = [];
    for (const o of orte) {
      const kopf = flach([o.name, o.ort, o.art].join(' ')), betrieb = passt(kopf, ws), gerichte = [];
      // Wörter dürfen sich auf Betrieb und Gericht verteilen: „schnitzel papenburg“
      const rest = ws.filter(alle => !alle.some(x => drin(kopf, x)));
      for (const g of o.karte?.gruppen || []) for (const x of g.gerichte) { const t = flach([x.n, x.b, g.name].join(' ')); if (rest.length ? passt(t, rest) : passt(t, ws)) gerichte.push({ x, g, name: passt(flach(x.n), rest.length ? rest : ws) }); }
      if (betrieb || gerichte.length) aus.push({ o, betrieb, gerichte });
    }
    return aus;
  }
  function inKarte(gruppen, eingabe) {
    const ws = woerter(eingabe);
    return !ws.length ? gruppen : gruppen.map(g => ({ ...g, gerichte: g.gerichte.filter(x => passt(flach([x.nr, x.n, x.b, g.name].join(' ')), ws)) })).filter(g => g.gerichte.length);
  }
  w.Suche = { flach, woerter, suchen, inKarte };
})(typeof window === 'undefined' ? globalThis : window);
