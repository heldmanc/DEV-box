# Bausteine „startseite“ und „anmeldung“: neue App, sofort auf dem Handy

Ziel (Constantins Wunsch vom 24.12.2026): Eine neue App steht nach dem Release ohne Code und ohne Rechner auf der Startseite des Heimservers und lässt sich als eigenes Symbol speichern.

## Neue App
1. Ordner `heimserver/apps/<id>/` in `heldmanc/home-server` mit der App und `app.json`:
   `{ "id": "ideen", "name": "Ideen", "icon": "💡", "bereich": "Planung", "seit": "2026-12-24", "beschreibung": "Wünsche und Fehler zu allen Apps" }`
2. Eigenes `manifest` (`display: standalone`, `start_url` und `scope` im Ordner der App) und `apple-touch-icon` als PNG. Im Test der App: `assert.deepEqual(pruefeHomescreen(ordner, id), [])`.
3. Version des Heimservers erhöhen, Release. Mehr ist nicht nötig, siehe `../updates/README.md`.

Apps mit eigenem Server (Haushalt, Zettelkasten) bekommen einen Ordner nur mit `app.json`; ihre Adresse mit eigenem Port ergänzt der Heimserver wie bisher.

## Einbauen
- **Server:** `liesApps(dir)` statt der festen Liste in der Einrichtung. `fehler` ins Diagnose-Protokoll.
- **Startseite:** `startseite-client.js` laden, `AppStartseite({ element, speicher: localStorage }).zeige(apps)`.
- **Anmeldung in Heimserver, Haushalt und Zettelkasten:** im Startteil `wer = tailscaleAnmeldung({ log })`. Sie liest das Konto des Macs selbst, versucht es ohne Tailscale alle 30 Sekunden wieder und lässt bis dahin niemanden ohne Code hinein. In der Prüfung zuerst Schlüssel oder Cookie, sonst `wer(req)`. In Tests eine eigene Funktion übergeben. Den Kontonamen nie in Diagnose oder Berichte schreiben.
- **Abmelden:** Wer sich ausdrücklich abmeldet, wird erst nach Eingabe des Codes wieder erkannt (Zettelkasten: Cookie `zk=aus`).
- Die Oberfläche fragt erst den Stand ab und zeigt die Code-Eingabe nur bei 401.

## Sicherheit
- Nur Constantins Tailscale-Konto kommt ohne Code hinein, auf allen seinen Geräten. Wer sein entsperrtes Handy hat, hat auch die Apps. Verlorenes Gerät: in der Tailscale-Geräteliste entfernen.
- Andere Konten nur über `gaeste` und nur nach Constantins Okay je App. Sonst gilt für sie weiter der Code.
- Der Server muss auf `127.0.0.1` hören, sonst wären die Angaben fälschbar. Nie `tailscale funnel`.
