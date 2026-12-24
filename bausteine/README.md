# Bausteine

Fertige Funktionen für alle Apps. **Hier ändern**, dann in die Apps kopieren. Neue Funktionen, die mehr als eine App brauchen könnte, entstehen als Baustein.

| Baustein | Was er kann | Einbauen |
|---|---|---|
| `push/` | Benachrichtigungen aufs Handy, auch bei geschlossener App | Server: `createPush({ dir })` aus `push-server.mjs`, Wege `GET/POST/DELETE /api/push`, `POST /api/push/test`. Oberfläche: `push-client.js` → `AppPush()`. Service Worker: `importScripts('push-sw.js')`. Beispiel: Haushalt 2.4 |
| `abgleich/` | Kleine Daten einer App auf allen Geräten gleich halten, auch ohne Verbindung zum Mac: sofort lokal, später nachreichen | `createAbgleich({ app, speicher: localStorage })` aus `abgleich.mjs` → `setze`, `wert`, `alle(präfix)`, `gleiche`, `onChange`. Nutzt `/api/data/<app>` am Heimserver. Viele kleine Schlüssel, die letzte Änderung gilt. Zuerst in „Rezepte“ |
| `kartenspeicher/` | Ein Speicher für alle Apps: Karten (Rezept, Song, Notiz) liegen im Zettelkasten, jede App in ihrem Bereich. Suche und Querverweise finden sie dort. Geht auch ohne Verbindung zum Mac; bei doppelter Änderung bleiben beide Fassungen | `karten-client.js` → `KartenAbgleich({ app, lesen, schreiben, neueId, log })`, nach jeder Änderung `.bald()`. Weg: `GET/PUT/DELETE /api/karten/<app>` am Heimserver, Karte = `{ title, text, daten }`. Service Worker darf `/api/` nie zwischenspeichern. Für Einstellungen und Haken `abgleich/` nehmen. Zuerst im Jazz ear trainer |
| `feedback/` | Blase unten rechts: Idee oder Problem per Sprache oder Text melden, technische Protokolle gehen mit | `feedback-client.js` → `AppFeedback({ app, logs, person, view, bottom })`, danach `.show(true)`. Nie Nutzerinhalte in `logs` |
| `updates/` | Sofort veröffentlichen: grüne Tests auf `main` → Release → der Mac installiert es selbst | Regeln und Aufbau: `updates/README.md` |
| `bilder/` | Fotos hochladen: speichern auf dem Mac, schräge Aufnahmen über vier Ecken gerade ziehen | Heimserver-Apps nutzen `PUT/GET/DELETE /api/bilder/<app>/<name>`, Apps mit eigenem Server `createBilder(ordner)` aus `bilder.mjs`. Ordner außerhalb von `daten/`, damit Sicherungen klein bleiben. Im Browser `entzerre`, `groesse`, `gueltig` aus `entzerren.js`. Oberfläche als Vorlage: `apps/malerei/eigene.js` im Heimserver |
| `startseite/` | App-Liste des Heimservers mit Suche, Sortieren, Filtern und „Auf den Home-Bildschirm“; neue Apps erscheinen von selbst | `startseite/README.md` |
| `gespraech/` | Freihändiges Gespräch: zuhören, Pause erkennen, Antwort satzweise vorlesen, antippen unterbricht | `sprechen.js` + `mic.js` → `createGespraech({ hoere, stimme, antworte, onState })`. Stimme: `POST /api/ai/say` am Heimserver. Zuerst im Journal. Nur kurz diktieren statt tippen: `diktat(knopf, feld, melde)` aus `aufnahme.js`, der Knopf liegt in einem offenen `<dialog>`. Zuerst in „Ideen“ |
| `geraete/` | Jedes Gerät einzeln anmelden und sperren, Bremse und Warnung bei falschen Codes | `createGeraete`, `createVersuche`. Zuerst im Haushalt |
| `gaeste/` | Eigener Lese-Zugang für andere Personen, getrennt vom eigenen | `createGaeste`, braucht `geraete`. Zuerst im Zettelkasten |
| `anmeldung/` | Eigene Geräte über Tailscale erkennen, ohne Code | `startseite/README.md` |
| `uebung/` | Übe-Journal: Fragen nach dem Üben, kalter Test nach 1, 3, 7 und 21 Tagen, Plan für heute, Wochenrückblick | `naechsteFrage`, `stand`, `plan`, `woche` aus `uebung.mjs`. Zuerst für „Gitarre üben“ im Zettelkasten |
| `sicherheit/` | Findet Schlüssel und echte Daten im Repo | `node geheimnisse.mjs` in Actions, vor jedem Release |
| `heimserver/` | Brücke für Apps mit eigenem Server zu den Diensten des Heimservers | `createHeimserver({ app })` aus `heimserver.mjs` → `listen`, `feedback`, `report` |
| `karten/` | Schneidet aus einer Markdown-Datei nach festen Regeln Kartenentwürfe und lernt aus Korrekturen. Enthält den Kartenstandard: ausführliche Karten mit Kern, Hintergrund, Erklärung, Beispiel, Einwänden, Zusammenhang, Merksatz und Frage | `pruefeKarte(karte)` nennt Verstöße gegen den Standard, `portionen(text)` teilt eine Karte zum Erzählen, `zerlege(md)`, `korrektur(vor, nach)` nach jeder Bestätigung speichern, `schneideauftrag(text, korrekturen)` nur an die KI auf dem Mac, `stand(korrekturen)` zeigt, ob es besser wird |
| `wissen/` | Holt mit Claude ein dichtes Wissenspaket als Markdown-Datei, die unverändert bleibt (braucht `karten/`), nur nach einem Okay je Anfrage, nur für freigegebene Themen, mit Meldung nach je 5 Euro und Warnung ab 10 Euro im Monat | Server: `createWissen({ dir, keyFile })` aus `wissen.mjs` → `vorschlagen` (schickt nichts), `freigeben` (nur nach einem Ja des Menschen), `ablehnen`, `paket` (kostenlos neu schneiden), `markdown`, `kosten`. `onMeldung` an die Benachrichtigung der App hängen, `limit` sperrt nur auf Wunsch. `lohntSich(...)` nennt einen Grund, eine Recherche vorzuschlagen. Karten sind Entwürfe; `herkunft` nennt Datum, Frage, gesendeten Text, Modell und den Stand „zusammengefasst“ |
| `verlauf/` | Eintrag und Geschichte getrennt: Änderungen nur mit Grund, alte Fassungen zurückholen, kurze Notizen, Querverweise mit Begründung, Entscheidungen ersetzen | Reine Funktionen aus `verlauf.mjs` für Browser und Server: `neu`, `merke`, `aendere`, `zurueck`, `verbinde`, `ersetze`, `daten`, `fassungen` |
| `wiederholen/` | Verteilte Abfrage in Sitzungen von 15 Minuten, Verständnisstufe, Vergleich von Selbsteinschätzung und Wissen | `createWiederholen()` aus `wiederholen.mjs` → `sitzung`, `bewerte`, dazu `stufe`, `einschaetzung`, `frageNach` (Art der Abfrage), `imThema` und `ZIELE` (Vorsatz je Thema). Abstände von ts-fsrs 5.4.2 (MIT, in `vendor/`). Die Schwelle von sieben Tagen für „sitzt“ ist unsere Festlegung |
| `gespraech/` | Wie der Gesprächspartner klingt: feste Grundpersönlichkeit, drei Tonlagen, Prüfung der Antworten vor dem Vorlesen | `anleitung('plaudern' oder 'schritt' oder 'podcast')` als Anweisung an die KI, `pruefe(text, modus)` nennt Gründe zum Neufragen, `saetze(text)` für schnelles Vorlesen, `dauer(text)` und `plan(minuten)` für gewünschte Längen |
| `routinen/` | Gewohnheiten und Challenges zum Abhaken mit Verlauf und Fortschritt, dazu die Übernahme aus der verschlüsselten Journal-Sicherung (nur Routinen und Challenges) | `neu`, `haken`, `heuteDran`, `stand`, `sageRoutinen`, `ausSicherung`, `uebernehmen` aus `routinen.mjs`; Angaben im Kartenfeld `daten`. Zuerst im Zettelkasten |
| `kalender/` | Monatsraster (Montag zuerst) zum Blättern | `monat('JJJJ-MM')` und `schiebe` aus `kalender.js`. Zuerst im Zettelkasten |
| `ueberblick/` | Gestufte Trefferliste (4, dann 6, dann alles) mit Filter und festen Plätzen für Neues und wenig Zitiertes | `ueberblick(funde, { stufe, filter, urteile, thema, regler })`, `einfluss`, `sollFragen` und `verbreitung(zitationen)` aus `ueberblick.mjs`. Zitationen immer über alle Ausgaben sammeln |
| `privat/` | Wer welche Karten sieht: du alles, Gäste und Claude nur freigegebene Themen, ohne Spuren privater Karten | Auf dem Server `ansicht(karten, themen, 'ich' oder 'gast' oder 'claude')` vor jeder Ausgabe. Neue Brücken bekommen `brueckenThemen(a, b)` |
| `stimme/` | Natürliche deutsche Stimme „Martin“ auf dem eigenen Mac, dazu Aussprache von Abkürzungen, Jahreszahlen und Fremdwörtern | `createStimme({ dir })`: `holen()` lädt das Modell einmal (326 MB, geprüft), `sprich(text, tempo)` gibt WAV oder `null`, dann die Mac-Stimme nehmen. Braucht `onnxruntime-node` und `espeak-ng` (GPL-3). Neue Fremdwörter in `FREMD` eintragen |
| `verbindungen/` | Querverweise über Stichwörter in ihrem Warum finden, auch über Themen hinweg | `sucheVerbindungen(karten, frage, { art, sichtbar })` aus `verbindungen.mjs`, passt zu `verlauf/`. `sichtbar` hält private Karten heraus |

