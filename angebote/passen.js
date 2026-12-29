// Vergleicht Lieblingsartikel („Kiste Becks Bier“) mit Angeboten („Beck's Pils, 20 x 0,5-l-Kasten“). Test: build/passen.test.mjs
(function (w) {
  const flach = s => (s || '').toLowerCase().replace(/ß/g, 'ss').replace(/ae|ä/g, 'a').replace(/oe|ö/g, 'o').replace(/ue|ü/g, 'u').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`´®™]/g, '');
  const worte = s => flach(s).split(/[^a-z0-9]+/).filter(Boolean);
  const KISTE = /^(kiste|kisten|kasten|krat|kratten|kist)$/;
  // Sagt nur, was es ist; der Markenname daneben genügt
  const ART = new Set(worte('bier pils pilsener pilsner schokolade nuss nougat creme aufstrich brotaufstrich kaffee getränk limonade cola wasser mineralwasser saft wurst käse butter joghurt chips eis waschmittel spülmittel windeln katzenfutter hundefutter zahnpasta shampoo toilettenpapier'));
  const FUELL = new Set(worte('ein eine einen der die das und oder mit von für im in am pack packung packungen flasche flaschen dose dosen glas gläser tüte stück beutel becher marke'));
  // „20 x 0,5 l“, „24 × 0,33“, „Kasten“, „Kiste“, „krat“
  const istKiste = t => /\b(kasten|kiste|krat|kist)\b|\b(?:[6-9]|1\d|2\d|30)\s*(?:x|×|\*|flaschen)\s*(?:à|a)?\s*\d*[.,]?\d+\s*-?\s*(?:l\b|liter|cl|ml)/i.test(t || '') || /kasten\b/i.test(t || '');
  function fastGleich(a, b) {
    // Ein Tippfehler: ein Zeichen anders, zu viel, zu wenig oder zwei vertauscht
    if (a === b) return true; if (Math.abs(a.length - b.length) > 1 || a.length < 5 || a[0] !== b[0]) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  const trifft = (x, ws, eng) => ws.some((y, i) => y === x || x.length >= 4 && y.startsWith(x) || !eng && x.length >= 5 && y.includes(x) || !eng && x.length >= 5 && fastGleich(x, y) || i + 1 < ws.length && y + ws[i + 1] === x || y + 's' === x || x + 's' === y);
  function lesen(eingabe) {
    const alle = worte(eingabe), kiste = alle.some(x => KISTE.test(x)), rest = alle.filter(x => !KISTE.test(x) && !FUELL.has(x)), marke = rest.filter(x => !ART.has(x));
    return { kiste, muss: marke.length ? marke : rest };
  }
  function passt(liebling, a) {
    const { kiste, muss } = lesen(liebling); if (!muss.length) return false;
    const text = [a.n, a.b, a.e].join(' '), ws = worte([a.n, a.b].join(' '));
    return muss.every(x => trifft(x, ws)) && (!kiste || istKiste(text));
  }
  /** Freie Suche: jedes Wort muss vorkommen, auch in Kette und Warengruppe. */
  function sucht(eingabe, a, kette) {
    const ws = worte([a.n, a.b, a.e, a.g, kette].join(' ')), frage = worte(eingabe).filter(x => !FUELL.has(x)), k = frage.some(x => KISTE.test(x));
    return frage.filter(x => !KISTE.test(x)).every(x => trifft(x, ws)) && (!k || istKiste([a.n, a.b, a.e].join(' ')));
  }
  w.Passen = { flach, worte, istKiste, lesen, passt, sucht };
})(typeof window === 'undefined' ? globalThis : window);
