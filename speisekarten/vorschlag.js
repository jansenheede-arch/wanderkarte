// Vorschläge im Suchfeld: Betriebe, Orte, Küchen und Gerichte; in einer Karte nur deren Gerichte. Test: build/suche.test.mjs
(function (w) {
  const worte = s => w.Suche.flach(s).split(/[^a-z0-9]+/).filter(Boolean);
  // Angaben hinter dem Namen weglassen: „Pizza Salami (groß)“, „Cola 0,3 l“
  const kurz = n => n.replace(/\(.*?\)|["„“”*]/g, ' ').replace(/\s\d+([.,]\d+)?\s*(l|ml|cl|cm|g|gr|kg|stk|stück|x)?\b.*$/i, '').replace(/,\s.*$/, '').replace(/[\s,.:;–-]+$/, '').replace(/\s(ca|und|mit|oder|in|je)$/i, '').replace(/\s+/g, ' ').trim();
  function tippfehler(a, b) {
    // a ist der Anfang von b, wenn man ein Zeichen ändert, weglässt, ergänzt oder vertauscht
    if (a.length < 4 || a[0] !== b[0]) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    return b.startsWith(a.slice(i + 1), i + 1) || b.startsWith(a.slice(i + 1), i) || b.startsWith(a.slice(i), i + 1) || a[i] === b[i + 1] && a[i + 1] === b[i] && b.startsWith(a.slice(i + 2), i + 2);
  }
  // 0: Name beginnt so, 1: ein späteres Wort beginnt so, 9: passt nicht
  function rang(ws, frage, grob) {
    const ok = (q, y) => y.startsWith(q) || grob && tippfehler(q, y);
    if (!frage.every(q => ws.some(y => ok(q, y)))) return 9;
    return frage.every((q, i) => ws[i] && ok(q, ws[i])) ? 0 : 1;
  }
  const speicher = new WeakMap();
  function gerichte(orte) {
    let l = speicher.get(orte); if (l) return l;
    const m = new Map();
    for (const o of orte) for (const g of o.karte?.gruppen || []) for (const x of g.gerichte) {
      const n = kurz(x.n); if (n.length < 3 || n.length > 38) continue;
      const ws = worte(n), k = ws.join(''); if (!k) continue;
      let y = m.get(k); if (!y) m.set(k, y = { n, ws, wo: new Set() }); y.wo.add(o.id); if (y.n === y.n.toUpperCase() && n !== n.toUpperCase()) y.n = n;
    }
    speicher.set(orte, l = [...m.values()]); return l;
  }
  /** Liefert höchstens acht {art: betrieb|ort|kueche|gericht, text, o?, zahl?} */
  function finde(orte, arten, eingabe, nurKarte) {
    const frage = worte(eingabe); if (!frage.length || frage.join('').length < 2) return [];
    const gewicht = x => x.wo.size * (x.ws.length <= frage.length ? 3 : 1);   // schlichte Namen wie „Schnitzel“ vor „Schnitzel Wiener Art“
    const such = grob => {
      const treffer = (l, ws) => l.map(x => [rang(ws(x), frage, grob), x]).filter(x => x[0] < 9), speisen = treffer(gerichte(orte), x => x.ws).sort((a, b) => a[0] - b[0] || gewicht(b[1]) - gewicht(a[1]) || a[1].n.length - b[1].n.length).map(([, x]) => ({ art: 'gericht', text: x.n }));
      if (nurKarte) return speisen.slice(0, 6);
      const namen = treffer(orte, o => worte([o.name, o.teil, o.ort].join(' '))).filter(([, o]) => worte(o.name).some(y => frage.some(q => y.startsWith(q) || grob && tippfehler(q, y)))).sort((a, b) => a[0] - b[0] || !!b[1].karte - !!a[1].karte || a[1].km - b[1].km).map(([, o]) => ({ art: 'betrieb', text: o.name, o }));
      const je = new Map(); for (const o of orte) for (const n of new Set([o.teil, o.ort].filter(Boolean))) je.set(n, (je.get(n) || 0) + 1);
      const plaetze = treffer([...je], x => worte(x[0])).sort((a, b) => a[0] - b[0] || b[1][1] - a[1][1]).slice(0, 2).map(([, [text, zahl]]) => ({ art: 'ort', text, zahl }));
      const kuechen = treffer(arten.filter(a => orte.some(o => o.art === a)), worte).slice(0, 1).map(([, text]) => ({ art: 'kueche', text }));
      return [...plaetze, ...namen.slice(0, 3), ...kuechen, ...speisen.slice(0, 8), ...namen.slice(3)].slice(0, 8);
    };
    const l = such(false); return l.length ? l : such(true);
  }
  w.Vorschlag = { finde };
})(typeof window === 'undefined' ? globalThis : window);
