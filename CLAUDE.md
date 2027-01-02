# DEV-box — zentrale Entwicklerstandards für alle Apps von heldmanc

Jedes neue Projekt holt sich zuerst hier die Werkzeuge, Regeln und Skills. Bestehende Apps richten sich nach dem aktuellen Stand hier.

## Für ein neues Projekt
1. Diese Datei und `skills/app-dev-standards/SKILL.md` lesen.
2. `node scripts/bootstrap.mjs <app-ordner> --repo heldmanc/<REPO> --name "<App-Name>"`
3. App in `APPS.md` eintragen (wird von der stündlichen Diagnose-Prüfung genutzt).
4. In der App gelten dann deren `CLAUDE.md` (aus `template/`) und die Skills unter `.claude/skills/`.

## Inhalt
| Pfad | Zweck |
|---|---|
| `skills/app-dev-standards/` | Unsere Regeln: Ablauf, Definition of Done, Diagnose-Standard (hat Vorrang) |
| `skills/app-dev-standards/CHATS.md` | Leitfaden für Chats: Ablauf vom Konzept bis `main`, was sie allein entscheiden und was Constantin entscheidet |
| `skills/external/` | Übernommene Entwickler-Skills mit Lizenz (`SOURCES.md`) |
| `template/` | Dateien für neue Apps: CLAUDE.md, Tests, CI, Hook, PR-Vorlage, `src/diagnostics.js` |
| `scripts/bootstrap.mjs` | Kopiert die Vorlage + Skills in ein App-Repo, ersetzt Platzhalter, überschreibt nichts |
| `APPS.md` | Alle Apps, die hierauf aufbauen |
| `tests/` | Tests für Bootstrap und Diagnose-Modul |

## Änderungen an der DEV-box selbst
- Gleiche Regeln wie für Apps: Test zuerst, `npm test` grün, Push nur grün (`npm run hooks`), CI prüfen.
- Eine Regeländerung hier → in `skills/app-dev-standards/SKILL.md` **und** `template/CLAUDE.md` nachziehen; danach bei den Apps aus `APPS.md` übernehmen (eigener Commit pro App).
- Externe Skills nur unverändert übernehmen, mit Lizenz und Stand in `skills/external/SOURCES.md`.
