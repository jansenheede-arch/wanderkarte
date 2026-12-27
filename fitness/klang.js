/* Flott: Gong und Hintergrundton. iOS hält Web-Apps im Hintergrund nur wach, solange Ton läuft. Deshalb ist jede Pause
   eine eigene Tonspur aus Stille, kurzem Vorsignal und Gong. Der Gong kommt so auch bei gesperrtem Bildschirm. */
const gongWert = t => { let y = 0; for (const [f, a, d] of [[196, .5, 1.1], [294, .3, 1.4], [411, .25, 1.9], [587, .16, 2.6], [833, .1, 3.6]]) y += a * Math.sin(6.2832 * f * t) * Math.exp(-d * t); return y * Math.min(1, t * 120) * .75; };
const vorWert = t => Math.sin(6.2832 * 880 * t) * Math.exp(-14 * t) * .28;
/* marken: [[Sekunde, 'gong' | 'vor']], bpm > 0 legt einen einfachen Rhythmus darunter */
function wav(dauer, marken, bpm = 0, takte = []) {
  const kurz = dauer < 400, R = kurz ? 11025 : 8000, B = kurz ? 2 : 1, n = Math.ceil(dauer * R), buf = new ArrayBuffer(44 + n * B), v = new DataView(buf), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + n * B, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, R, true); v.setUint32(28, R * B, true); v.setUint16(32, B, true); v.setUint16(34, 8 * B, true); s(36, 'data'); v.setUint32(40, n * B, true);
  const d = kurz ? new Int16Array(buf, 44) : new Uint8Array(buf, 44).fill(128), setze = (i, y) => { if (i < 0 || i >= n) return; if (kurz) d[i] = Math.max(-32000, Math.min(32000, d[i] + y * 32000)); else d[i] = Math.max(0, Math.min(255, d[i] + y * 127)); };
  const lege = (t, f, l) => { const a = Math.round(t * R); for (let i = 0; i < l * R; i++) setze(a + i, f(i / R)); };
  if (bpm) {
    const q = 60 / bpm, schlag = t => Math.sin(6.2832 * (55 + 60 * Math.exp(-30 * t)) * t) * Math.exp(-11 * t) * .5; let z = 7; const rausch = Array.from({ length: Math.round(.05 * R) }, (_, i) => ((z = z * 16807 % 2147483647) / 2147483647 - .5) * Math.exp(-i / R * 80) * .35);
    for (const [a, b] of takte) for (let t = a, k = 0; t < b; t += q, k++) { lege(t, schlag, .3); for (const o of k % 2 ? [.5, .75] : [.5]) { const i0 = Math.round((t + o * q) * R); rausch.forEach((y, i) => setze(i0 + i, y)); } }
  }
  for (const [t, art] of marken) art === 'gong' ? lege(t, gongWert, 3) : lege(t, vorWert, .3);
  return new Blob([buf], { type: 'audio/wav' });
}
const Klang = {
  el: null, url: null, art: () => Z.profil?.ton || 'hinter',
  /* Muss aus einem Tippen heraus starten, sonst sperrt der Browser den Ton */
  start({ dauer, marken, bpm, takte, titel, ab = 0, weiter }) {
    this.stopp(); if (this.art() === 'aus') return;
    try {
      if (navigator.audioSession) navigator.audioSession.type = this.art() === 'mit' ? 'ambient' : 'playback';
      const el = this.el ||= new Audio(); el.preload = 'auto'; this.url = URL.createObjectURL(wav(dauer, marken, bpm, takte)); el.src = this.url; if (ab) el.currentTime = ab;
      this.ziel = weiter; el.play().catch(e => console.warn('Ton', e.name));
      if ('mediaSession' in navigator) { navigator.mediaSession.metadata = new MediaMetadata({ title: titel, artist: 'Flott', artwork: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] }); try { navigator.mediaSession.setActionHandler('nexttrack', weiter || null); } catch { /* nicht unterstützt */ } }
    } catch (e) { console.warn('Ton', e); }
  },
  laeuft() { return !!this.el && !!this.url && !this.el.paused; },
  /* Ist der Gong schon Teil der laufenden oder gerade beendeten Spur? */
  hatGong() { return !!this.url && !!this.el && (this.el.ended || !this.el.paused); },
  stopp() { if (this.el) { this.el.pause(); if (this.url) { this.el.removeAttribute('src'); this.el.load(); URL.revokeObjectURL(this.url); } } this.url = null; },
  gong() { if (this.art() !== 'aus') this.start({ dauer: 3, marken: [[0, 'gong']], titel: 'Flott' }); }
};
const pausenSpur = (sek, titel, weiter) => Klang.start({ dauer: sek + 3, marken: [...(sek > 14 ? [[sek - 10, 'vor']] : []), [sek, 'gong']], titel, weiter });
if (typeof module !== 'undefined') module.exports = { wav };
