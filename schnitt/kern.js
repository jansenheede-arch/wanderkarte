/* Filmsnieder – Rechenkern ohne Bildschirm: Zeitleiste, Schnitt, Pegel, Ton. Prüfen mit `node schnitt/test.mjs`. */
(function (welt) {
'use strict';
const RATE = 48000;
const MIN = 0.1; // kürzestes Stück in Sekunden
const klemme = (x, a, b) => Math.min(b, Math.max(a, x));
const neueId = () => Math.random().toString(36).slice(2, 10);

const FORMATE = { '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5], '4:3': [4, 3], '21:9': [21, 9] };
const leer = () => ({ v: 1, format: '16:9', dateien: {}, clips: [], texte: [], ton: [] });

const neuerClip = (datei, d) => ({ id: neueId(), datei, von: 0, bis: d.art === 'bild' ? 4 : d.dauer, tempo: 1, laut: 1, stumm: false,
  dreh: 0, spiegel: false, passung: 'ganz', zoom: 1, x: 0, y: 0, hell: 1, kontrast: 1, satt: 1, filter: '', ein: 0, aus: 0, ueb: 0 });
const neuerTon = (datei, d, start) => ({ id: neueId(), datei, von: 0, bis: d.dauer, start, laut: 1, ein: 0, aus: 0 });
const neuerText = start => ({ id: neueId(), text: 'Dein Text', start, dauer: 4, x: .5, y: .82, gr: 8, farbe: '#ffffff', grund: 'schatten', schrift: 'Segoe UI', fett: true, blende: true });

/* Video- und Bildstücke liegen lückenlos hintereinander; eine Überblendung schiebt ein Stück in das vorige hinein. */
function lage(p) {
  const r = []; let ende = 0, vor = null;
  for (const c of p.clips) {
    const dauer = (c.bis - c.von) / c.tempo, ueb = vor ? Math.min(c.ueb || 0, vor.dauer / 2, dauer / 2) : 0;
    const s = { c, start: ende - ueb, dauer, ueb, uebAus: 0 }; s.ende = s.start + dauer;
    if (vor) vor.uebAus = ueb;
    r.push(s); ende = s.ende; vor = s;
  }
  return r;
}
const tonEnde = a => a.start + a.bis - a.von;
function laenge(p, l = lage(p)) {
  if (l.length) return l[l.length - 1].ende;
  return Math.max(0, ...p.texte.map(x => x.start + x.dauer), ...p.ton.map(tonEnde));
}
const aktive = (l, t) => l.filter(s => t >= s.start - 1e-6 && t < s.ende - 1e-6);
const quellzeit = (s, t) => klemme(s.c.von + (t - s.start) * s.c.tempo, s.c.von, s.c.bis);

const rampe = (x, d) => d > 0 ? klemme(x / d, 0, 1) : 1;
/* Lautstärke eines Videostücks zur Zeit t, mit Blenden und Übergängen */
function pegel(s, t) {
  if (s.c.stumm) return 0;
  const a = t - s.start, z = s.ende - t;
  return s.c.laut * rampe(a, s.c.ein) * rampe(z, s.c.aus) * Math.sin(Math.PI / 2 * rampe(a, s.ueb)) * Math.sin(Math.PI / 2 * rampe(z, s.uebAus));
}
const tonPegel = (a, t) => t < a.start || t >= tonEnde(a) ? 0 : a.laut * rampe(t - a.start, a.ein) * rampe(tonEnde(a) - t, a.aus);

/* ---------- Bearbeiten (ändert p) ---------- */
function finde(p, id) {
  for (const art of ['clips', 'texte', 'ton']) { const i = p[art].findIndex(x => x.id === id); if (i >= 0) return { art, i, x: p[art][i] }; }
  return null;
}
/* Teilt an der Zeit t das gewählte Stück, sonst das Videostück unter der Abspielmarke. Gibt die Kennung des rechten Teils zurück. */
function teile(p, t, wahl) {
  const l = lage(p); let f = wahl && finde(p, wahl);
  const drin = f && (f.art === 'clips' ? t > l[f.i].start && t < l[f.i].ende : t > f.x.start && t < f.x.start + (f.art === 'ton' ? f.x.bis - f.x.von : f.x.dauer));
  if (!drin) { const s = aktive(l, t).pop(); if (!s) return null; f = finde(p, s.c.id); }
  const a = f.x, b = { ...a, id: neueId() };
  if (f.art === 'clips') {
    const s = l[f.i], q = s.c.von + (t - s.start) * a.tempo;
    if (q - a.von < MIN * a.tempo || a.bis - q < MIN * a.tempo) return null;
    a.bis = b.von = q; a.aus = 0; b.ein = 0; b.ueb = 0;
  } else if (f.art === 'ton') {
    const q = a.von + t - a.start; if (q - a.von < MIN || a.bis - q < MIN) return null;
    a.bis = b.von = q; b.start = t; a.aus = 0; b.ein = 0;
  } else {
    const d = t - a.start; if (d < MIN || a.dauer - d < MIN) return null;
    b.start = t; b.dauer = a.dauer - d; a.dauer = d;
  }
  p[f.art].splice(f.i + 1, 0, b);
  return b.id;
}
/* Kürzt oder verlängert eine Kante auf die Quellzeit bzw. Leistenzeit; seite: 'l' oder 'r'; d = Verschiebung in Leistensekunden */
function kante(p, id, seite, d, alt) {
  const f = finde(p, id); if (!f) return; const x = f.x, dat = p.dateien[x.datei];
  if (f.art === 'texte') {
    if (seite === 'l') { const s = klemme(alt.start + d, 0, alt.start + alt.dauer - MIN); x.start = s; x.dauer = alt.start + alt.dauer - s; }
    else x.dauer = Math.max(MIN, alt.dauer + d);
    return;
  }
  const v = x.tempo || 1, max = dat && dat.art !== 'bild' ? dat.dauer : Infinity;
  if (dat && dat.art === 'bild') { x.bis = Math.max(MIN, alt.bis + (seite === 'l' ? -d : d)); return; }
  if (seite === 'l') {
    let q = klemme(alt.von + d * v, 0, alt.bis - MIN * v);
    if (f.art === 'ton') { q = Math.max(q, alt.von - alt.start); x.start = alt.start + q - alt.von; }
    x.von = q;
  } else x.bis = klemme(alt.bis + d * v, alt.von + MIN * v, max);
}
function schiebe(p, id, ziel) { // ziel: Lücke 0…n in der alten Reihenfolge
  const i = p.clips.findIndex(c => c.id === id); if (i < 0 || ziel === i || ziel === i + 1) return false;
  const [c] = p.clips.splice(i, 1); p.clips.splice(ziel > i ? ziel - 1 : ziel, 0, c); return true;
}
function loesche(p, id) { const f = finde(p, id); if (f) p[f.art].splice(f.i, 1); return !!f; }
function verdopple(p, id) {
  const f = finde(p, id); if (!f) return null; const b = { ...f.x, id: neueId() };
  if (f.art === 'texte') b.start += b.dauer; if (f.art === 'ton') b.start = tonEnde(f.x);
  p[f.art].splice(f.i + 1, 0, b); return b.id;
}

/* ---------- Bildgröße ---------- */
function masse(format, kurz) {
  const [a, b] = FORMATE[format] || FORMATE['16:9'], g = x => Math.round(x / 2) * 2;
  return a >= b ? { w: g(kurz * a / b), h: g(kurz) } : { w: g(kurz), h: g(kurz * b / a) };
}
/* Maße des gezeichneten Bildes vor der Drehung, Mitte in cx/cy */
function einpassen(c, qw, qh, W, H, fuellen) {
  const quer = c.dreh % 180 !== 0, bw = quer ? qh : qw, bh = quer ? qw : qh;
  const f = (fuellen ? Math.max(W / bw, H / bh) : Math.min(W / bw, H / bh)) * (c.zoom || 1);
  return { w: qw * f, h: qh * f, cx: W / 2 + (c.x || 0) * W, cy: H / 2 + (c.y || 0) * H };
}

/* ---------- Ton ---------- */
/* Zweikanal-Warteschlange mit fortlaufender Zählung */
class Schlange {
  constructor() { this.L = new Float32Array(1 << 15); this.R = new Float32Array(1 << 15); this.ab = 0; this.n = 0; }
  get ende() { return this.ab + this.n; }
  dazu(L, R) {
    const k = L.length;
    if (this.n + k > this.L.length) { const g = Math.max(this.L.length * 2, this.n + k), a = new Float32Array(g), b = new Float32Array(g); a.set(this.L.subarray(0, this.n)); b.set(this.R.subarray(0, this.n)); this.L = a; this.R = b; }
    this.L.set(L, this.n); this.R.set(R, this.n); this.n += k;
  }
  weg(bis) { // alles vor der Stelle `bis` vergessen
    const k = klemme(bis - this.ab, 0, this.n); if (!k) return;
    this.L.copyWithin(0, k, this.n); this.R.copyWithin(0, k, this.n); this.n -= k; this.ab += k;
  }
}
/* Ändert das Tempo, ohne die Tonhöhe zu ändern (WSOLA) */
class Strecker {
  constructor(tempo) { this.v = tempo; this.q = new Schlange(); this.aus = new Schlange(); this.k = 0; this.vor = -1; this.tL = new Float32Array(1024); this.tR = new Float32Array(1024);
    this.f = Float32Array.from({ length: 1024 }, (_, i) => .5 - .5 * Math.cos(Math.PI * (i + .5) / 1024)); }
  dazu(L, R) { this.q.dazu(L, R); this.lauf(); }
  schluss() { const z = new Float32Array(4096); this.q.dazu(z, z); this.lauf(); }
  lauf() {
    const H = 1024, S = 480, q = this.q;
    for (;;) {
      const soll = Math.round(this.k * H * this.v); if (soll + S + 2 * H > q.ende || (this.vor >= 0 && this.vor + 2 * H > q.ende)) return;
      let pos = soll;
      if (this.vor >= 0) pos = this.suche(soll, this.vor + H, S, H);
      const o = pos - q.ab, a = new Float32Array(H), b = new Float32Array(H);
      for (let i = 0; i < H; i++) { const g = this.vor < 0 ? 1 : this.f[i]; a[i] = this.tL[i] * (1 - g) + q.L[o + i] * g; b[i] = this.tR[i] * (1 - g) + q.R[o + i] * g; }
      this.tL.set(q.L.subarray(o + H, o + 2 * H)); this.tR.set(q.R.subarray(o + H, o + 2 * H));
      this.aus.dazu(a, b); this.vor = pos; this.k++;
      q.weg(Math.min(this.vor + H, Math.round(this.k * H * this.v) - S));
    }
  }
  suche(soll, ref, S, H) {
    const q = this.q, r = ref - q.ab, von = Math.max(q.ab, soll - S), bis = soll + S;
    const guete = p => { const o = p - q.ab; let s = 0, e = 1e-9; for (let i = 0; i < H; i += 4) { const x = q.L[o + i] + q.R[o + i], y = q.L[r + i] + q.R[r + i]; s += x * y; e += x * x; } return s / Math.sqrt(e); };
    let best = klemme(soll, von, bis), g = guete(best);
    for (let p = von; p <= bis; p += 8) { const x = guete(p); if (x > g) { g = x; best = p; } }
    const m = best; for (let p = Math.max(von, m - 7); p <= Math.min(bis, m + 7); p++) { const x = guete(p); if (x > g) { g = x; best = p; } }
    return best;
  }
}
/* Liest eine Quelle ({L,R,rate} Stück für Stück) und liefert fortlaufend Ton mit 48 kHz im gewünschten Tempo. */
class Leser {
  constructor(quelle, tempo = 1) { this.quelle = quelle; this.ein = new Schlange(); this.pos = 0; this.str = tempo === 1 ? null : new Strecker(tempo); this.aus = this.str ? this.str.aus : new Schlange(); this.fertig = false; }
  async hole(n) {
    while (this.aus.n < n && !this.fertig) {
      const r = await this.quelle.next();
      if (r.done) { this.fertig = true; if (this.str) this.str.schluss(); break; }
      this.wandle(r.value);
    }
    const L = new Float32Array(n), R = new Float32Array(n), k = Math.min(n, this.aus.n);
    L.set(this.aus.L.subarray(0, k)); R.set(this.aus.R.subarray(0, k)); this.aus.weg(this.aus.ab + k);
    return { L, R };
  }
  wandle({ L, R, rate }) {
    const ziel = this.str || this.aus; if (rate === RATE) return ziel.dazu(L, R);
    const e = this.ein, f = rate / RATE; e.dazu(L, R);
    const n = Math.max(0, Math.floor((e.ende - 3 - this.pos) / f)), a = new Float32Array(n), b = new Float32Array(n);
    const h = (x, i, t) => { const y0 = x[Math.max(0, i - 1)], y1 = x[i], y2 = x[i + 1], y3 = x[i + 2]; return y1 + .5 * t * (y2 - y0 + t * (2 * y0 - 5 * y1 + 4 * y2 - y3 + t * (3 * (y1 - y2) + y3 - y0))); };
    for (let k = 0; k < n; k++) { const p = this.pos - e.ab + k * f, i = Math.floor(p); a[k] = h(e.L, i, p - i); b[k] = h(e.R, i, p - i); }
    this.pos += n * f; e.weg(Math.floor(this.pos) - 1); ziel.dazu(a, b);
  }
  async zu() { try { await this.quelle.return?.(); } catch { /* schon zu */ } }
}
/* Mehrkanalton auf zwei Kanäle bringen */
function stereo(k) {
  if (k.length === 1) return [k[0], k[0]]; if (k.length < 5) return [k[0], k[1]];
  const mix = (a, m, s) => a.map((x, i) => (x + .707 * m[i] + .707 * s[i]) * .6); return [mix(k[0], k[2], k[k.length - 2]), mix(k[1], k[2], k[k.length - 1])];
}
/* Mischt alle Spuren in Blöcken. leser(datei, von, bis) liefert die Quelle. */
class Mischer {
  constructor(p, leser) {
    const l = lage(p); this.ende = laenge(p, l); this.pos = 0;
    const hat = d => p.dateien[d] && p.dateien[d].ton;
    this.sp = [...l.filter(s => hat(s.c.datei) && !s.c.stumm && s.c.laut > 0).map(s => ({ start: s.start, ende: s.ende, pegel: t => pegel(s, t), auf: () => new Leser(leser(s.c.datei, s.c.von, s.c.bis), s.c.tempo) })),
      ...p.ton.filter(a => hat(a.datei) && a.laut > 0).map(a => ({ start: a.start, ende: tonEnde(a), pegel: t => tonPegel(a, t), auf: () => new Leser(leser(a.datei, a.von, a.bis)) }))];
  }
  get stumm() { return !this.sp.length; }
  async block(n) {
    const L = new Float32Array(n), R = new Float32Array(n), a = this.pos, z = a + n; this.pos = z;
    for (const s of this.sp) {
      const s0 = Math.round(s.start * RATE), s1 = Math.round(s.ende * RATE), v = Math.max(a, s0), b = Math.min(z, s1);
      if (b > v) {
        s.l ||= s.auf(); const x = await s.l.hole(b - v);
        for (let i = 0, g = 0, dg = 0; i < b - v; i++) {
          if (i % 64 === 0) { const t = (v + i) / RATE; g = s.pegel(t); dg = (s.pegel(Math.min(t + 64 / RATE, s.ende - 1e-6)) - g) / 64; }
          L[v - a + i] += x.L[i] * g; R[v - a + i] += x.R[i] * g; g += dg;
        }
      }
      if (z >= s1 && s.l) { await s.l.zu(); s.l = null; }
    }
    const weich = x => { const b = Math.abs(x); return b <= .9 ? x : Math.sign(x) * (.9 + .1 * Math.tanh((b - .9) / .1)); };
    for (let i = 0; i < n; i++) { L[i] = weich(L[i]); R[i] = weich(R[i]); }
    return { L, R };
  }
  async zu() { for (const s of this.sp) if (s.l) await s.l.zu(); }
}

/* ---------- Anzeige ---------- */
function zeit(t, fein = 1) {
  t = Math.max(0, t); const f = 10 ** fein, z = Math.round(t * f + 1e-6), s = Math.floor(z / f), h = Math.floor(s / 3600), zz = x => String(x).padStart(2, '0');
  return (h ? h + ':' + zz(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + zz(s % 60) + (fein ? ',' + String(z % f).padStart(fein, '0') : '');
}

const Kern = { RATE, MIN, FORMATE, klemme, neueId, leer, neuerClip, neuerTon, neuerText, lage, laenge, aktive, quellzeit, pegel, tonPegel, tonEnde, rampe, finde, teile, kante, schiebe, loesche, verdopple, masse, einpassen, Schlange, Strecker, Leser, Mischer, stereo, zeit };
if (typeof module === 'object' && module.exports) module.exports = Kern; else welt.Kern = Kern;
})(globalThis);
