# {{APP_NAME}} — engineering rules

Erstellt aus **heldmanc/DEV-box** (zentrale Standards für alle Apps). Bei Fragen zu Regeln, Werkzeugen
oder Skills gilt immer der aktuelle Stand dort: https://github.com/heldmanc/DEV-box

## Erste Schritte in jeder Sitzung
1. `git pull`, diese Datei und `.claude/skills/app-dev-standards/CHATS.md` lesen: erst Konzept, dann selbstständig bis nach `main`, und was Constantin entscheidet.
2. **Offene Diagnose-Berichte zuerst:** `curl -s "https://api.github.com/repos/{{REPO}}/issues?state=open&per_page=20"` — Titel mit `Diagnose` kommen aus dem Bericht-Knopf der App. Jeden als fehlschlagenden Test nachstellen, beheben, Commit mit `Fixes #<n>`.
3. Letzten CI-Lauf prüfen: `curl -s "https://api.github.com/repos/{{REPO}}/actions/runs?per_page=1"`.

## Architektur
| Datei | Aufgabe |
|---|---|
| `src/diagnostics.js` | Diagnose-Standard (aus DEV-box): `logErr`, `text`, `reportUrl`, `crashMarker` |
| `tests/unit/` | `node:test` für reine Logik |
| `tests/e2e/` | Playwright, eine Spec pro Bereich; Android (Pixel 7) + Desktop lokal, zusätzlich iPhone/WebKit in CI (Specs mit `@mic` im Namen ausgenommen) |
| _ergänzen_ | |

## Ablauf für jede Änderung
1. Zuerst den Test schreiben, der das gewünschte Verhalten beschreibt (Bugfix: Regressionstest, der ohne Fix fehlschlägt).
2. Kleinste Änderung, die ihn grün macht.
3. `npm test` komplett grün. Nie Tests überspringen, `.only` oder abschwächen; war ein Test falsch, im Commit begründen.
4. App-Version und Service-Worker-Cache-Namen gemeinsam erhöhen.
5. Commit-Nachricht: was sich für den Nutzer ändert und warum. Push nur grün (Pre-Push-Hook: `npm run hooks`). CI danach prüfen.

6. Jede Änderung auf einem kurzen Branch (`feature/…`, `fix/…`), bei grünen Tests sofort nach `main`. Keine langlebigen Release-Branches. Apps auf dem Heimserver: Release nach `DEV-box/bausteine/updates/README.md`.
7. Jede Aufgabe hat ein Ticket nach der agilen Vorlage mit allem Kontext zur Lösung: `DEV-box/bausteine/README.md`, Abschnitt „Tickets“.
8. **Sparsam lesen:** Vor dem Öffnen `wc -c` oder `grep -n`, dann nur die nötigen Zeilen. Gebaute und sehr große Dateien nie ganz lesen, Ausgaben kürzen, bei Tests nur Zusammenfassung und Fehler.

## Definition of Done
- Anforderung erfüllt und durch automatisierte Tests abgedeckt; Bugfixes mit Regressionstest
- Unit + E2E grün, lokal und in CI (android, desktop, iphone)
- Keine Fehler in der Browser-Konsole (Fixture schlägt sonst fehl)
- Datenschutz: Nutzerinhalte bleiben auf dem Gerät und sind gespeichert verschlüsselt; keine neuen Netz-Hosts außerhalb der CSP; flüchtige Daten (Transkripte, Chats) nur so lange wie nötig
- Handy zuerst: 360 px ohne seitliches Scrollen, hell + dunkel, Tippziele ≥ 40 px, nichts unter der unteren Navigation, Eingaben überleben Neuzeichnen, die App lädt nie von selbst neu
- Speicher auf dem Handy schonen: nie zwei schwere Modelle gleichzeitig, kleine Modelle als Standard, Absturz-Merker (`crashMarker`) mit automatischem Rückfall
- Fehler sichtbar: jeder Verarbeitungsschritt zeigt seinen Stand, Fehler landen im Diagnose-Protokoll, nie nur in einem Toast
- Diagnose: Einstellungen → „Diagnose“ mit Text, „Fehlerbericht an Claude senden“ (vorausgefülltes GitHub-Issue) und Kopieren; nach neuen Fehlern fragt die Startseite einmal nach
- README und diese Datei aktuell

## Befehle
- `npm test` · `npm run test:unit` · `npm run test:e2e` · `npm run serve` (http://localhost:4173) · `npm run hooks`
