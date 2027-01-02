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

Das Wichtigste der letzten 24 Stunden aus Emsland, Deutschland, Russland, Indien, Südkorea, China und Amerika: gemischt oder je Land, als Sendung mit höchstens 15 Minuten, dazu TV-Videos, Zeitungen und Zeitschriften nach Land und Rubrik sowie Sport. Oben steht das Wetter für 21 Tage (`nachrichten/build/wetter.mjs`, Open-Meteo; die letzten Tage nur als Trend). Der Bereich „KI“ zeigt Neues aus China und Amerika zu KI, Autos, Robotern und Technik sowie den Vergleich „Wer kann was?“ (Noten von 1 bis 10 je Fähigkeit, gestrichelt = geschätzt; von Hand gepflegt in `nachrichten/ki.js`, dort stehen auch Regeln und Grundlagen, neueste Modelle automatisch über `build/modelle.mjs`).

`.github/workflows/nachrichten.yml` sammelt stündlich (`nachrichten/build/sammeln.mjs`), übersetzt Englisch, Russisch, Hindi, Koreanisch und Chinesisch mit Opus-MT ins Deutsche und legt das Ergebnis verschlüsselt im Zweig `nachrichten-daten` ab. Das Passwort (mindestens 12 Zeichen) steht nur im Actions-Secret `NACHRICHTEN_PASSWORT`; ohne das Secret wird nichts abgelegt. Das läuft erst, wenn die Datei auf `main` liegt. Quellen ändern: `nachrichten/build/quellen.mjs`. Alle 59 Tage nimmt `.github/workflows/nachrichten-quelle.yml` die nächste funktionierende Quelle aus der Warteliste in `nachrichten/build/zusatz.json` auf und speichert das in `main`; Warteliste dort verlängern oder umsortieren. Nach Änderungen an der App `V` in `nachrichten/sw.js` erhöhen.

## Futtern wie bei Muttern – Speisekarten der Umgebung

Eigenständige Web-App im Ordner `speisekarten/`: https://jansenheede-arch.github.io/wanderkarte/speisekarten/

Speisekarten mit Preisen im Umkreis von 25 km um Neuheede, gegliedert nach Art der Küche. Suche über alle Betriebe (Gericht, Restaurant oder Ort; `speisekarten/suche.js`) mit Vorschlägen beim Tippen (`speisekarten/vorschlag.js`), nur Betriebe in Deutschland, und in jeder einzelnen Karte.

`.github/workflows/speisekarten.yml` prüft montags und donnerstags alle Karten (`speisekarten/build/sammeln.mjs`): Betriebe aus OpenStreetMap, Gerichte und Preise von der Website des Betriebs (Seiten, PDF und per Texterkennung auch Bilder, robots.txt wird beachtet). Fehlt die Website in OpenStreetMap, werden naheliegende Domains probiert. Das Ergebnis liegt im Zweig `speisekarten-daten`; geänderte Preise zeigt die App 90 Tage lang mit dem alten Preis. Lässt sich eine Karte nicht lesen, bleibt der letzte Stand mit seinem Prüfdatum höchstens 60 Tage stehen. Das läuft erst, wenn die Datei auf `main` liegt.

Betrieb berichtigen, umsortieren oder ausblenden: `speisekarten/build/zusatz.json` (Kennung aus der Adresszeile der App, z. B. `"n123": {"web": "https://…", "art": "Fisch", "weg": true}`). Fehlende Betriebe stehen dort unter `neu`. Hat ein Betrieb keine eigene Karte im Netz, liest `"emsland": "…"` seine Seite bei speisen.emsland.app; stehen dort nur Fotos, gilt die Abschrift in `speisekarten/build/karten/`. Meldet der Lauf „NEUE FOTOS“, die Abschrift erneuern. `speisekarten/daten.json` ist nur der mitgelieferte Anfangsstand. Prüfen mit `npm test` in `speisekarten/build`. Nach Änderungen an der App `V` in `speisekarten/sw.js` erhöhen.

## Angebote der Umgebung

Eigenständige Web-App im Ordner `angebote/`: https://jansenheede-arch.github.io/wanderkarte/angebote/

Supermarkt-Angebote im Umkreis von 25 km um Neuheede, nach Betreiber gebündelt. Lieblingsmarken („Kiste Becks Bier“, „Nutella“) werden nur im Browser gespeichert; beim Öffnen steht oben, wo sie im Angebot sind (Vergleich: `angebote/passen.js`).

`.github/workflows/angebote.yml` liest jeden Morgen ALDI, Lidl, Combi und Kaufland (`angebote/build/sammeln.mjs`, Leser je Händler in `lesen.mjs`, robots.txt wird beachtet) und legt das Ergebnis im Zweig `angebote-daten` ab. EDEKA, Netto, Marktkauf und weitere weisen Programme ab oder zeigen keine lesbaren Preise, dort steht nur ein Link. Das läuft erst, wenn die Datei auf `main` liegt. Märkte und Ketten: `angebote/build/maerkte.mjs`. Getränkesorten und Größen (Kiste, 6er-Träger, große Flasche) für die Filter erkennt `getraenk` in `angebote/passen.js`. Vorschläge beim Eintippen einer Lieblingsmarke: `angebote/vorschlag.js`, Sorten je Marke in `angebote/sorten.js`. Märkte in den Niederlanden bleiben außen vor. Prüfen mit `npm test` in `angebote/build`. Nach Änderungen an der App `V` in `angebote/sw.js` erhöhen.

Daten Paddsööker: © OpenStreetMap-Mitwirkende, waymarkedtrails.org, BRouter, FOSSGIS-OSRM, Nominatim, Wikipedia.

[Impressum, Datenschutz, Quellen & Lizenzen](https://jansenheede-arch.github.io/wanderkarte/impressum.html)
