// Wetter für 21 Tage von Open-Meteo (CC BY 4.0, ohne Schlüssel).
// Tag 1–16: Tagesvorhersage. Danach reicht keine Vorhersage: Trend aus rund 30 Rechenläufen des US-Modells GEFS.
const ORT = { name: 'Neuheede-Siedlung, Heede', lat: 52.98, lon: 7.24 }; // auf etwa 1 km gerundet
export const TAGE = 21;
const P = `latitude=${ORT.lat}&longitude=${ORT.lon}&timezone=Europe%2FBerlin`;
export const VORHERSAGE = `https://api.open-meteo.com/v1/forecast?${P}&forecast_days=16&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max,sunrise,sunset&hourly=temperature_2m,weather_code,precipitation_probability`;
export const TREND = `https://ensemble-api.open-meteo.com/v1/ensemble?${P}&forecast_days=${TAGE + 1}&models=gfs05&hourly=temperature_2m,precipitation,cloud_cover`;

const rund = x => Math.round(x), mittel = l => l.reduce((a, b) => a + b, 0) / l.length;
const anteil = (l, p) => { const s = [...l].sort((a, b) => a - b); return s[Math.round((s.length - 1) * p)]; };

// Aus den stündlichen Werten aller Rechenläufe je Tag: Mittel und Spanne (mittlere 80 %)
export function trendTage(e) {
  const h = e.hourly, tage = {};
  h.time.forEach((t, i) => (tage[t.slice(0, 10)] ||= []).push(i));
  const reihen = v => Object.keys(h).filter(k => k === v || k.startsWith(v + '_member')).map(k => h[k]);
  const je = (v, idx, f) => reihen(v).map(r => idx.map(i => r[i]).filter(x => x != null)).filter(l => l.length >= 4).map(f);
  const aus = {};
  for (const [d, idx] of Object.entries(tage)) {
    const max = je('temperature_2m', idx, l => Math.max(...l)), min = je('temperature_2m', idx, l => Math.min(...l));
    const regen = je('precipitation', idx, l => l.reduce((a, b) => a + b, 0)), wolken = je('cloud_cover', idx, mittel);
    if (max.length < 5 || regen.length < 5) continue;
    const p = rund(regen.filter(r => r >= 1).length / regen.length * 20) * 5, hoch = mittel(max), w = wolken.length ? mittel(wolken) : 60;
    aus[d] = { d, trend: 1, c: p >= 50 ? (hoch <= 1 ? 73 : 61) : w > 70 ? 3 : w > 35 ? 2 : 1, max: rund(hoch), min: rund(mittel(min)),
      maxs: [rund(anteil(max, .1)), rund(anteil(max, .9))], mins: [rund(anteil(min, .1)), rund(anteil(min, .9))], p };
  }
  return aus;
}
export function baueWetter(v, e, jetzt) {
  const D = v.daily, trend = e ? trendTage(e) : {}, tage = new Map();
  D.time.forEach((d, i) => {
    if (D.temperature_2m_max[i] == null || D.temperature_2m_min[i] == null || D.weather_code[i] == null) return;
    tage.set(d, { d, c: D.weather_code[i], max: rund(D.temperature_2m_max[i]), min: rund(D.temperature_2m_min[i]), p: D.precipitation_probability_max[i] ?? null,
      mm: D.precipitation_sum[i] ?? null, b: D.wind_gusts_10m_max[i] == null ? null : rund(D.wind_gusts_10m_max[i]), auf: D.sunrise[i]?.slice(11, 16), unter: D.sunset[i]?.slice(11, 16) });
  });
  for (const d of Object.keys(trend)) if (!tage.has(d) && d >= D.time[0]) tage.set(d, trend[d]);
  const H = v.hourly, liste = [...tage.values()].sort((a, b) => a.d < b.d ? -1 : 1).slice(0, TAGE + 1); // ein Tag Reserve für nach Mitternacht
  if (liste.length < 5) throw new Error('zu wenige Tage');
  return { ort: ORT.name, z: jetzt, tage: liste, std: H.time.slice(0, 72).map((t, i) => [t, rund(H.temperature_2m[i]), H.weather_code[i], H.precipitation_probability[i] ?? null]) };
}
export async function wetter(hole, jetzt) {
  const v = await (await hole(VORHERSAGE)).json();
  let e = null; try { e = await (await hole(TREND)).json(); } catch (f) { console.log('Wettertrend fehlt:', f.message); }
  return baueWetter(v, e, jetzt);
}
