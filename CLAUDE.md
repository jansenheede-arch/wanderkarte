# Hinweise für Claude

Sammlung eigenständiger Web-Apps (PWA) in schlichtem HTML, CSS und JavaScript, ohne Build-Schritt. Was jede App kann und wie man Inhalte ändert, steht in `README.md`; vor Änderungen den Abschnitt der betroffenen App lesen.

Mit dem Nutzer Deutsch sprechen, einfach und ohne Fachbegriffe. Oberfläche, Kommentare und Commit-Nachrichten sind ebenfalls deutsch.

## Doku aktuell halten

Gehört zu jeder Änderung und in denselben Commit:

- `README.md`: wenn Funktionen, Dateien, Datenquellen, Zeitpläne oder Befehle neu sind, sich ändern oder wegfallen. Eine neue App bekommt einen eigenen Abschnitt.
- `CLAUDE.md` (diese Datei): wenn sich Aufbau, Prüfbefehle oder Arbeitsregeln ändern, oder wenn der Nutzer eine dauerhafte Regel nennt.
- Vor dem Commit prüfen, ob genannte Dateien und Befehle noch stimmen. Veraltetes ersetzen, nicht ergänzen.

Dauerhaftes Wissen gehört in diese beiden Dateien, nicht nur in den Chat oder in lokale Dateien: Cloud-Sitzungen sehen nur, was im Repository liegt.

## Apps

| Ordner | App | Prüfen | Version |
|---|---|---|---|
| Hauptordner | Paddsööker (Karte) | – | `V` in `sw.js` |
| `globus/` | Die Urlauber auf Tour | – | `V`, `TON`, `VIDEO` in `globus/sw.js` |
| `fitness/` | Flott | `node fitness/test.mjs` | `V`, `CLIPS` in `fitness/sw.js` |
| `nachrichten/` | Nachrichten (mit Passwort) | `npm test` in `nachrichten/build` | `V` in `nachrichten/sw.js` |
| `speisekarten/` | Futtern wie bei Muttern | `npm test` in `speisekarten/build` | `V` in `speisekarten/sw.js` |
| `angebote/` | Angebote der Umgebung | `npm test` in `angebote/build` | `V` in `angebote/sw.js` |

Vor `npm test` einmal `npm ci --ignore-scripts` im selben Ordner.

## Regeln

- Nach jeder Änderung an einer App `V` in ihrer `sw.js` hochzählen, sonst sehen Nutzer die alte Fassung. `TON`, `VIDEO` und `CLIPS` nur, wenn sich vorhandene Töne oder Videos ändern.
- `main` ist sofort öffentlich (GitHub Pages).
- Die Zweige `nachrichten-daten`, `speisekarten-daten` und `angebote-daten` schreiben die Workflows in `.github/workflows/` neu; dort nichts von Hand ändern und sie nicht zusammenführen.
- Das Repository ist öffentlich: keine Passwörter, Schlüssel oder privaten Angaben hineinschreiben, auch nicht in MD-Dateien. Das Nachrichten-Passwort steht nur im Actions-Secret `NACHRICHTEN_PASSWORT`.
