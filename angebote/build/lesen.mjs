// Leser je Handelskette: aus Seitentext oder JSON werden Angebote {n, b, p, alt, e, von, bis, g, url}. Reine Funktionen, siehe lesen.test.mjs.
export const zahl = s => { const m = String(s ?? '').replace(/\s/g, '').match(/(\d{1,4}(?:\.\d{3})*|\d+)(?:[.,](\d{1,2}))?/); return m ? +(m[1].replace(/\./g, '') + '.' + (m[2] || '0')) : 0; };
export const rein = s => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;|\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/&quot;|&#34;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&euro;/g, '€').replace(/\s+/g, ' ').trim();
const komma = n => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Warengruppe aus Name und Beschreibung; die erste passende Regel gewinnt
const GRUPPEN = [
  ['Tierbedarf', /katzen|hunde(?!rt)|tierfutter|whiskas|felix |pedigree|sheba|katten|honden(?!rt)|vogelfutter/i],
  ['Drogerie & Haushalt', /shampoo|duschgel|wasch(mittel|pulver|gel)|spül|zahn(pasta|creme|bürste)|deo\b|windel|toilettenpapier|küchenrolle|küchentücher|reiniger|weichspüler|taschentücher|creme(?=.*haut)|haarspray|luiers|wasmiddel|tandpasta|wc-|toiletpapier|afwas|persil|ariel|lenor|pampers|nivea|parfum|make-?up|mascara|vitamin|rasier/i],
  ['Bier, Wein & Spirituosen', /\bbier|\bpils|pilsener|weizen(?!mehl)|radler|\bwein|rotwein|weißwein|\bsekt|prosecco|champagner|wodka|vodka|whisk|\brum\b|\bgin\b|likör|korn\b|jägermeister|aperol|\bwijn|krombacher|veltins|beck.?s|jever|warsteiner|heineken|grolsch|bitburger|spritz/i],
  ['Getränke', /wasser(?!melone)|(?<![a-zäöü])cola|limonade|saft\b|fanta|sprite|pepsi|eistee|energy|getränk|kaffee|koffie|espresso|\btee\b|\bthee|frisdrank|sinaasappelsap|schorle|nektar|red bull|cappuccino/i],
  ['Süßes & Knabbern', /schoko|chocola|nutella|nuss-nougat|gummi|haribo|milka|kekse?|chips|praline|bonbon|eis\b|snack|koek|riegel|cracker|lakritz|ritter sport|lebkuchen|waffel|erdnüsse|nüsse|flips/i],
  ['Fleisch, Wurst & Fisch', /fleisch|hack|schnitzel|steak|wurst|schinken|salami|hähnchen|pute|rind|schwein|filet|lachs|fisch|garnele|forelle|gehakt|kip|worst|\bham\b|zalm|speck|braten|gyros|bacon|gulasch|roulade|bratwürst|\bvis/i],
  ['Obst & Gemüse', /äpfel|apfel|birne|banane|traube|beere|orange|mandarine|clementine|zitrone|kiwi|mango|melone|avocado|tomate|gurke|paprika|salat|kartoffel|zwiebel|möhre|karotte|brokkoli|kohl|champignon|spargel|zucchini|lauch|ingwer|appel|tomaat|sla\b|aardappel|druiven/i],
  ['Milch, Käse & Eier', /milch|joghurt|quark|käse|butter|sahne|\beier|skyr|gouda|mozzarella|frischkäse|melk|kaas|yoghurt|boter|margarine|pudding|camembert|feta/i],
  ['Tiefkühl & Fertiges', /pizza|tiefkühl|pommes|baguette|lasagne|frites|suppe|fertig/i],
  ['Vorrat & Brot', /nudel|pasta|reis|mehl|zucker|öl\b|sauce|soße|ketchup|senf|brot|brötchen|toast|müsli|konfitüre|marmelade|honig|konserve|essig|gewürz|mayonnaise|spaghetti|brood|rijst|croissant/i],
];
export const gruppe = (n, b = '') => GRUPPEN.find(([, r]) => r.test(n))?.[0] || GRUPPEN.find(([, r]) => r.test(b))?.[0] || 'Sonstiges';
/** Ein Angebot prüfen und einheitlich machen; Unbrauchbares ergibt null. */
export function angebot({ n, b, p, alt, e, von, bis, url, app, r, g }) {
  n = rein(n).replace(/^(\S.{2,30}?)\s+\1(?=\s|$)/i, '$1').slice(0, 110); b = rein(b).slice(0, 220); r = rein(r).slice(0, 60); p = Math.round(+p * 100) / 100 || 0; alt = Math.round(+alt * 100) / 100;
  if (n.length < 3 || !/[a-zäöü]{2}/i.test(n) || !(p > .04 && p < 3000) && !r) return null;
  return { n, ...(b && b !== n ? { b } : {}), ...(p ? { p } : {}), ...(r ? { r } : {}), ...(p && alt > p && alt < p * 6 ? { alt } : {}), ...(e ? { e: rein(e).slice(0, 60) } : {}), ...(von ? { von } : {}), ...(bis ? { bis } : {}), ...(url ? { url } : {}), ...(app ? { app: true } : {}), g: g || gruppe(n, b) };
}
const laut = s => s && s === s.toUpperCase() && s.length > 4 ? s.toLowerCase().replace(/(^|[\s\-/&.])([a-zäöü])/g, (m, a, c) => a + c.toUpperCase()) : s || '';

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
// Niederländische Aktionen auf Deutsch
export const aktion = s => { const k = x => x.trim().toLowerCase(); let m; const t = rein(s); if ((m = k(t).match(/^(\d+) voor$/))) return `${m[1]} zum Aktionspreis`; if ((m = k(t).match(/^(\d+) voor €? ?([\d.,]+)/))) return `${m[1]} für ${komma(zahl(m[2]))} €`; if ((m = k(t).match(/(\d+) ?\+ ?(\d+) ?gratis/))) return `${m[1]} + ${m[2]} gratis`; if (/2e halve prijs/i.test(t)) return '2. zum halben Preis'; if (/2e gratis/i.test(t)) return '2. gratis'; if ((m = k(t).match(/(\d+) ?% ?korting/))) return `${m[1]} % Rabatt`; if ((m = k(t).match(/([\d.,]+) korting/))) return `${komma(zahl(m[1]))} € Rabatt`; return t.toLowerCase().replace('gratis', 'gratis').replace('korting', 'Rabatt').replace('halve prijs', 'halber Preis'); };
const datum = s => { if (!s) return ''; if (/^\d{4}-\d\d-\d\d(T00:00:00)?$/.test(s)) return s.slice(0, 10); const d = new Date(s); return isNaN(d) ? '' : d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }); };

