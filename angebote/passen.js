// Vergleicht Lieblingsartikel („Kiste Becks Bier“) mit Angeboten („Beck's Pils, 20 x 0,5-l-Kasten“). Test: build/passen.test.mjs
(function (w) {
  const flach = s => (s || '').toLowerCase().replace(/ß/g, 'ss').replace(/ae|ä/g, 'a').replace(/oe|ö/g, 'o').replace(/ue|ü/g, 'u').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`´®™]/g, '');
  const worte = s => flach(s).split(/[^a-z0-9]+/).filter(Boolean);
  const KISTE = /^(kiste|kisten|kasten|krat|kratten|kist)$/;
  // Sagt nur, was es ist; der Markenname daneben genügt
  const ART = new Set(worte('bier pils pilsener pilsner schokolade nuss nougat creme aufstrich brotaufstrich kaffee getränk limonade cola wasser mineralwasser saft wurst käse butter joghurt chips eis waschmittel spülmittel windeln katzenfutter hundefutter zahnpasta shampoo toilettenpapier'));
  const FUELL = new Set(worte('ein eine einen der die das und oder mit von für im in am pack packung packungen flasche flaschen dose dosen glas gläser tüte stück beutel becher marke'));
  const ALLGEMEIN = new Set(worte('versch verschiedene sorten safte fruchtsaft fruchtsafte nektar tafel tafelschokolade pizza premium original einweg mehrweg pet g kg l ml'));
  // Getränkesorten; ein Angebot kann mehrere haben („Whisky, Rum, Gin …“). Geprüft wird der Name ohne Umlaute.
  const SORTEN = [
    ['Bier', /\bbier(?!schinken|wurst|baum|farbe)|bier(e|en)?\b|pils|radler|weizenbier|\bbecks|krombacher|veltins|\bjever|warsteiner|bitburger|heineken|grolsch|amstel|hertog jan|jupiler|bavaria|dommelsch|desperados|\bcorona\b|oettinger|erdinger|franziskaner|monchshof|\bfaxe|flensburger|holsten|\bastra\b|\bpaulaner/],
    ['Cola', /\bcola\b|\bcoca|pepsi|mezzo ?mix|\bspezi\b/], ['Limo', /fanta\b|sprite|limo(?!us|nc)|schweppes|orangina|sinalco|bionade|fassbrause|erfrischungsgetrank|\b7 ?up|\bsisi\b|frisdrank|eistee|ice ?tea|lemon soda|bittergetrank/],
    ['Wasser', /mineralwasser|gerolsteiner|volvic|\bvilsa|\bnear water|wasser ?\+ ?frucht|bronwater/], ['Saft & Schorle', /saft(getrank)?\b(?!.*dicksaft)|nektar|schorle|sinaasappelsap|smoothie|trinkgenuss|capri-sun/], ['Energy', /energy ?-?drink|red bull|kong strong|monster energy/],
    ['Whisky', /whisk|bourbon|\bscotch/], ['Gin', /\bgin\b/], ['Rum', /\brum\b|bacardi|havana club|captain morgan/], ['Wodka', /wodka|vodka/],
    ['Likör & Korn', /likor|liqueur|likeur|jagermeister|aperol|baileys|ouzo|advocaat|berentzen|\bkorn\b|doppelkorn|weizenkorn|jenever|weinbrand|osborne|kleiner feigling|passoa/],
    ['Wein & Sekt', /(?<!sch)wein(e|en)?\b(?!-? ?\/)|weinpaket|\bwijn|\bsekt\b|prosecco|champagne|\bcava\b|secconade/],
  ];
  const SCHNAPS = ['Whisky', 'Gin', 'Rum', 'Wodka', 'Likör & Korn'], KEIN = /glas(er)?\b|zubehor|kanne|kubel|berliner|pfannkuchen|brot\b|salat|dicksaft|wasche|apfelwein-?misch|sprudler|spender|wasserhahn|entkalker|gerat\b|station|batterij|vanille-?sosse|-maker/;
  const merk = new WeakMap();
  /** Sorten eines Angebots und seine Packung: kiste, traeger, palette, gross, fass */
  function getraenk(a) {
    let r = merk.get(a); if (r) return r;
    const n = flach(a.n), klein = [a.n, a.b].join(' ').toLowerCase(), t = klein.replace(/standardpackung.*/, '');
    r = { sorten: [], pack: '' }; merk.set(a, r);
    if (KEIN.test(n) || /\d\s*-?k?g\b/.test(t) || /\bkg\b/i.test(a.e || '')) return r;
    let s = SORTEN.filter(([, x]) => x.test(n)).map(x => x[0]); const hat = x => s.includes(x), ohne = (...x) => { s = s.filter(y => !x.includes(y)); };
    if (hat('Bier') && /fassbrause|spezi\b|paulaner erfrischung/.test(n)) ohne('Bier');
    if (hat('Limo') && /erfrischungsgetrank/.test(n) && !hat('Cola') && /\bcola\b/.test(klein)) s.push('Cola');
    if (hat('Likör & Korn') && /(whisk\w*|rum|gin)-?(likor|liqueur)|liqueur/.test(n)) ohne('Whisky', 'Gin', 'Rum');
    if (s.some(x => SCHNAPS.includes(x)) && /mixgetrank|mixdrink|& ?cola|whiske?y cola|(?<![\d,.])(5|6|7|8|9|10) ?(% ?vol|vol)|\bspezi\b/.test(n + ' ' + flach(a.b))) s = ['Fertig gemischt'];
    if (hat('Wein & Sekt')) ohne('Whisky'); if (hat('Energy')) ohne('Limo'); if (/capri-sun/.test(n)) ohne('Cola');
    r.sorten = s; if (!s.length) return r;
    const zahl = x => +x.replace(',', '.'), liter = (z, e) => zahl(z) / (e === 'ml' ? 1000 : e === 'cl' ? 100 : 1), VOL = '(\\d+(?:[.,]\\d+)?)\\s*-?\\s*(ml|cl|l|liter)(?![a-zäöü])';
    const mal = t.match(new RegExp('(\\d{1,2})\\s*[x×]\\s*' + VOL)), stueck = t.match(/(?:van|met|à|of)\s+(\d{1,2})(?:\/\d+)?,?\s*(?:\d+ of \d+ )?(?:fles|blik)/) || t.match(/\b(\d)(?:er)?[ -]?pack\b/) || t.match(/\bset à (\d)/);
    const n1 = mal ? +mal[1] : stueck ? +stueck[1] : 1, v = mal ? liter(mal[2], mal[3]) : 0, schnaps = s.every(x => SCHNAPS.includes(x) || x === 'Wein & Sekt' || x === 'Fertig gemischt');
    const pfand = t.match(/(\d+[.,]\d\d) ?€? pfand/), einweg = !!pfand && Math.abs(zahl(pfand[1]) - n1 * .25) < .01; // 25 Cent je Stück gibt es nur auf Einweg
    if (/\bfass\b|-fass\b|bierfass|biervat/.test(t)) r.pack = 'fass';
    else if (/\bka\.|kasten\b|\bkiste\b|\bkrat\b/.test(t)) r.pack = 'kiste';
    else if (n1 >= 10) { if (!schnaps) r.pack = /mehrweg/.test(t) || !/einweg|dose|blik|tray/.test(t) && !einweg && (hat('Bier') || hat('Wasser')) && (!v || v >= .3) ? 'kiste' : v && v < .25 ? '' : 'palette'; }
    else if (n1 >= 4) { if (!schnaps) r.pack = 'traeger'; }
    else if (n1 === 1 && !hat('Bier')) { const g = Math.max(0, ...[...t.matchAll(new RegExp(VOL, 'g'))].map(m => liter(m[1], m[2]))); if (g >= (schnaps ? 1 : 1.5) && g <= 5) r.pack = 'gross'; }
    return r;
  }
  // „große Flasche“, „6er Träger“, „Kiste“, „Fass“ in Suche und Lieblingsliste
  const PACKWORT = [['kiste', KISTE], ['traeger', /^(6er|4er|trager|sechser|sechserpack|sechsertrager|sixpack|sixpacks|\d?pack)$/], ['palette', /^(palette|paletten|dosenpalette|tray)$/], ['fass', /^(fass|fasschen|partyfass)$/], ['gross', /^(gross|grosse|grosses|grosser|grossflasche|literflasche)$/]];
  function packwunsch(ws) { const p = PACKWORT.find(([, x]) => ws.some(w => x.test(w))); return p ? { pack: p[0], rest: ws.filter(w => !p[1].test(w)) } : { pack: '', rest: ws }; }
  const SORTWORT = { bier: 'Bier', cola: 'Cola', limo: 'Limo', limonade: 'Limo', wasser: 'Wasser', mineralwasser: 'Wasser', saft: 'Saft & Schorle', schorle: 'Saft & Schorle', whisky: 'Whisky', whiskey: 'Whisky', gin: 'Gin', rum: 'Rum', wodka: 'Wodka', vodka: 'Wodka', likor: 'Likör & Korn', korn: 'Likör & Korn', wein: 'Wein & Sekt', sekt: 'Wein & Sekt' };
  const alsSorte = (x, a) => !!SORTWORT[x] && getraenk(a).sorten.includes(SORTWORT[x]);
  function fastGleich(a, b) {
    // Ein Tippfehler: ein Zeichen anders, zu viel, zu wenig oder zwei vertauscht
    if (a === b) return true; if (Math.abs(a.length - b.length) > 1 || Math.max(a.length, b.length) < 7 || a[0] !== b[0]) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  // genau: gleiches Wort, auch zusammengeschrieben („Coca Cola“) oder mit s am Ende
  const genau = (x, ws) => ws.some((y, i) => y === x || y + 's' === x || x + 's' === y || i + 1 < ws.length && y + ws[i + 1] === x);
  // im Namen zusätzlich Tippfehler und Zusammensetzungen („Markenbutter“, „Krombacherpils“); „Milka“ trifft nicht „Milkana“
  const imNamen = (x, ws) => genau(x, ws) || ws.some(y => x.length >= 5 && y.endsWith(x) || x.length >= 7 && y.startsWith(x) || y.length >= 5 && fastGleich(x, y) && !y.startsWith(x));
  const trifft = (x, ws) => imNamen(x, ws) || ws.some(y => x.length >= 3 && y.startsWith(x) || x.length >= 5 && y.includes(x));
  function lesen(eingabe) {
    const alle = worte(eingabe), { pack, rest: ohne } = packwunsch(alle), rest = ohne.filter(x => !FUELL.has(x)), marke = rest.filter(x => !ART.has(x));
    return { pack, kiste: pack === 'kiste', muss: marke.length && marke.join() !== 'kinder' ? marke : rest };   // „Kinder“ allein träfe auch Stiefel
  }
  function passt(liebling, a) {
    const { pack, muss } = lesen(liebling); if (!muss.length) return false;
    const n = worte(a.n), alle = worte([a.n, a.b].join(' '));
    // „Hohes C, versch. Sorten“ gilt auch für „Hohes C Milder Multi“, solange im Namen keine andere Sorte steht
    const m = /versch\S*\s+(sorten|säfte|geschmack)|div\S*\s+sorten|\bsorten\b/i.test(`${a.n} ${a.b || ''}`) && w.Vorschlag?.marke(muss.join(' '));
    if (m && m.sorte.length && m.marke.every(x => genau(x, n)) && n.every(x => m.marke.includes(x) || m.sorte.includes(x) || ART.has(x) || FUELL.has(x) || ALLGEMEIN.has(x)) && (!pack || getraenk(a).pack === pack)) return true;
    return muss.every(x => imNamen(x, n) || genau(x, alle) || alsSorte(x, a)) && muss.some(x => imNamen(x, n) || alsSorte(x, a)) && (!pack || getraenk(a).pack === pack);
  }
  /** Freie Suche: jedes Wort muss vorkommen, auch in Kette und Warengruppe. */
  function sucht(eingabe, a, kette) {
    const ws = worte([a.n, a.b, a.e, a.g, kette].join(' ')), { pack, rest } = packwunsch(worte(eingabe)), frage = rest.filter(x => !FUELL.has(x)), ja = l => l.every(x => trifft(x, ws) || alsSorte(x, a));
    return pack && getraenk(a).pack === pack && ja(frage) || (!pack || pack === 'gross' || pack === 'traeger') && ja(worte(eingabe).filter(x => !FUELL.has(x)));
  }
  w.Passen = { flach, worte, getraenk, SORTEN: [...SORTEN.map(x => x[0]), 'Fertig gemischt'], lesen, passt, sucht };
})(typeof window === 'undefined' ? globalThis : window);
