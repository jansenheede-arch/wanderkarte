// Leser je Handelskette: aus Seitentext oder JSON werden Angebote {n, b, p, alt, e, von, bis, g, url}. Reine Funktionen, siehe lesen.test.mjs.
export const zahl = s => { const m = String(s ?? '').replace(/\s/g, '').match(/(\d{1,4}(?:\.\d{3})*|\d+)(?:[.,](\d{1,2}))?/); return m ? +(m[1].replace(/\./g, '') + '.' + (m[2] || '0')) : 0; };
export const rein = s => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/&quot;|&#34;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&euro;/g, '€').replace(/\s+/g, ' ').trim();
const komma = n => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Warengruppe aus Name und Beschreibung; die erste passende Regel gewinnt
const GRUPPEN = [
  ['Tierbedarf', /katzen|hunde(?!rt)|tierfutter|whiskas|felix |pedigree|sheba|katten|honden(?!rt)|vogelfutter/i],
  ['Drogerie & Haushalt', /shampoo|duschgel|wasch(mittel|pulver|gel)|spül|zahn(pasta|creme|bürste)|deo\b|windel|toilettenpapier|küchenrolle|küchentücher|reiniger|weichspüler|taschentücher|creme(?=.*haut)|haarspray|luiers|wasmiddel|tandpasta|wc-|toiletpapier|afwas|persil|ariel|lenor|pampers|nivea|parfum|make-?up|mascara|vitamin|rasier/i],
  ['Bier, Wein & Spirituosen', /\bbier|\bpils|pilsener|weizen(?!mehl)|radler|\bwein|rotwein|weißwein|\bsekt|prosecco|champagner|wodka|vodka|whisk|\brum\b|\bgin\b|likör|korn\b|jägermeister|aperol|\bwijn|krombacher|veltins|beck.?s|jever|warsteiner|heineken|grolsch|bitburger|spritz/i],
  ['Getränke', /wasser(?!melone)|cola|limonade|saft\b|fanta|sprite|pepsi|eistee|energy|getränk|kaffee|koffie|espresso|\btee\b|\bthee|frisdrank|sinaasappelsap|schorle|nektar|red bull|cappuccino/i],
  ['Süßes & Knabbern', /schoko|chocola|nutella|nuss-nougat|gummi|haribo|milka|kekse?|chips|praline|bonbon|eis\b|snack|koek|riegel|cracker|lakritz|ritter sport|lebkuchen|waffel|erdnüsse|nüsse|flips/i],
  ['Fleisch, Wurst & Fisch', /fleisch|hack|schnitzel|steak|wurst|schinken|salami|hähnchen|pute|rind|schwein|filet|lachs|fisch|garnele|forelle|gehakt|kip|worst|\bham\b|zalm|speck|braten|gyros|bacon|gulasch|roulade|bratwürst|\bvis/i],
  ['Obst & Gemüse', /äpfel|apfel|birne|banane|traube|beere|orange|mandarine|clementine|zitrone|kiwi|mango|melone|avocado|tomate|gurke|paprika|salat|kartoffel|zwiebel|möhre|karotte|brokkoli|kohl|champignon|spargel|zucchini|lauch|ingwer|appel|tomaat|sla\b|aardappel|druiven/i],
  ['Milch, Käse & Eier', /milch|joghurt|quark|käse|butter|sahne|\beier|skyr|gouda|mozzarella|frischkäse|melk|kaas|yoghurt|boter|margarine|pudding|camembert|feta/i],
  ['Tiefkühl & Fertiges', /pizza|tiefkühl|pommes|baguette|lasagne|frites|suppe|fertig/i],
  ['Vorrat & Brot', /nudel|pasta|reis|mehl|zucker|öl\b|sauce|soße|ketchup|senf|brot|brötchen|toast|müsli|konfitüre|marmelade|honig|konserve|essig|gewürz|mayonnaise|spaghetti|brood|rijst|croissant/i],
];
export const gruppe = (n, b = '') => GRUPPEN.find(([, r]) => r.test(n))?.[0] || GRUPPEN.find(([, r]) => r.test(b))?.[0] || 'Sonstiges';
/** Ein Angebot prüfen und einheitlich machen; Unbrauchbares ergibt null. */
export function angebot({ n, b, p, alt, e, von, bis, url, app, g }) {
  n = rein(n).slice(0, 110); b = rein(b).slice(0, 220); p = Math.round(+p * 100) / 100; alt = Math.round(+alt * 100) / 100;
  if (n.length < 3 || !/[a-zäöü]{2}/i.test(n) || !(p > .04 && p < 3000)) return null;
  return { n, ...(b && b !== n ? { b } : {}), p, ...(alt > p && alt < p * 6 ? { alt } : {}), ...(e ? { e: rein(e).slice(0, 60) } : {}), ...(von ? { von } : {}), ...(bis ? { bis } : {}), ...(url ? { url } : {}), ...(app ? { app: true } : {}), g: g || gruppe(n, b) };
}
const laut = s => s && s === s.toUpperCase() && s.length > 4 ? s.toLowerCase().replace(/(^|[\s\-/&.'’])([a-zäöü])/g, (m, a, c) => a + c.toUpperCase()) : s || '';

/** ALDI Nord und Niederlande: eingebettete Daten der Angebotsseite */
export function aldi(html, basis) {
  const m = html.match(/__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/); if (!m) return [];
  const roh = JSON.parse(m[1]).props?.pageProps?.apiData; if (!roh) return [];
  const aus = [];
  for (const [, x] of typeof roh === 'string' ? JSON.parse(roh) : roh) for (const a of Object.values(x?.res?.algoliaDataMap || {})) {
    const c = a.currentPrice || {}, z = a.promotionPrices?.[0] || {}, gp = c.basePrice?.[0];
    const marke = laut(a.brandName), name = marke && !a.name?.toLowerCase().includes(marke.toLowerCase()) ? marke + ' ' + a.name : a.name;
    aus.push(angebot({ n: name, b: [a.salesUnit, a.shortDescription].filter(Boolean).join(', ') + (a.depositValue ? `, zzgl. ${komma(a.depositValue)} € Pfand` : ''), p: c.priceValue ?? z.priceValue, alt: c.strikePrice?.strikePriceValue, e: gp?.basePriceValue ? `1 ${gp.basePriceScale} = ${komma(gp.basePriceValue)} €` : '', von: z.validFromLocalDate, bis: z.validUntilLocalDate, url: a.productSlug && basis ? basis + a.productSlug + '.html' : '' }));
  }
  return aus.filter(Boolean);
}
/** Combi-Onlineshop: Produktkacheln, nur Artikel mit gestrichenem Preis */
export function combi(html) {
  const aus = [];
  for (const k of html.split(/<li\s+class="product-card[\s"]/).slice(1)) {
    const f = r => rein(k.match(r)?.[1]), alt = f(/product-card__price--old[^>]*>([\s\S]*?)<\/del>/); if (!alt) continue;
    const gp = f(/product-card__bulk-price[^>]*>([\s\S]*?)<\/div>/).replace(/^([\d.,]+)\s*€\/(.*)$/, '$2 = $1 €');
    aus.push(angebot({ n: f(/product-card__name__link[^>]*>([\s\S]*?)<\/a>/), b: f(/product-card__weight[^>]*>([\s\S]*?)<\/small>/), p: zahl(f(/product-card__price--current[^>]*>([\s\S]*?)<\/div>/)), alt: zahl(alt), e: gp, url: 'https://www.combi.de' + (k.match(/href="(\/[^"]+\.html)"/)?.[1] || '') }));
  }
  return aus.filter(Boolean);
}
export const combiGruppen = html => [...new Set([...html.matchAll(/href="(\/[a-z0-9_.,-]+_2[12]\d{7}\.html)"/g)].map(m => m[1]))];