## Dienste des Heimservers (gleiche Adresse, gekoppeltes Gerät)

| Weg | Zweck |
|---|---|
| `POST /api/ai/listen` | 16-Bit-Ton, 16 kHz, mono → `{ text }`. Nichts wird gespeichert |
| `POST /api/ai/say` | `{ text, tempo? }` → Ton (WAV). **Eine Stimme für alle Apps:** Sie kommt aus dem Zettelkasten und wird nur dort gewählt, sonst spricht die Mac-Stimme. Jede App liest über diesen Weg vor und lädt nie selbst ein Stimmmodell. Nur Deutsch, englische Texte spricht das Gerät. Nichts wird gespeichert |
| `POST /api/ai/chat` | Antwort der KI auf dem Mac |
| `POST /api/report` | `{ app, title, body }` → öffentliches Diagnose-Issue, nur Technik |
| `POST /api/feedback` | `{ app, kind, text, person, view, logs }` → Ticket im privaten Repo |

## Tickets

**Regel für jeden Chat:** Jede Entwicklungsaufgabe, jeder Fehler und jede neue Idee bekommt sofort ein Ticket, und sein Stand stimmt immer. Fehler zuerst festhalten, dann sofort und ohne Rückfrage beheben. Neue Funktionen erst nach Constantins Freigabe. Werkzeug und Einzelheiten: `scripts/ticket.mjs` und `CLAUDE.md` in heldmanc/home-server.