/** Kaufland: Daten der Übersicht; Kundenkartenpreise zusätzlich als eigenes Angebot */
export function kaufland(html) {
  const i = html.indexOf('{"component":"OfferTemplate"'); if (i < 0) return [];
  const o = []; (function w(x) { if (!x || typeof x !== 'object') return; if (x.offerId && x.title !== undefined) return void o.push(x); for (const k in x) w(x[k]); })(ausschnitt(html, i));
  const da = new Set(), aus = [];
  for (const x of o) {
    if (da.has(x.offerId)) continue; da.add(x.offerId);
    const g = s => rein(s).replace(/^\(|\)?\*?$/g, '').replace(/(\d)\.(\d\d)/, '$1,$2') + (s ? ' €' : ''), t = { n: [laut(rein(x.title)), rein(x.subtitle)].filter(Boolean).join(' '), b: [rein(x.unit).replace(/^je$/, ''), rein(x.detailDescription)].filter(Boolean).join(', '), von: x.salesFrom, bis: x.salesTo, url: 'https://filiale.kaufland.de/angebote/uebersicht.html' };
    aus.push(angebot({ ...t, p: x.price, alt: zahl(x.formattedOldPrice), e: g(x.formattedBasePrice || x.basePrice) }));
    if (x.loyaltyFormattedPrice && zahl(x.loyaltyFormattedPrice) < x.price) aus.push(angebot({ ...t, p: zahl(x.loyaltyFormattedPrice), alt: zahl(x.loyaltyFormattedOldPrice), e: g(x.loyaltyFormattedBasePrice), app: true }));
  }
  return aus.filter(Boolean);
}
/** Schneidet ab Stelle i genau ein JSON-Objekt aus einem Text */
export function ausschnitt(s, i) {
  let tiefe = 0, text = false;
  for (let j = i; j < s.length; j++) { const c = s[j]; if (text) { if (c === '\\') j++; else if (c === '"') text = false; } else if (c === '"') text = true; else if (c === '{') tiefe++; else if (c === '}' && !--tiefe) return JSON.parse(s.slice(i, j + 1)); }
  return null;
}
/** Nuxt legt Daten als Liste mit Verweisen ab; hier wieder zusammensetzen */
export function nuxt(html) {
  const m = html.match(/__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/); if (!m) return null;
  const a = JSON.parse(m[1]), da = new Map();
  return (function r(i) {
    if (typeof i !== 'number' || i < 0) return null; if (da.has(i)) return da.get(i);
    const v = a[i]; if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) { if (typeof v[0] === 'string') return v.length > 1 && typeof v[1] === 'number' ? r(v[1]) : null; const o = []; da.set(i, o); for (const x of v) o.push(r(x)); return o; }
    const o = {}; da.set(i, o); for (const k in v) o[k] = r(v[k]); return o;
  })(0);
}
const sammle = (wurzel, passt) => { const aus = [], da = new Set(); (function w(x) { if (!x || typeof x !== 'object' || da.has(x)) return; da.add(x); if (passt(x)) aus.push(x); for (const k in x) w(x[k]); })(wurzel); return aus; };
export function jumbo(html) {
  const da = new Set();
  return sammle(nuxt(html), x => x.id && x.title && Array.isArray(x.tags) && x.start?.iso).filter(x => x.active !== false && !x.hidden && !da.has(x.id) && da.add(x.id)).map(x => {
    const tag = x.tags.find(t => t && !t.inverse)?.text || '', fest = tag.match(/^voor\s+([\d.,]+)/i), online = x.tags.some(t => /alleen online/i.test(t?.text || ''));
    return tag && !/\?$/.test(x.title) ? angebot({ n: x.title, b: [x.subtitle, online ? 'nur online' : ''].filter(Boolean).join(', '), p: fest ? zahl(fest[1]) : 0, r: fest ? '' : aktion(tag), von: datum(x.start.iso), bis: datum(x.end?.iso), url: x.url ? 'https://www.jumbo.com' + x.url : '' }) : null;
  }).filter(Boolean);
}
export function poiesz(html) {
  const da = new Set();
  return sammle(nuxt(html), x => x.id && x.title && x.validFrom && x.price && 'offerFrom' in x.price).filter(x => !da.has(x.id) && da.add(x.id)).map(x => {
    const z = x.price, eins = z.offerFrom === z.offerTo && z.regularFrom === z.regularTo, marke = x.products?.[0]?.brand;
    const r = x.mechanism && /\+|halve|gratis|korting|voor/i.test(x.mechanism.line1 + x.mechanism.line2) ? aktion([x.mechanism.line1, x.mechanism.line2].filter(Boolean).join(' ')) : '';
    return angebot({ n: marke && !x.title.toLowerCase().includes(marke.toLowerCase()) && x.products.every(p => p.brand === marke) ? laut(marke) + ' ' + x.title : x.title, b: [x.subtitle, x.packaging].filter(Boolean).join(', '), p: eins ? z.offerFrom : 0, alt: z.regularFrom, r: r || (eins ? '' : z.offerFrom ? `ab ${komma(z.offerFrom)} €` : ''), von: datum(x.validFrom), bis: datum(x.validUntil), url: 'https://webwinkel.poiesz-supermarkten.nl/aanbiedingen/' + x.id });
  }).filter(Boolean);
}
export function plus(json) {
  const da = new Set();
  return sammle(json, x => 'NewPrice' in x && (x.ProductName || x.Brand)).filter(x => { const k = x.Slug || x.ProductName; return !da.has(k) && da.add(k); }).map(x => {
    const stumpf = /(^| )(van|en|of|met|de|het)$/i.test([x.Brand, x.ProductName].filter(Boolean).join(' ').trim()) && !/^\d/.test(x.Slug || '0') ? x.Slug.replace(/-\d+$/, '').replace(/-/g, ' ').replace(/^uit de keuken van /, '').replace(/^plus /, 'PLUS ') : '', n = stumpf || [x.Brand, x.ProductName].filter(Boolean).join(' '), doppelt = x.Brand && (x.ProductName || '').toLowerCase().includes(x.Brand.toLowerCase()), r = x.DisplayInfo_Label;
    return angebot({ n: doppelt ? x.ProductName : n, b: [x.Subtitle, x.PromotionPackage].filter(Boolean).join(', '), p: x.NewPrice, alt: Math.max(+x.PriceOriginal || 0, +x.PriceOriginal_Lowest || 0), r: r ? aktion(r) : '', von: x.StartDate, bis: x.EndDate, url: 'https://www.plus.nl/' + (x.IsProduct ? 'product/' : 'aanbiedingen/') + x.Slug });
  }).filter(Boolean);
}
export function lidlNl(html) {
  return [...html.matchAll(/data-grid-data="([^"]*)"/g)].map(m => {
    let x; try { x = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')); } catch { return null; }
    const c = Object.values(x.regionsPrices || {})[0]?.currentPrice || x.price; if (!c?.price || c.endDate > '2100') return null;   // ohne Ende: normaler Preis
    return angebot({ n: x.fullTitle || x.title, b: c.packaging?.text, p: c.price, alt: c.oldPrice, e: c.basePrice?.text, von: datum(c.startDate), bis: datum(c.endDate), url: x.canonicalUrl ? 'https://www.lidl.nl' + x.canonicalUrl : '' });
  }).filter(Boolean);
}

