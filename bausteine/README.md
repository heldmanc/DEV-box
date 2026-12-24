# Bausteine

Fertige Funktionen für alle Apps. **Hier ändern**, dann in die Apps kopieren. Neue Funktionen, die mehr als eine App brauchen könnte, entstehen als Baustein.

| Baustein | Was er kann | Einbauen |
|---|---|---|
| `push/` | Benachrichtigungen aufs Handy, auch bei geschlossener App | Server: `createPush({ dir })` aus `push-server.mjs`, Wege `GET/POST/DELETE /api/push`, `POST /api/push/test`. Oberfläche: `push-client.js` → `AppPush()`. Service Worker: `importScripts('push-sw.js')`. Beispiel: Haushalt 2.4 |
| `feedback/` | Blase unten rechts: Idee oder Problem per Sprache oder Text melden, technische Protokolle gehen mit | `feedback-client.js` → `AppFeedback({ app, logs, person, view, bottom })`, danach `.show(true)`. Nie Nutzerinhalte in `logs` |
| `updates/` | Sofort veröffentlichen: grüne Tests auf `main` → Release → der Mac installiert es selbst | Regeln und Aufbau: `updates/README.md` |
| `startseite/` | App-Liste des Heimservers mit Suche, Sortieren, Filtern und „Auf den Home-Bildschirm“; neue Apps erscheinen von selbst | `startseite/README.md` |
| `gespraech/` | Freihändiges Gespräch: zuhören, Pause erkennen, Antwort satzweise vorlesen, antippen unterbricht | `sprechen.js` + `mic.js` → `createGespraech({ hoere, stimme, antworte, onState })`. Stimme: `POST /api/ai/say` am Heimserver. Zuerst im Journal |
| `geraete/` | Jedes Gerät einzeln anmelden und sperren, Bremse und Warnung bei falschen Codes | `createGeraete`, `createVersuche`. Zuerst im Haushalt |
| `anmeldung/` | Eigene Geräte über Tailscale erkennen, ohne Code | `startseite/README.md` |
| `uebung/` | Übe-Journal: Fragen nach dem Üben, kalter Test nach 1, 3, 7 und 21 Tagen, Plan für heute, Wochenrückblick | `naechsteFrage`, `stand`, `plan`, `woche` aus `uebung.mjs`. Zuerst für „Gitarre üben“ im Zettelkasten |
| `sicherheit/` | Findet Schlüssel und echte Daten im Repo | `node geheimnisse.mjs` in Actions, vor jedem Release |
| `heimserver/` | Brücke für Apps mit eigenem Server zu den Diensten des Heimservers | `createHeimserver({ app })` aus `heimserver.mjs` → `listen`, `feedback`, `report` |

## Dienste des Heimservers (gleiche Adresse, gekoppeltes Gerät)

| Weg | Zweck |
|---|---|
| `POST /api/ai/listen` | 16-Bit-Ton, 16 kHz, mono → `{ text }`. Nichts wird gespeichert |
| `POST /api/ai/say` | `{ text }` → Ton (WAV) mit der besten deutschen Stimme des Macs. Nichts wird gespeichert |
| `POST /api/ai/chat` | Antwort der KI auf dem Mac |
| `POST /api/report` | `{ app, title, body }` → öffentliches Diagnose-Issue, nur Technik |
| `POST /api/feedback` | `{ app, kind, text, person, view, logs }` → Ticket im privaten Repo |

## Tickets

Issues im privaten Repo `heldmanc/home-server` mit Label `feedback`, dazu `idee` oder `problem` und die App. Der Stand ist genau ein Label: `neu` → `konzept` (mit `konzept-da`, sobald das Konzept als Kommentar steht) → `freigegeben` → `in-arbeit` → `fertig` oder `abgelehnt`. Umgesetzt wird erst, was Christian freigegeben hat; Probleme sofort. Namen und Texte aus Tickets nie in öffentliche Repos übernehmen.

iPhone: Benachrichtigungen gehen nur in der App vom Home-Bildschirm und nur nach einem Tippen.
