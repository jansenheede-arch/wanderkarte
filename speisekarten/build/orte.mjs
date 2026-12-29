// Betriebe im Umkreis aus OpenStreetMap: abfragen, nach Art einordnen, Doppelte zusammenlegen.
export const MITTE = { lat: 52.9813, lon: 7.2423, km: 25 }; // Neuheede-Siedlung, Heede
const SERVER = ['https://overpass-api.de', 'https://overpass.private.coffee', 'https://overpass.kumi.systems', 'https://overpass.openstreetmap.fr'];

export const ARTEN = ['Deutsch & Regional', 'Niederländisch', 'Italienisch & Pizza', 'Griechisch & Balkan', 'Türkisch & Döner', 'Asiatisch', 'Steak & Grill', 'Fisch', 'International', 'Imbiss & Burger', 'Café & Eis', 'Kneipe & Bar', 'Weitere Restaurants'];

// Grobe Lage der Staatsgrenze, nur für Einträge ohne Land, Telefon oder Website
const grenze = lat => lat < 52.86 ? 7.075 : lat < 52.93 ? 7.075 + (lat - 52.86) * 1.78 : 7.207;

export function abstand(lat, lon) {
  const r = Math.PI / 180, a = Math.sin((lat - MITTE.lat) * r / 2) ** 2 + Math.cos(lat * r) * Math.cos(MITTE.lat * r) * Math.sin((lon - MITTE.lon) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

// Erste passende Regel gewinnt; geprüft wird zuerst die OSM-Küche, dann der Name.
const KUECHE = [
  [/greek|balkan|croatian/, 'Griechisch & Balkan'], [/kebab|turkish/, 'Türkisch & Döner'], [/asian|chinese|thai|sushi|japanese|vietnamese|indonesian|indian/, 'Asiatisch'],
  [/pizza|italian|pasta/, 'Italienisch & Pizza'], [/steak/, 'Steak & Grill'], [/fish|seafood/, 'Fisch'], [/mexican|tapas|spanish|mediterranean|egyptian|english|french|european/, 'International'],
  [/ice_cream|coffee_shop|\bcake|\btea\b|bubble_tea|breakfast/, 'Café & Eis'], [/burger|friture|snackbar|sausage|imbiss|chicken|sandwich/, 'Imbiss & Burger'],
];
const NAME = [
  [/pizz|trattoria|ristorante|bella |bellini|veneto|rialto|la grotta|la taverna|portofino|la piazza|don camillo|gavino|italia/i, 'Italienisch & Pizza'],
  [/olympia|mykonos|zorbas|jamas|palmyra|adriatik|balkan|makedonia/i, 'Griechisch & Balkan'],
  [/\bd[öo]n([ -]|er)|kebap|kebab|istanbul|bosporus|sultan|sipan|ali baba|grillroom|bei ali/i, 'Türkisch & Döner'],
  [/wok|peking|sushi|thai|asia|china|chinees|lotus|hong|javaan/i, 'Asiatisch'], [/steak/i, 'Steak & Grill'], [/fisch|vis(taria|handel|spec)|smutje|aalkate/i, 'Fisch'],
  [/eis ?caf|eisdiele|ijssalon/i, 'Café & Eis'], [/mcdonald|burger|imbiss|snack|cafetaria|frit|grill|subway|kwalitaria/i, 'Imbiss & Burger'],
];
const treffer = (liste, text) => liste.find(([r]) => r.test(text))?.[1];
export function art(t) {
  const land = t.nl;
  if (/^(ice_cream)$/.test(t.amenity)) return 'Café & Eis';
  const kueche = (t.cuisine || '').toLowerCase().split(';').map(s => s.trim());
  const mischung = kueche.length > 3;                       // „alles Mögliche“ sagt wenig aus: nur das Erste zählt
  const k = mischung ? treffer(KUECHE, kueche[0]) : treffer(KUECHE, kueche.join(';'));
  if (t.amenity === 'cafe') return k && !/Imbiss/.test(k) ? k : 'Café & Eis';
  if (/regional|german/.test(kueche[0]) && t.amenity !== 'fast_food') return land ? 'Niederländisch' : 'Deutsch & Regional';
  const n = k || treffer(NAME, t.name || '');
  if (n) return n;
  if (t.amenity === 'fast_food') return 'Imbiss & Burger';
  if (/^(pub|bar|biergarten)$/.test(t.amenity)) return 'Kneipe & Bar';
  if (/international/.test(kueche.join())) return 'International';
  if (land) return 'Niederländisch';
  if (/gast(hof|haus|st[äa]tte)|landg|landhaus|hof\b|zu[mr] |m[üu]hle|krug|schleuse|hotel|^alte/i.test(t.name || '')) return 'Deutsch & Regional';
  return 'Weitere Restaurants';
}

export const kurz = s => (s || '').toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');

export function aufbereiten(elemente, zusatz = {}) {
  const orte = [];
  // zusatz.neu: Betriebe, die in OpenStreetMap fehlen
  for (const e of [...elemente, ...(zusatz.neu || []).map(n => ({ type: '', ...n }))]) {
    const t = e.tags || {}, lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
    if (!t.name || lat == null) continue;                    // Namenlose Einträge lassen sich keiner Karte zuordnen
    if (Object.keys(t).some(k => /^(disused|abandoned|was):amenity/.test(k)) || /tankstelle|rustpunt$/i.test(t.name)) continue;
    const km = abstand(lat, lon);
    if (km > MITTE.km) continue;
    const id = e.type.slice(0, 1) + e.id, z = zusatz[id] || {};
    if (z.weg) continue;
    const tel = z.tel || t.phone || t['contact:phone'] || '';
    const nl = t['addr:country'] ? t['addr:country'] === 'NL' : /^\+31|^0031/.test(tel) || /^\d{4} ?[A-Z]{2}$/.test(t['addr:postcode'] || '') || /\.nl(\/|$)/.test(t.website || t['contact:website'] || '') || !/\.de(\/|$)|^\+49/.test((t.website || t['contact:website'] || '') + ' ' + tel) && !/^\+49|^0049/.test(tel) && lon < grenze(lat);
    let web = z.web ?? (t['website:menu'] || t['menu:url'] || t.website || t['contact:website'] || '');
    if (web && !/^https?:/i.test(web)) web = 'https://' + web;
    orte.push({
      id, name: (z.name || t.name).replace(/\s+/g, ' ').trim(), art: z.art || art({ ...t, nl }), km: Math.round(km * 10) / 10, lat: +lat.toFixed(5), lon: +lon.toFixed(5), nl,
      ort: t['addr:city'] || t['addr:village'] || '', str: z.str || [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' '), plz: t['addr:postcode'] || '',
      tel, zeiten: z.zeiten || t.opening_hours || '', web, ...(e.ungefaehr ? { ungefaehr: true } : {}),
    });
  }
  orte.sort((a, b) => a.km - b.km);
  const seite = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  // Gleicher Name in 300 m Umkreis ist derselbe Betrieb; die ausführlichere Angabe gewinnt.
  const aus = [];
  for (const o of orte) {
    const d = aus.find(p => { const m = Math.hypot((p.lat - o.lat) * 111, (p.lon - o.lon) * 67); return kurz(p.name) === kurz(o.name) && m < .3 || o.web && seite(p.web) === seite(o.web) && m < .12; });
    if (!d) { aus.push(o); continue; }
    for (const k of ['ort', 'str', 'plz', 'tel', 'zeiten', 'web']) d[k] ||= o[k];
  }
  // Fehlt der Ort, gilt der des nächstgelegenen Betriebs mit Adresse (höchstens 3 km entfernt).
  for (const o of aus) if (!o.ort) {
    let best = 3;
    for (const p of aus) if (p.ort && !p.geraten) { const d = Math.hypot((p.lat - o.lat) * 111, (p.lon - o.lon) * 67); if (d < best && p.nl === o.nl) { best = d; o.ort = p.ort; o.geraten = true; } }
  }
  return aus;
}

export async function holen() {
  const q = `[out:json][timeout:90];nwr["amenity"~"^(restaurant|fast_food|cafe|pub|bar|biergarten|ice_cream|food_court)$"](around:${MITTE.km * 1000},${MITTE.lat},${MITTE.lon});out center tags;`;
  for (let i = 0; i < 3; i++) {
    for (const s of SERVER) try {
      const r = await fetch(s + '/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'User-Agent': 'speisekarten-app' }, signal: AbortSignal.timeout(100e3) });
      const j = r.ok && await r.json();
      if (j && j.elements.length > 200) return j.elements;
      console.log(s, r.status, j?.elements?.length);
    } catch (e) { console.log(s, e.message); }
    await new Promise(r => setTimeout(r, 15e3));
  }
  return null;
}