/** Lidl-Prospekt: Artikel mit eigener Seite im Onlineshop */
export const lidlShop = f => Object.values(f.products || {}).map(x => angebot({ n: x.title, p: x.price, von: f.offerStartDate?.slice(0, 10), bis: f.offerEndDate?.slice(0, 10), url: x.url?.split('?')[0] })).filter(Boolean);
/** Lidl-Prospekt als PDF (pdftotext -bbox-layout). Ein Preis zählt nur, wenn Menge mal Grundpreis ihn bestätigt. */
export function lidlPdf(xml, f) {
  const aus = [], z = s => +s.replace(',', '.');
  for (const seite of xml.split('<page ').slice(1)) {
    const bl = [...seite.matchAll(/<block xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([\s\S]*?)<\/block>/g)].map(m => ({ x: +m[1], y: +m[2], x2: +m[3], y2: +m[4], l: [...m[5].matchAll(/<line[^>]*>([\s\S]*?)<\/line>/g)].map(q => { const w = [...q[1].matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)/g)].map(v => ({ x: +v[1], y: +v[2], x2: +v[3], h: v[4] - v[2], t: rein(v[5]) })); return { t: w.map(v => v.t).join(' '), h: Math.max(...w.map(v => v.h)), x: w[0]?.x, y: w[0]?.y, y2: w[0] ? w[0].y + w[0].h : 0, x2: Math.max(...w.map(v => v.x2)), w }; }) }));
    const preise = bl.flatMap(b => b.l.flatMap(l => l.w.filter(w => /^\d{1,3}[.,]\d\d\*$/.test(w.t)).map(w => ({ ...w, p: z(w.t.slice(0, -1)) }))));
    const alte = bl.flatMap(b => b.l.flatMap(l => l.w.filter(w => /^\d{1,3}[.,]\d\d$/.test(w.t) && !/=/.test(l.t)).map(w => ({ ...w, p: z(w.t) }))));
    const plus = bl.flatMap(b => b.l.filter(l => /Lidl Plus/.test(l.t)).map(l => l.w[0]));
    const nah = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.2);
    for (const b of bl) {
      const text = b.l.map(l => l.t).join(' '), gp = text.match(/1 (kg|l|L) ?= ?(\d+[.,]\d\d)/); if (!gp) continue;
      const m = text.match(/Je (?:ca\. )?(?:(\d+) ?x ?)?(\d+(?:[.,]\d+)?) ?-?(kg|g|ml|l|cl)\b/i); if (!m) continue;
      const menge = (+m[1] || 1) * z(m[2]) * ({ g: .001, ml: .001, cl: .01 }[m[3].toLowerCase()] || 1), soll = [...text.matchAll(/1 (?:kg|l|L) ?= ?(\d+[.,]\d\d)/g)].map(q => z(q[1]) * menge);
      const mitte = { x: (b.x + b.x2) / 2, y: b.y2 }, c = preise.filter(p => soll.some(s => Math.abs(p.p - s) <= Math.max(.011, menge * .0051 + .004))).sort((a, c) => nah(a, mitte) - nah(c, mitte))[0];
      if (!c || nah(c, mitte) > 240) continue;
      // Name: von „Je …“ aus die lückenlos darüber stehenden Zeilen, auch aus dem Block davor; die größer gesetzten sind der Name
      const start = b.l.find(l => /\bJe\b|1 (kg|l) ?=/i.test(l.t)), kopf = []; let ob = start;
      const alle = bl.flatMap(q => q.l).filter(l => l.w.length);
      for (let i = 0; i < 9; i++) {
        const v = alle.filter(l => l !== ob && !kopf.includes(l) && l.y < ob.y - 2 && ob.y - l.y2 < 5 && l.x < ob.x2 && l.x2 > ob.x && Math.abs(l.x - ob.x) < 40).sort((p, q) => q.y2 - p.y2)[0];
        if (!v || !/[a-zäöü]/i.test(v.t) || /^(ab |bis zu|tiefpreis|mit lidl plus|uvp|max\.|je kunde|zum bestpreis|neu$)|^[\d.,%*-]+\*?$/i.test(v.t) || kopf.length && v.h < kopf[0].h * .8 && kopf[0].h > start.h * 1.12) break;
        kopf.unshift(v); ob = v;
      }
      const name = kopf.filter(l => l.h > start.h * 1.12).map(l => l.t.replace(/\b(Tiefpreis|Garantie)\b/g, '').trim()).join(' ').replace(/\u00ad ?/g, ''); if (!name) continue;
      const alt = alte.filter(a => a.p > c.p && a.p < c.p * 4 && nah(a, c) < 60).sort((a, q) => nah(a, c) - nah(q, c))[0];
      aus.push(angebot({ n: laut(name), b: (kopf.filter(l => l.h <= start.h * 1.12).map(l => l.t).join(' ') + ' ' + text.slice(text.search(/\bJe /)).split(';')[0]).slice(0, 160).replace(/\s*1 (?:kg|l) ?= ?[\d.,\/ ]+/gi, '').replace(/\s*Normalpreis:.*$/, '').replace(/([a-zäöü])(Standardpackung|Entspricht)/g, '$1. $2'), p: c.p, alt: alt?.p, e: `1 ${gp[1].toLowerCase()} = ${gp[2].replace('.', ',')} €`, von: f.offerStartDate?.slice(0, 10), bis: f.offerEndDate?.slice(0, 10), app: plus.some(w => w.y < c.y + 5 && nah(w, c) < 45) }));
    }
  }
  const da = new Set(); return aus.filter(x => x && !da.has(x.n + x.p) && da.add(x.n + x.p));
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
