# DEV-box

Die zentrale Werkzeugkiste für alle meine Apps: gleiche Entwicklerstandards, gleiche Tests, gleiche Diagnose.

**Jedes neue Projekt startet hier:**

```bash
git clone --depth 1 https://github.com/heldmanc/DEV-box
node DEV-box/scripts/bootstrap.mjs ./meine-app --repo heldmanc/meine-app --name "Meine App"
```

Damit bekommt die App:
- **Regeln & Definition of Done** (`CLAUDE.md`) — Test zuerst, alles grün vor dem Push, Datenschutz, Handy zuerst
- **Leitfaden für Chats** (`skills/app-dev-standards/CHATS.md`): erst Konzept, dann selbstständig bis nach `main`
- **Tests**: Unit-Tests und End-to-End-Tests auf Android, Desktop und iPhone (WebKit, in CI)
- **Automatische Prüfung** bei jedem Push (GitHub Actions) und eine Push-Sperre bei roten Tests
- **Bausteine** (`bausteine/`): Benachrichtigungen, Feedback per Sprache, Verbindung zum Heimserver
- **Diagnose** in der App mit „Fehlerbericht an Claude senden“ (vorausgefülltes GitHub-Issue, nur Technik)
- **Entwickler-Skills** für Claude: unsere Standards plus TDD, systematisches Debugging, Verifikation, Planung, Code-Review, Web-App-Tests, Frontend-Design, Skill-Erstellung (Quellen und Lizenzen: `skills/external/SOURCES.md`)

Fehlerberichte aus allen Apps in `APPS.md` werden täglich geprüft und behoben.
