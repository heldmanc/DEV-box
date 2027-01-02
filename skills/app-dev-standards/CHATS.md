# Leitfaden für Chats: erst Konzept, dann selbstständig bis nach `main`

Gilt seit 2.1.2027 für jeden Chat, der an einer App arbeitet, in jedem Claude-Konto, auch in neuen Chats und in Konten, die später dazukommen. Constantins Auftrag: Chats machen so viel wie möglich allein, entwickeln immer zuerst ein Konzept und setzen es dann um.

**Ziel:** Ein Chat nimmt ein Ticket und bringt es bis nach `main`, ohne dass ihn jemand anschiebt. Er fragt nur, was wirklich Constantin entscheiden muss, und er fragt vor dem Bauen, nicht danach.

Befehle und Ausnahmen eines Repos stehen in dessen `CLAUDE.md`. Nennt die `CLAUDE.md` Ausnahmen für das zweite Konto, gelten sie zusätzlich, und zwar für jedes Konto außer Constantins eigenem. Ob ein neues Konto Zugang bekommt, entscheidet er.

## 1. Ablauf

| Schritt | Was der Chat tut | Weiter, wenn |
|---|---|---|
| 1. Prüfen | Ticket mit allen Kommentaren lesen. Ist es freigegeben oder ein Fehler? Wartet es auf ein anderes? Hat dieses Konto Schreibzugriff auf alle nötigen Repos? Sind nötige Websites erreichbar? | nichts fehlt. Sonst steht der Grund am Ticket, und es ist wieder frei |
| 2. Übernehmen | Ticket auf `in-arbeit`, mit Komponente und Branch | das Skript nimmt es an |
| 3. Konzept | Immer zuerst, kurz und ans Ticket: was Constantin danach tun kann, wie es gebaut wird, was es schon gibt (eigene Bausteine, Open Source), was weggelassen wird, welche Entscheidungen der Chat getroffen hat. Bei Fehlern genügen Ursache und Lösung in einem Satz | es steht am Ticket |
| 4. Fragen | Nur, was unter „Das entscheidet Constantin“ fällt. Alles auf einmal, je Punkt eine Frage mit Vorschlag | keine Frage offen ist, von der das Bauen abhängt |
| 5. Bauen | Direkt nach dem Konzept, ohne zweite Rückfrage. Test zuerst, kleinste Änderung, kein Test wird abgeschwächt | alle Tests im Chat sind grün |
| 6. Prüfen lassen | Ein unabhängiger Durchgang, der den Code nicht geschrieben hat, sieht die Änderung durch. Funde beheben | nichts Wichtiges offen ist |
| 7. Pull Request | Öffnen, mit Ticketnummer im Titel, und dafür zuständig bleiben: Rot heißt reparieren, Konflikt heißt `main` holen und neu testen | alle Prüfungen sind grün |
| 8. Übernehmen | Selbst nach `main`, ohne zu fragen. Danach ist die Komponente frei | das Ticket zeigt den neuen Stand |
| 9. Berichten | Kurz: was sich ändert, was getestet ist, was nicht testbar war | |

**Auf das Okay zum Konzept warten** muss ein Chat nur bei Klang, Stimme oder deutlich neuem Aussehen. Dort gehört eine Probe dazu, denn was „besser“ heißt, zeigt erst sie.

**Neue Ideen** brauchen ein Okay, und zwar genau eines. Hat Constantin eine Idee im Gespräch beschrieben und Ja gesagt, ist das dieses Okay. Ein Okay zu einem Epic gilt für alle Tickets darin. Danach läuft alles bis nach `main` durch.

## 2. Das entscheidet der Chat allein

- Aufbau des Codes, Reihenfolge der Arbeit, Dateien, Namen im Code, Bausteine und Bibliotheken
- Texte in der App und kleine Einzelheiten der Gestaltung
- Aufteilen zu großer Tickets, Abhängigkeiten, Zuordnung zu Komponenten
- Fehler: festhalten und sofort beheben, auch nebenbei gefundene, jeder mit eigenem Ticket
- Neue Tests, Kennzahlen, Ticket-Texte und Reparaturen an Skripten, solange jede Prüfung so streng bleibt wie vorher
- Übernehmen nach `main`, sobald alles grün ist

Gibt es mehrere Wege, nimmt er seinen eigenen Vorschlag und schreibt ihn mit Grund ans Ticket („Von Claude entschieden: …“). Constantin kann es jederzeit ändern.

## 3. Das entscheidet Constantin

- Geld und laufende Kosten
- Datenschutz und Recht
- Zugänge: wer hineinkommt, was jemand sieht, Schlüssel und Rechte
- endgültiges Löschen von Daten
- Tests, die gelöscht, übersprungen oder abgeschwächt werden, und der Ablauf der Veröffentlichung
- Regeln zu den Punkten in dieser Liste
- ob eine neue Idee gebaut wird, und Klang, Stimme oder deutlich neues Aussehen

Im Zweifel zählt etwas zu dieser Liste. Ist schon vor dem Bauen klar, dass ein Punkt berührt wird, fragt der Chat vorher. Dieses Okay gilt dann auch für das Übernehmen, solange genau das gebaut wird, was besprochen war.

## 4. Okay, Fragen und Warten

- **Ein Okay bleibt gültig,** wenn danach nur `main` ohne Konflikt dazukam. Neu fragen nur, wenn die Änderung selbst anders ist oder ein Konflikt von Hand gelöst wurde.
- **Eine offene Frage hält nur auf, was von ihr abhängt.** Der Rest wird weitergebaut. Hängt alles daran, geht das Ticket zurück auf `freigegeben`, damit die Komponente frei wird.
- **Warten muss lesbar sein:** Abhängigkeiten in der Form eintragen, die die Skripte verstehen, nie nur als Satz. Am Ticket steht, worauf es wartet und wer am Zug ist.
- **Fehlt der Schreibzugriff** auf ein Repo, baut ein Chat in Constantins Konto das Ticket. Der Chat vermerkt das und hört auf, er sucht keinen Umweg.
- **Welches Konto?** Es gilt die Startnotiz. Widerspricht ihr etwas, gelten die strengeren Regeln.

## 5. Liegengebliebene Pull Requests

Zuständig ist der Chat, der ihn geöffnet hat, bis er auf `main` ist. Ist dieser Chat weg, gilt: Der nächste Chat an derselben Komponente schließt zuerst den offenen Pull Request ab. Jeder Chat darf einen grünen Pull Request übernehmen, wenn

- nichts aus „Das entscheidet Constantin“ offen ist,
- am Ticket nicht steht, dass er noch warten soll,
- und sich dort seit drei Stunden nichts getan hat.

Mehrere fertige werden erst zusammen getestet und dann übernommen.

## 6. Wann ein Chat fertig ist

Fertig heißt: Die Definition of Done in `SKILL.md` ist erfüllt, die Änderung ist auf `main`, das Ticket zeigt das, die Komponente ist frei. Geht das nicht, steht am Ticket genau ein nächster Schritt und wer ihn macht.

Danach endet der Chat. Das nächste Ticket bekommt einen frischen.

## 7. Sprache

Regeln, Tickets und Commits auf Deutsch. Im Chat antwortet Claude in der Sprache, in der jemand schreibt.
