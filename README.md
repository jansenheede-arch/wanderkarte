# Paddsööker

Web-App (PWA) für Wander- und Radrouten im Emsland, in NRW, rund um Bourtange/Sellingen, in Westerwolde und Groningen.

**App öffnen:** https://jansenheede-arch.github.io/wanderkarte/

Auf dem iPhone in Chrome oder Safari öffnen → Teilen → „Zum Home-Bildschirm“.

- Markierte Wander- und Radwege (OpenStreetMap / Waymarked Trails), Suche nach Routennamen
- GPS-Standort mit Folgen- und Kompassmodus
- Routenplaner zu Fuß / Rad mit Höhenprofil, Speichern, GPX-Export und -Import
- Navigation entlang einer Route, Streckenaufzeichnung
- Eigene Markierungen mit Notiz und Foto
- Besondere Orte in der Nähe mit Bildern (Wikipedia)

## Die Urlauber auf Tour – der sprechende Globus

Zu jedem Beitrag läuft ein Zeichentrickfilm (`globus/film.js`). Welche Figur zu welchem Wort erscheint, steht dort in `FIGUREN`; neue Figuren holt `node build/film.mjs`. Dazu passen echte Videos von Wikimedia Commons (`VIDEOS` in `film.js`, Dateien in `globus/video/`, Urheber und Lizenzen in `globus/daten/videos.json`), zugeschnitten mit `build/videos.py`. Wird ein Video ausgetauscht, `VIDEO` in `sw.js` hochzählen.

Eigenständige Web-App im Ordner `globus/`: https://jansenheede-arch.github.io/wanderkarte/globus/

Globus mit dem Finger drehen und zoomen, Land antippen, auf eines von zwölf Bildern tippen (Land, Stadt, Sprache, Tiere, Dinos, Essen, Orte, Staunen, Schätze, Flagge, Feste, Quiz). Dazu ein Suchspiel. Alle Sätze sind mit einer freundlichen Computerstimme vorab eingesprochen (`globus/ton/`). Bereits angehörte Länder laufen auch offline.

Texte ändern: `globus/build/laender.txt`, `laender2.txt` oder `laender3.txt` bearbeiten, dann in `globus/build` `npm install --ignore-scripts && npm run build`, `node saetze.mjs` und `ton.py` ausführen (Anleitung oben in der Datei; nur neue Sätze werden gesprochen). Danach beide Versionsnummern in `globus/sw.js` erhöhen.
Quellen: Natural Earth / world-atlas, world-countries (ODbL), Unicode CLDR; Bibliotheken siehe `globus/vendor/LIZENZEN.txt`.

## Flott – Kalorien, Gewicht und Training

Eigenständige Web-App im Ordner `fitness/`: https://jansenheede-arch.github.io/wanderkarte/fitness/

Kalorientagebuch mit rund 300 Lebensmitteln, Barcode-Scanner und Markensuche (Open Food Facts), Abnehmziel mit Tagesbedarf, Gewichtsverlauf, Trainingspläne für Studio und zu Hause mit Satzprotokoll und Pausenuhr, Joggen, Wandern und 36 weitere Aktivitäten, Wasser und Intervallfasten. Alle Angaben bleiben auf dem Gerät.

Zwei Trainerinnen (`fitness/trainerin.js`, Daten in `fitness/3d/`) laufen gegenläufig als drehbare 3D-Figuren mit three.js; sie schwitzen mit der
Trainingszeit und wischen sich die Stirn ab. Ohne WebGL erscheinen die Clips aus `fitness/clips/`. Anleitungen stehen in
`fitness/anleitung.js`.

Der Coach (`fitness/coach.js`) berechnet Gewichte, Sätze und Pausen aus den gespeicherten Trainings, ohne Server. Geführte Kurse (Yoga, Pilates, Dehnen, Latin-Tanz, Bauch-Beine-Po, Beckenboden) stehen in `fitness/bewegung.js`, die Clips in `fitness/clips/`. Der Pausen-Gong (`fitness/klang.js`) ist eine Tonspur und läuft deshalb auch im Hintergrund. Apple Health ist über Kurzbefehle angebunden (`fitness/kurse.js`).

Lebensmittel, Aktivitäten und Übungen ändern: `fitness/daten.js`. Formeln: `fitness/rechnen.js`. Prüfen mit `node fitness/test.mjs`. Danach die Versionsnummer in `fitness/sw.js` erhöhen.

## Nachrichten

Private Web-App mit Passwort im Ordner `nachrichten/`: https://jansenheede-arch.github.io/wanderkarte/nachrichten/

Das Wichtigste der letzten 24 Stunden aus Emsland, Deutschland, Russland, Indien, Südkorea, China und Amerika: gemischt oder je Land, als Sendung mit höchstens 15 Minuten, dazu TV-Videos, Zeitungen und Zeitschriften nach Land und Rubrik sowie Sport. Der Bereich „KI“ zeigt Neues aus China und Amerika zu KI, Autos, Robotern und Technik.

`.github/workflows/nachrichten.yml` sammelt stündlich (`nachrichten/build/sammeln.mjs`), übersetzt Englisch, Russisch, Hindi, Koreanisch und Chinesisch mit Opus-MT ins Deutsche und legt das Ergebnis verschlüsselt im Zweig `nachrichten-daten` ab. Das Passwort (mindestens 12 Zeichen) steht nur im Actions-Secret `NACHRICHTEN_PASSWORT`; ohne das Secret wird nichts abgelegt. Das läuft erst, wenn die Datei auf `main` liegt. Quellen ändern: `nachrichten/build/quellen.mjs`. Alle 59 Tage nimmt `.github/workflows/nachrichten-quelle.yml` die nächste funktionierende Quelle aus der Warteliste in `nachrichten/build/zusatz.json` auf und speichert das in `main`; Warteliste dort verlängern oder umsortieren. Nach Änderungen an der App `V` in `nachrichten/sw.js` erhöhen.

## Filmsnieder – Videos schneiden am PC

Eigenständige Web-App im Ordner `schnitt/`: https://jansenheede-arch.github.io/wanderkarte/schnitt/

Für Edge und Chrome unter Windows, dort über das Installieren-Symbol in der Adresszeile auch als eigenes Programm. Teilen, kürzen, umsortieren, Tempo, Überblendungen, Farben, Texte und Musik; speichert als MP4 (H.264/AAC) bis 4K. Videos werden nicht hochgeladen, Projekte liegen in der Datenbank des Browsers.

`kern.js` rechnet Zeitleiste und Ton (prüfen mit `node schnitt/test.mjs`), `bild.js` zeichnet jedes Einzelbild für Vorschau und Export, `export.js` schreibt die MP4-Datei, `app.js` ist die Oberfläche. Alles in einer einzigen Datei zum Doppelklicken: `node schnitt/build/einzeldatei.mjs Filmsnieder.html`. Nach Änderungen `V` in `schnitt/sw.js` erhöhen. Bibliotheken: `schnitt/vendor/LIZENZEN.txt`.

Daten Paddsööker: © OpenStreetMap-Mitwirkende, waymarkedtrails.org, BRouter, FOSSGIS-OSRM, Nominatim, Wikipedia.

[Impressum, Datenschutz, Quellen & Lizenzen](https://jansenheede-arch.github.io/wanderkarte/impressum.html)
