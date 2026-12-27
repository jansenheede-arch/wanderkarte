// Verschlüsselt die Ausgabe: PBKDF2 (SHA-256) + AES-256-GCM. Läuft im Sammler und in der App.
(function (g) {
  const RUNDEN = 600000, enc = new TextEncoder();
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const strom = async (daten, s) => new Uint8Array(await new Response(new Blob([daten]).stream().pipeThrough(s)).arrayBuffer());
  async function schluessel(passwort, salz, runden) {
    const k = await crypto.subtle.importKey('raw', enc.encode(passwort.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: runden }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function zu(objekt, passwort) {
    const salz = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const klar = await strom(enc.encode(JSON.stringify(objekt)), new CompressionStream('gzip'));
    const geheim = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await schluessel(passwort, salz, RUNDEN), klar);
    return { v: 1, runden: RUNDEN, salz: b64(salz), iv: b64(iv), daten: b64(new Uint8Array(geheim)) };
  }
  // Wirft bei falschem Passwort oder veränderten Daten einen Fehler
  async function auf(p, passwort) {
    const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(p.iv) }, await schluessel(passwort, ub64(p.salz), p.runden), ub64(p.daten));
    return JSON.parse(new TextDecoder().decode(await strom(klar, new DecompressionStream('gzip'))));
  }
  g.Tresor = { zu, auf };
})(globalThis);