**Ticket-Text nach agiler Vorlage** (Constantins Wunsch vom 24.12.2026): Kontext, Wortlaut, Nutzen, Akzeptanzkriterien als Liste mit `- [ ]`, Ressourcen (Dateien, Bausteine, Tests, verwandte Tickets, Links), Rahmen, Nicht dabei, Offene Fragen, Aufwand; bei Fehlern dazu Schritte, Erwartet, Tatsächlich. Wer das Ticket umsetzt, kennt den Chat nicht: Alles, was zur Lösung nötig ist, steht im Ticket. Nichts erfinden. `scripts/ticket.mjs` in home-server zeigt die Vorlage und lehnt Unvollständiges ab.

Issues im privaten Repo `heldmanc/home-server` mit Label `feedback`, dazu `idee` oder `problem` und die App. Der Stand ist genau ein Label: `neu` → `konzept` (mit `konzept-da`, sobald das Konzept als Kommentar steht) → `freigegeben` → `in-arbeit` → `fertig` oder `abgelehnt`. Dazu Art (`epic`, `aufgabe`, `idee`, `problem`), Priorität `prio-1` bis `prio-3` (vergibt Constantin, Fehler immer zuerst) und `frage`, wenn eine Antwort von ihm fehlt (`ticket.mjs frage`). Umgesetzt wird erst, was Constantin freigegeben hat; Probleme sofort. Namen und Texte aus Tickets nie in öffentliche Repos übernehmen.

iPhone: Benachrichtigungen gehen nur in der App vom Home-Bildschirm und nur nach einem Tippen.
