/* Schreibt den Film als MP4. Alles läuft im Browser auf dem eigenen PC; nichts wird hochgeladen. */
'use strict';
const Export = (() => {
  const M = Mediabunny, { RATE, lage, laenge, aktive, quellzeit, masse, Mischer, stereo } = Kern;
  const DICHTE = { klein: .05, gut: .1, sehrgut: .18 };
  const bitrate = (w, h, fps, q) => Math.round(w * h * Math.min(fps, 30) * (fps > 30 ? 1.4 : 1) * DICHTE[q]);
  const groesse = (o, dauer) => (bitrate(o.w, o.h, o.fps, o.quali) + 192e3) * dauer / 8;
  const atem = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }); // läuft auch im Hintergrund ungebremst

  async function* tonquelle(spur, von, bis) { // Lücken in der Aufnahme werden zu Stille, damit Bild und Ton zusammenbleiben
    let t = von;
    for await (const { buffer, timestamp } of new M.AudioBufferSink(spur).buffers(von, bis)) {
      const r = buffer.sampleRate, k = stereo(Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i)));
      const luecke = Math.round((timestamp - t) * r);
      if (luecke > r * .01) { const z = new Float32Array(luecke); yield { L: z, R: z, rate: r }; }
      const weg = Math.max(0, -luecke); if (weg < buffer.length) yield { L: k[0].subarray(weg), R: k[1].subarray(weg), rate: r };
      t = Math.max(t, timestamp + buffer.duration);
    }
  }
  async function videoCodec(w, h, br) { return M.getFirstEncodableVideoCodec(['avc', 'vp9', 'av1'], { width: w, height: h, bitrate: br }); }
  async function tonCodec() {
    if (!await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: RATE, bitrate: 192e3 })) MediabunnyAacEncoder.registerAacEncoder();
    return 'aac';
  }

  /* o: {w,h,fps,quali}, medien: Map, ziel: WritableStream oder null, melde(anteil, canvas), halt: AbortSignal */
  async function los(p, medien, o, ziel, melde, halt) {
    const l = lage(p), dauer = laenge(p, l), bilder = Math.max(1, Math.round(dauer * o.fps)), br = bitrate(o.w, o.h, o.fps, o.quali);
    const codec = await videoCodec(o.w, o.h, br);
    if (!codec) throw new Error('Dieser PC kann in dieser Auflösung kein Video schreiben. Wähle eine kleinere Auflösung.');
    const cv = document.createElement('canvas'); cv.width = o.w; cv.height = o.h; const ctx = cv.getContext('2d', { alpha: false });
    const target = ziel ? new M.StreamTarget(ziel, { chunked: true }) : new M.BufferTarget();
    const aus = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: ziel ? false : 'in-memory' }), target });
    const vs = new M.CanvasSource(cv, { codec, bitrate: br, keyFrameInterval: 2, latencyMode: 'quality' }); aus.addVideoTrack(vs, { frameRate: o.fps });
    const mix = new Mischer(p, (d, von, bis) => tonquelle(medien.get(d).tonspur, von, bis)); let as = null;
    if (!mix.stumm) { as = new M.AudioSampleSource({ codec: await tonCodec(), bitrate: 192e3 }); aus.addAudioTrack(as); }
    const offen = new Map(), stand = new Map(), tonEnde = Math.round(bilder / o.fps * RATE);
    const tonBis = async bis => {
      while (as && mix.pos < Math.min(bis, tonEnde)) {
        const n = Math.min(RATE / 2, tonEnde - mix.pos), t = mix.pos / RATE, { L, R } = await mix.block(n), d = new Float32Array(2 * n); d.set(L); d.set(R, n);
        const s = new M.AudioSample({ data: d, format: 'f32-planar', numberOfChannels: 2, sampleRate: RATE, timestamp: t }); await as.add(s); s.close();
      }
    };
    const oeffne = s => { // liefert die Quellbilder dieses Stücks in Filmreihenfolge
      const m = medien.get(s.c.datei), sink = new M.CanvasSink(m.bildspur, { poolSize: 2 });
      return sink.canvasesAtTimestamps((function* () { for (let f = Math.max(0, Math.floor(s.start * o.fps) - 1); f < bilder; f++) { const t = f / o.fps; if (t >= s.ende - 1e-6) return; if (t >= s.start - 1e-6) yield Math.max(m.anfang, quellzeit(s, t)); } })());
    };
    try {
      await aus.start(); let zuletzt = performance.now();
      for (let f = 0; f < bilder; f++) {
        halt.throwIfAborted(); const t = f / o.fps, an = aktive(l, t);
        for (const s of an) {
          const id = s.c.id, m = medien.get(s.c.datei);
          if (m.art === 'bild') { stand.set(id, { bild: m.bitmap, w: m.bitmap.width, h: m.bitmap.height }); continue; }
          if (!offen.has(id)) offen.set(id, oeffne(s));
          const r = (await offen.get(id).next()).value; if (r) stand.set(id, { bild: r.canvas, w: r.canvas.width, h: r.canvas.height });
        }
        for (const [id, it] of offen) if (!an.some(s => s.c.id === id)) { await it.return(); offen.delete(id); stand.delete(id); }
        Bild.film(ctx, p, l, t, o.w, o.h, stand);
        await tonBis(Math.round((t + 1) * RATE)); await vs.add(t, 1 / o.fps);
        if (performance.now() - zuletzt > 120) { zuletzt = performance.now(); melde((f + 1) / bilder, cv); await atem(); }
      }
      await tonBis(tonEnde); halt.throwIfAborted(); melde(1, cv); await aus.finalize();
      return { codec, daten: ziel ? null : new Blob([target.buffer], { type: 'video/mp4' }) };
    } catch (e) { try { await aus.cancel(); } catch { /* Ausgabe war schon beendet */ } throw e; }
    finally { for (const it of offen.values()) await it.return().catch(() => {}); await mix.zu(); }
  }
  return { los, groesse, masse };
})();
