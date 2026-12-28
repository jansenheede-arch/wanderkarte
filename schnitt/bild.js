/* Zeichnet ein Einzelbild des Films. Vorschau und Export benutzen dieselbe Funktion, damit beides gleich aussieht. */
'use strict';
const FILTER = { '': ['Ohne', ''], sw: ['Schwarz-Weiß', 'grayscale(1)'], sepia: ['Sepia', 'sepia(.75)'], warm: ['Warm', 'sepia(.25) saturate(1.25) hue-rotate(-8deg)'], kuehl: ['Kühl', 'saturate(.9) hue-rotate(12deg) brightness(1.03)'], kino: ['Kino', 'contrast(1.18) saturate(.82) brightness(.95)'], alt: ['Alter Film', 'sepia(.45) contrast(.88) brightness(1.08) saturate(.8)'], leuchtend: ['Kräftig', 'saturate(1.5) contrast(1.08)'] };
const Bild = (() => {
  const { aktive, einpassen, rampe, klemme } = Kern;
  const flaechen = {};
  function flaeche(name, w, h) { const c = flaechen[name] ||= document.createElement('canvas'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; }
  const farbe = c => [c.hell !== 1 && `brightness(${c.hell})`, c.kontrast !== 1 && `contrast(${c.kontrast})`, c.satt !== 1 && `saturate(${c.satt})`, FILTER[c.filter]?.[1]].filter(Boolean).join(' ') || 'none';

  function male(ctx, c, q, W, H, fuellen) {
    const e = einpassen(c, q.w, q.h, W, H, fuellen);
    ctx.save(); ctx.translate(e.cx, e.cy); ctx.rotate(c.dreh * Math.PI / 180); if (c.spiegel) ctx.scale(c.dreh % 180 ? 1 : -1, c.dreh % 180 ? -1 : 1);
    ctx.drawImage(q.bild, -e.w / 2, -e.h / 2, e.w, e.h); ctx.restore();
  }
  function stueck(ctx, s, t, q, W, H) {
    ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (q) {
      ctx.imageSmoothingQuality = 'high'; ctx.filter = farbe(s.c);
      if (s.c.passung === 'unscharf') { // klein rechnen, dann groß ziehen: sieht gleich aus und ist viel schneller
        const w = Math.max(2, Math.round(W / 12)), h = Math.max(2, Math.round(H / 12)), k = flaeche('unscharf', w, h), x = k.getContext('2d');
        x.filter = 'blur(3px) brightness(.7)'; male(x, { ...s.c, zoom: 1.15, x: 0, y: 0 }, q, w, h, true); ctx.drawImage(k, 0, 0, W, H);
      }
      male(ctx, s.c, q, W, H, s.c.passung === 'fuellen');
    }
    ctx.restore();
    const schwarz = 1 - rampe(t - s.start, s.c.ein) * rampe(s.ende - t, s.c.aus);
    if (schwarz > 0) { ctx.save(); ctx.globalAlpha = schwarz; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  }
  function umbruch(ctx, text, breit) {
    const r = [];
    for (const absatz of text.split('\n')) { let z = ''; for (const wort of absatz.split(' ')) { const v = z ? z + ' ' + wort : wort; if (z && ctx.measureText(v).width > breit) { r.push(z); z = wort; } else z = v; } r.push(z); }
    return r;
  }
  function textBild(ctx, x, W, H) { // legt Schrift fest und liefert die Maße
    const gr = x.gr / 100 * Math.min(W, H); ctx.font = `${x.fett ? 700 : 400} ${gr}px "${x.schrift}", "Segoe UI", system-ui, sans-serif`;
    const zeilen = umbruch(ctx, x.text, W * .92), zh = gr * 1.25, b = Math.max(gr, ...zeilen.map(z => ctx.measureText(z).width)), h = zeilen.length * zh, r = gr * .35;
    return { gr, zeilen, zh, r, l: x.x * W - b / 2 - r, o: x.y * H - h / 2 - r * .6, b: b + 2 * r, h: h + r * 1.2 };
  }
  function schreibe(ctx, x, t, W, H) {
    ctx.save(); const m = textBild(ctx, x, W, H);
    if (x.blende) ctx.globalAlpha = klemme(Math.min((t - x.start) / .4, (x.start + x.dauer - t) / .4), 0, 1);
    if (x.grund === 'dunkel' || x.grund === 'hell') { ctx.fillStyle = x.grund === 'dunkel' ? '#000000b3' : '#ffffffe0'; ctx.beginPath(); ctx.roundRect(m.l, m.o, m.b, m.h, m.gr * .15); ctx.fill(); }
    if (x.grund === 'schatten') { ctx.shadowColor = '#000c'; ctx.shadowBlur = m.gr * .22; ctx.shadowOffsetY = m.gr * .05; }
    ctx.fillStyle = x.farbe; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    m.zeilen.forEach((z, i) => ctx.fillText(z, x.x * W, x.y * H + (i - (m.zeilen.length - 1) / 2) * m.zh)); ctx.restore();
  }
  /* bilder: Map von Stück-Kennung zu {bild, w, h} */
  function film(ctx, p, l, t, W, H, bilder) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    for (const s of aktive(l, t)) {
      const a = rampe(t - s.start, s.ueb), q = bilder.get(s.c.id);
      if (a >= 1) stueck(ctx, s, t, q, W, H);
      else if (a > 0) { const k = flaeche('ueber', W, H); stueck(k.getContext('2d'), s, t, q, W, H); ctx.save(); ctx.globalAlpha = a; ctx.drawImage(k, 0, 0); ctx.restore(); }
    }
    for (const x of p.texte) if (t >= x.start && t < x.start + x.dauer) schreibe(ctx, x, t, W, H);
  }
  return { film, textBild };
})();
