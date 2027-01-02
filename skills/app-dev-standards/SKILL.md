---
name: app-dev-standards
description: Use whenever building, changing or debugging any of Constantin's apps (repos under github.com/heldmanc): start from heldmanc/DEV-box, follow its Definition of Done, tests, CI and in-app diagnostics that report to GitHub issues.
---

# App development standards (all apps on github.com/heldmanc)

**Zentrale Anlaufstelle ist das Repo [heldmanc/DEV-box](https://github.com/heldmanc/DEV-box).** Dort liegen die Regeln, die Vorlagen, das Bootstrap-Skript und die übernommenen Entwickler-Skills. Referenz-App mit allem im Einsatz: `heldmanc/CH-journal-`.

**Wie ein Chat arbeitet,** was er allein entscheidet und was Constantin entscheidet, steht in [`CHATS.md`](CHATS.md) neben dieser Datei. Vor jedem Ticket lesen.

## 0. Erster Schritt in jeder Sitzung an einer App
1. DEV-box klonen bzw. aktualisieren (`git clone --depth 1 https://github.com/heldmanc/DEV-box`) und `CLAUDE.md` dort lesen — sie hat Vorrang vor älteren Kopien.
2. App-Repo klonen/pullen, dessen `CLAUDE.md` lesen.
3. **Offene Diagnose-Berichte zuerst:** `curl -s "https://api.github.com/repos/heldmanc/<REPO>/issues?state=open&per_page=20"` (Titel beginnt mit `Diagnose`) und den letzten CI-Lauf `…/actions/runs?per_page=1`. Constantin in ein, zwei Sätzen sagen, was offen ist, und das zuerst beheben (fehlschlagender Test → Fix → `Fixes #<n>`).

## 1. Neues Projekt oder App ohne Standards
`node <DEV-box>/scripts/bootstrap.mjs <app-ordner> --repo heldmanc/<REPO> --name "<App-Name>"` holt CLAUDE.md mit DoD, Testgerüst (Unit + Playwright für Android, Desktop, iPhone/WebKit in CI), CI-Workflow, Pre-Push-Hook, PR-Vorlage, `src/diagnostics.js` und alle Skills nach `.claude/skills/`. Danach die App in `APPS.md` der DEV-box eintragen.

## 2. Ablauf jeder Änderung
1. Test zuerst (Skill `test-driven-development`); Bugfix → Regressionstest, der ohne Fix fehlschlägt. Fehlersuche mit `systematic-debugging`.
2. Kleinste Änderung, die grün macht.
3. `npm test` komplett grün; nie Tests überspringen oder abschwächen. Vor „fertig“: `verification-before-completion` (echte Befehlsausgabe statt Behauptung).
4. App-Version und Service-Worker-Cache-Namen gemeinsam erhöhen. Ausnahme: Vergibt ein Release-Test die Version, wie in home-server, ändert der Chat sie nie.
5. Commit: was sich für den Nutzer ändert und warum; Push nur grün (Hook); CI danach prüfen.

**Branches und Releases** (Constantins Wunsch vom 23.12.2026: immer sofort veröffentlichen): kurzer Branch (`feature/…`, `fix/…`) → Tests grün → sofort nach `main` → Release je Version. Ausnahmen nur nach `CHATS.md`, Abschnitt 3, und der `CLAUDE.md` des Repos. Keine langlebigen Release-Branches, Fehler vorwärts reparieren. Apps auf dem Heimserver kommen über Releases in `heldmanc/home-server` von selbst auf seinen Mac: `bausteine/updates/README.md`. Dateien zum Herunterladen nur noch, solange das nicht eingerichtet ist.

**Neue Apps** gehören auf den Heimserver und müssen dort ohne Code sofort nutzbar sein: `app.json`, eigenes Manifest und Symbol, Anmeldung über Tailscale (`bausteine/startseite/README.md`).

**Ticket-Text nach agiler Vorlage** (Constantins Wunsch vom 24.12.2026): Kontext, Wortlaut, Nutzen, Akzeptanzkriterien als Liste mit `- [ ]`, Ressourcen (Dateien, Bausteine, Tests, verwandte Tickets, Links), Rahmen, Nicht dabei, Offene Fragen, Aufwand; bei Fehlern dazu Schritte, Erwartet, Tatsächlich. Wer das Ticket umsetzt, kennt den Chat nicht: Alles, was zur Lösung nötig ist, steht im Ticket. Nichts erfinden. `scripts/ticket.mjs` in home-server zeigt die Vorlage und lehnt Unvollständiges ab.

**Sparsam lesen:** Vor dem Öffnen `wc -c` oder `grep -n`, dann nur die nötigen Zeilen. Gebaute und sehr große Dateien nie ganz lesen, Ausgaben kürzen, bei Tests nur Zusammenfassung und Fehler.

## 3. Definition of Done
- Anforderung erfüllt und durch Tests abgedeckt; Bugfixes mit Regressionstest
- Unit + E2E grün lokal und in CI (android, desktop, iphone)
- Keine Konsolenfehler
- Datenschutz: Inhalte bleiben auf dem Gerät, verschlüsselt gespeichert (Ausnahme nur mit Grund in der `CLAUDE.md` der App); keine neuen Netz-Hosts außerhalb der CSP; flüchtige Daten (Transkripte, Chats) nur so lange wie nötig
- Handy zuerst: 360 px ohne seitliches Scrollen, hell + dunkel, Tippziele ≥ 40 px, nichts unter der unteren Navigation, Eingaben überleben Neuzeichnen, App lädt nie von selbst neu
- Speicher schonen: nie zwei schwere Modelle gleichzeitig, kleine Modelle auf Handys, Absturz-Merker mit Rückfall
- Fehler sichtbar: Status je Verarbeitungsschritt, Fehler ins Diagnose-Protokoll, nie nur Toast
- README und CLAUDE.md aktuell
- Auf `main`, und das Ticket zeigt es: `CHATS.md`, Abschnitt 6

## 4. Diagnose-Standard
`src/diagnostics.js` aus der Vorlage: `createDiagnostics({ repo, version, info })` → `logErr`, `text`, `reportUrl`, `pending`, `markReported`; `crashMarker(name)`. In den Einstellungen „Diagnose“ mit Text, **„Fehlerbericht an Claude senden“** (vorausgefülltes, öffentliches GitHub-Issue, nur Technik) und Kopieren; nach neuen Fehlern fragt die Startseite einmal. **Läuft die App auf dem Heimserver, meldet sie neue Fehler von selbst** (Constantins Wunsch vom 23.12.2026): `POST /api/report` mit `{ app, title, body }`, gleiche Adresse. Der Mac legt das Issue an, der Schlüssel liegt nur dort. Antwort `sent: false` → wie bisher fragen. Nur Technik, nie Inhalte; „Mac nicht erreichbar“ und „nichts gehört“ sind keine Fehler. Vorlage: `autoReport` und `home.js` im Bullet Journal. Keine Tokens im Client, keine fremden Fehler-Tracker ohne Constantins ausdrücklichen Wunsch.

**Bausteine zuerst:** Vor jeder neuen Funktion in `bausteine/README.md` nachsehen, ob es sie schon gibt. Neue Funktionen als Baustein bauen (Constantins Wunsch vom 23.12.2026). Jede App auf dem Heimserver hat die Feedback-Blase.

## 5. Weitere Skills (in DEV-box/skills/external, Lizenzen siehe SOURCES.md)
`test-driven-development`, `systematic-debugging`, `verification-before-completion`, `writing-plans`, `brainstorming`, `requesting-code-review`, `receiving-code-review` (obra/superpowers, MIT) · `webapp-testing`, `frontend-design`, `skill-creator` (anthropics/skills, Apache 2.0). Bei Widerspruch gelten diese Regeln hier.

## 6. Rückmeldung an Constantin
Er spricht oft per Sprache und will nach Updates kurze Berichte: was sich für ihn ändert, ob Tests/CI grün sind, was auf seinem echten Gerät nicht testbar war, Fragen einzeln nacheinander, jede mit Vorschlag.
