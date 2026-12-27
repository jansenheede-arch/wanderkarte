/* Passwortschutz: Die App startet erst nach dem richtigen Passwort. Hier steht nur ein gesalzener Prüfwert, nie das Passwort.
   Je Gerät einmal nötig. Neues Passwort: SALZ und PRUEF ersetzen, dann fragt jedes Gerät wieder. */
(() => {
  const SALZ = '1d10e11dd4bb24bc5ca699bb7a89e04b', PRUEF = 'c9f8670d69e7fb6d693d8475c029973cf8b5785a991dab65f9d61049a044b262', MERK = 'flott-schloss';
  const los = () => ['daten', 'rechnen', 'coach', 'bewegung', 'anleitung', 'klang', 'kurse', 'app'].forEach(n => { const s = document.createElement('script'); s.src = n + '.js'; s.async = false; document.body.append(s); });
  let offen = false; try { offen = localStorage.getItem(MERK) === PRUEF; } catch { /* kein Speicher: jedes Mal fragen */ }
  if (offen) return los();
  const app = document.getElementById('app');
  app.innerHTML = `<div class="start"><form class="innen" id="schloss" style="padding-top:calc(env(safe-area-inset-top) + 18vh)"><h1>Flott</h1><p class="leise" style="margin:8px 0 22px">Diese App ist privat. Gib das Passwort ein. Auf diesem Gerät brauchst du es nur einmal.</p><label class="feld"><span>Passwort</span><input name="pw" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required></label><p class="fehler" role="alert" hidden></p><button class="taste breit knopfende">Öffnen</button><p class="mitte klein" style="margin-top:14px"><a class="text" href="impressum.html">Impressum und Datenschutz</a></p></form></div>`;
  const f = document.getElementById('schloss'), feld = f.elements.pw, taste = f.querySelector('button'), fehler = f.querySelector('.fehler');
  const sag = t => { fehler.textContent = t; fehler.hidden = !t; };
  f.addEventListener('submit', async e => {
    e.preventDefault(); if (taste.disabled) return; sag(''); taste.disabled = true; taste.textContent = 'Wird geprüft';
    try {
      const roh = new TextEncoder().encode(feld.value.toLowerCase().replace(/[^a-z0-9]/g, '')), k = await crypto.subtle.importKey('raw', roh, 'PBKDF2', false, ['deriveBits']);
      const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(SALZ.match(/../g), x => parseInt(x, 16)), iterations: 600000 }, k, 256);
      if ([...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') === PRUEF) { try { localStorage.setItem(MERK, PRUEF); } catch { /* fragt beim nächsten Mal wieder */ } app.innerHTML = ''; return los(); }
      sag('Das Passwort stimmt nicht.'); feld.select();
    } catch { sag('Die Prüfung ist auf diesem Gerät nicht möglich. Öffne die App über ihre https-Adresse.'); }
    taste.disabled = false; taste.textContent = 'Öffnen';
  });
})();
