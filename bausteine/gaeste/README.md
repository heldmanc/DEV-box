# Baustein „gaeste“

Eigener Zugang für andere Personen, streng getrennt vom eigenen: ein Code je Person (7 Tage zum Anmelden), ein Schlüssel je Gerät. Zuerst im Zettelkasten.

`createGaeste({ dir })` → `code(person)`, `anmelden(code, ua)`, `finde(schluessel)`, `abmelden(id)`, `beenden(person)`, `abgleich(personen)`, `stand(person)`. Beim Einbauen `gastzugang.mjs` neben `geraete.mjs` kopieren und den Import anpassen.

So einbauen, Vorbild ist der Zettelkasten (`server/server.js`, `server/gaeste.js`, `src/gast/`, `src/gaeste.js`):
1. **Eigenes Cookie und eigene Adressen** (`/api/gast/…`, Cookie mit `Path=/api/gast`). Der Gast-Schlüssel gilt sonst nirgends. Alles, was dort nicht aufgezählt ist, antwortet 404.
2. **Eine Funktion entscheidet, was ein Gast bekommt**, und kopiert nur aufgezählte Felder. Auch Verweise auf Verborgenes entfernen.
3. **Eigene Bremse** (`createVersuche`) für Gast-Codes, sonst könnten Gäste dich aussperren.
4. **Einladen und Beenden nur mit dem Konto des Macs**, vorher zeigen, was die Person sieht.
5. `abgleich` bei jeder Änderung der Personen aufrufen: Entfernte verlieren den Zugang endgültig.
6. Die Gastseite speichert nichts auf dem Gerät, damit Zurückgenommenes wirklich verschwindet.
7. Ein Test liest alle Adressen aus dem Server und prüft jede mit dem Gast-Schlüssel (`tests/unit/gaeste.test.js`).
