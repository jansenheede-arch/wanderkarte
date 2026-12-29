// Vorschläge beim Eintippen einer Lieblingsmarke: bekannte Marken, Lebensmittel und Artikel aus den laufenden Angeboten. Test: build/passen.test.mjs
(function (w) {
  const teile = s => s.split('|');
  // Bei Getränken gibt es zusätzlich „Kiste …“ und „6er-Träger …“
  const BIER = teile("Beck's|Krombacher|Veltins|Jever|Warsteiner|Bitburger|König Pilsener|Radeberger|Hasseröder|Holsten|Astra|Flensburger|Haake-Beck|Oettinger|Paulaner|Erdinger|Franziskaner|Augustiner|Corona|Desperados|Heineken|Grolsch|Mönchshof|Störtebeker|Rothaus|Tegernseer|Budweiser|Pilsner Urquell|Diebels|Früh Kölsch|Gaffel Kölsch|Schöfferhofer|Benediktiner|Allgäuer Büble|Köstritzer|Licher|Herforder|Duckstein|Vitamalz|Malzbier|Radler|Pils|Weizenbier|Bier alkoholfrei|Bier");
  const SOFT = teile('Coca-Cola|Coca-Cola Zero|Pepsi|Fanta|Sprite|Mezzo Mix|Spezi|Sinalco|Afri Cola|Fritz-Kola|Bionade|Schweppes|Vilsa|Gerolsteiner|Volvic|Vittel|Apollinaris|Adelholzener|Fachingen|Mineralwasser|Wasser|Apfelschorle|Limo|Cola');
  const SCHNAPS = teile("Jack Daniel's|Jim Beam|Johnnie Walker|Ballantine's|Chivas Regal|Tullamore Dew|Jameson|Four Roses|Southern Comfort|Bacardi|Havana Club|Captain Morgan|Absolut Vodka|Gorbatschow|Smirnoff|Three Sixty Vodka|Bombay Sapphire|Gordon's Gin|Tanqueray|Jägermeister|Ramazzotti|Baileys|Berentzen|Ouzo 12|Whisky|Wodka|Gin|Rum|Korn");
  const REST = teile("Aperol|Campari|Rotkäppchen Sekt|Mumm Sekt|Freixenet|Prosecco|Rotwein|Weißwein|Red Bull|Monster Energy|Rockstar|Capri-Sun|Hohes C|Granini|Punica|Eistee|Lipton Eistee|Volvic Touch|Orangensaft|Apfelsaft" +
    "|Nutella|Milka|Ritter Sport|Lindt|Kinder Riegel|Kinder Bueno|Kinder Schokolade|Kinder Pingui|Milchschnitte|Duplo|Hanuta|Ferrero Rocher|Raffaello|Mon Chéri|Toffifee|Merci|Snickers|Mars|Twix|Bounty|KitKat|M&M's|Haribo|Katjes|Oreo|Leibniz|Prinzenrolle|Bahlsen|After Eight|Celebrations|Lorenz|Chio Chips|Funny-frisch|Pringles|Pom-Bär|Salzstangen|Erdnüsse|Schokolade|Kekse|Chips" +
    '|Jacobs Kaffee|Dallmayr Prodomo|Melitta|Tchibo Kaffee|Lavazza|Eduscho|Senseo|Tassimo|Dolce Gusto|Nescafé|Cappuccino|Kaffeebohnen|Kaffee|Teekanne|Meßmer Tee|Bünting Tee|Kaba|Nesquik' +
    '|Butter|Kerrygold|Meggle|Lurpak|Rama|Lätta|Margarine|Weihenstephan|Müller Milchreis|Müllermilch|Milch|H-Milch|Hafermilch|Alpro|Oatly|Ehrmann|Almighurt|Zott|Danone|Activia|Actimel|Fruchtzwerge|Skyr|Quark|Joghurt|Sahne|Schmand|Philadelphia|Exquisa|Bresso|Leerdammer|Gouda|Emmentaler|Mozzarella|Feta|Camembert|Géramont|Babybel|Milram|Eier' +
    '|Hackfleisch|Bratwurst|Nürnberger Rostbratwurst|Schnitzel|Nackensteaks|Rumpsteak|Rinderfilet|Schweinefilet|Hähnchenbrust|Hähnchenschenkel|Kasseler|Gulasch|Rouladen|Salami|Kochschinken|Bacon|Leberwurst|Mettenden|Grünkohl|Rügenwalder Mühle|Wiesenhof|Gutfried|Herta|Meica|Lachs|Räucherlachs|Matjes|Fischstäbchen|Iglo|Garnelen|Thunfisch' +
    '|Wagner Pizza|Dr. Oetker Ristorante|Ofenfrische Pizza|McCain Pommes|Pommes|Rahmspinat|Langnese|Magnum|Cornetto|Ben & Jerry’s|Mövenpick Eis|Häagen-Dazs|Coppenrath & Wiese|Brötchen|Golden Toast|Toastbrot|Lieken|Harry Brot|Wasa|Barilla|Nudeln|Spaghetti|Reis|Uncle Ben’s|Mehl|Zucker|Miracoli|Knorr|Maggi|Heinz Ketchup|Hela Gewürzketchup|Ketchup|Mayonnaise|Miracel Whip|Thomy|Senf|Olivenöl|Rapsöl|Sonnenblumenöl|Bonduelle|Kühne|Hengstenberg|Gewürzgurken|Pfanni|Kellogg’s|Müsli|Haferflocken|Honig|Marmelade|Zentis' +
    '|Kartoffeln|Tomaten|Gurken|Paprika|Zwiebeln|Möhren|Salat|Spargel|Erdbeeren|Heidelbeeren|Himbeeren|Trauben|Äpfel|Bananen|Orangen|Mandarinen|Zitronen|Ananas|Avocado|Champignons' +
    '|Persil|Ariel|Lenor|Coral|Vernel|Spee|Weißer Riese|Somat|Finish|Fairy|Pril|Frosch|Domestos|Hakle|Zewa|Toilettenpapier|Küchenrolle|Taschentücher|Waschmittel|Spülmittel|Pampers|Hipp|Nivea|Dove|Axe|Duschdas|Colgate|Elmex|Head & Shoulders|Shampoo|Duschgel|Whiskas|Felix|Sheba|Pedigree|Katzenfutter|Hundefutter');
  const KURZ = new Map(); // je Eintrag die vergleichbare Schreibweise merken
  const form = s => { let f = KURZ.get(s); if (!f) { const ws = w.Passen.worte(s); KURZ.set(s, f = { ws, eng: ws.join('') }); } return f; };
  // Kurzer Name aus einem Angebotstitel: „3er-Pack Beck’s Pils (Mehrweg)“ → „Beck’s Pils“
  function kurzname(n) {
    const s = String(n).replace(/\(.*?\)|»|«|®|™/g, ' ').replace(/^\s*(\d+er[- ]?pack|\d+ ?x [\d.,]+[- ]?\S*)\s+/i, '').split(/ (?:oder|und|mit|vom|von|aus|in|je|versch\.?)(?: |$)|[,;:]|\s\/|\/\s|\d/)[0].replace(/\b(PET|EINWEG|MEHRWEG|Dose|XXL)\b/gi, ' ').replace(/[\s\-–&]+$/, '').replace(/\s+/g, ' ').trim();
    return s.length >= 3 && s.length <= 34 && s.split(' ').length <= 4 ? s : '';
  }
  const PACK = [['Kiste', /^(k|ki|kis|kist|kiste|kasten)$/, [...BIER, ...SOFT], ['Bier', 'Cola', 'Wasser', "Beck's", 'Krombacher', 'Veltins', 'Coca-Cola']], ['6er-Träger', /^(6|6er|sechser|sixpack)$/, [...BIER, ...SOFT], ['Bier', 'Cola', 'Wasser', "Beck's"]], ['Große Flasche', /^(gro|gros|gross|grosse|grosser)$/, [...SCHNAPS, ...SOFT], ['Whisky', 'Rum', 'Cola', "Jack Daniel's", 'Jim Beam', 'Jägermeister']]];
  const MARKEN = w.Sorten || [], SORTIERT = [...REST, ...BIER, ...SOFT, ...SCHNAPS, ...MARKEN.map(x => x[0]).filter(x => x !== 'Kinder'), ...MARKEN.flatMap(([m, l]) => l.map(s => `${m} ${s}`))], doppelt = new Set();
  const ALLE = SORTIERT.filter(x => { const k = w.Passen.flach(x); return !doppelt.has(k) && doppelt.add(k); });
  /** Zerlegt „Hohes C Milder Multi“ in Marke [hohes, c] und Sorte [milder, multi]; ohne bekannte Marke null */
  function marke(eingabe) {
    const ws = w.Passen.worte(eingabe); let best = null;
    for (const [m] of MARKEN) { const k = form(m).ws; if (k.every((y, i) => ws[i] === y) && (!best || k.length > best.length)) best = k; }
    return best && { marke: best, sorte: ws.slice(best.length) };
  }
  let namenZu = null, namen = [];
  /** Bis zu zehn Vorschläge; Wortanfang des Namens zuerst, dann spätere Wörter. */
  function finde(eingabe, angebote = [], schon = []) {
    const { worte, flach } = w.Passen, ws = worte(eingabe); if (!ws.length) return [];
    if (namenZu !== angebote) { const da = new Set(ALLE.map(x => form(x).eng)); namen = []; for (const a of angebote) { const k = kurzname(a.n), f = k && form(k).eng; if (f && !da.has(f)) { da.add(f); namen.push(k); } } namenZu = angebote; }
    const rang = (x, frage) => { const f = form(x), eng = frage.join(''); return f.eng.startsWith(eng) ? 0 : frage.every((q, i) => f.ws.some(y => i < frage.length - 1 ? y === q || y.startsWith(q) : y.startsWith(q))) ? 1 : 9; };
    const suche = (liste, frage) => liste.map(x => [rang(x, frage), x]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    let aus = [];
    const p = PACK.find(x => x[1].test(ws[0])), rest = ws[1] === 'trager' || ws[1] === 'flasche' ? ws.slice(2) : ws.slice(1);
    if (p) aus = (rest.length ? suche(p[2], rest) : p[3]).map(x => `${p[0]} ${x}`);
    if (!p || !rest.length) {
      const marken = suche(ALLE, ws), kisten = marken.filter(x => BIER.includes(x) || SOFT.includes(x)).slice(0, 2).map(x => 'Kiste ' + x), viel = suche(namen, ws);
      aus = p ? [...aus.slice(0, 5), ...marken, ...viel] : [...marken.slice(0, 5), ...kisten, ...viel, ...marken.slice(5)];
    }
    const weg = new Set([...schon.map(flach)]);
    return aus.filter(x => !weg.has(flach(x)) && weg.add(flach(x))).slice(0, 10);
  }
  w.Vorschlag = { finde, kurzname, marke };
})(typeof window === 'undefined' ? globalThis : window);
