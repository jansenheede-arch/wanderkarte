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

## Weltkieker – der sprechende Globus

Eigenständige Web-App im Ordner `globus/`: https://jansenheede-arch.github.io/wanderkarte/globus/

Globus mit dem Finger drehen und zoomen, Land antippen, Zahl 1 bis 10 drücken (Land, Stadt, Sprache, Tiere, Essen, Orte, Staunen, Flagge, Feste, Quiz). Dazu ein Suchspiel. Alle Sätze sind mit einer freundlichen Computerstimme vorab eingesprochen (`globus/ton/`). Bereits angehörte Länder laufen auch offline.

Texte ändern: `globus/build/laender.txt` oder `laender2.txt` bearbeiten, dann in `globus/build` `npm install --ignore-scripts && npm run build`, `node saetze.mjs` und `ton.py` ausführen (Anleitung oben in der Datei; nur neue Sätze werden gesprochen). Danach beide Versionsnummern in `globus/sw.js` erhöhen.
Quellen: Natural Earth / world-atlas, world-countries (ODbL), Unicode CLDR; Bibliotheken siehe `globus/vendor/LIZENZEN.txt`.

Daten Paddsööker: © OpenStreetMap-Mitwirkende, waymarkedtrails.org, BRouter, FOSSGIS-OSRM, Nominatim, Wikipedia.

[Impressum, Datenschutz, Quellen & Lizenzen](https://jansenheede-arch.github.io/wanderkarte/impressum.html)
