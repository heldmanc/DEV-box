# Baustein „updates“: sofort veröffentlichen, der Mac holt es selbst

```
Änderung → kurzer Branch → Tests grün → main → Release <app>-v1.2.3 → Mac installiert (alle 5 Minuten)
```

## Regeln (trunk-based, keine langlebigen Release-Branches)
1. Jede Änderung auf einem kurzen Branch (`feature/…`, `fix/…`) mit Test und höherer Version in `package.json` und Service Worker.
2. Tests grün → sofort nach `main`, Branch löschen. `main` ist immer auslieferbar.
3. `release.yml` testet `main` noch einmal und legt für jede App mit neuer Version Tag und Release an. Tags werden nie verschoben oder neu benutzt.
4. Fehler in einer Version: vorwärts reparieren (`fix/…`, nächste Patch-Version). Der Mac geht nie von selbst auf eine kleinere Version zurück.
5. Journal und Ear Trainer liegen in eigenen Repos, werden aber vom Heimserver ausgeliefert: Nach deren Push den Stand im Heimserver nachziehen und seine Version erhöhen, sonst kommt nichts an.
6. **Nie echte Daten ins Repo oder Paket**, auch nicht `bisherige-daten.json`. Zugangsdaten auch nicht.

## Das private Repo `heldmanc/home-server` einrichten
Ordner `heimserver/`, `haushalt/`, `zettelkasten/` mit dem neuesten Code, dazu den Inhalt von `vorlage/`. Jede `package.json` braucht `version`, `test` und `paket`. `paket` legt genau eine Datei in `release/`: beim Heimserver die `.sh`, sonst eine `.zip` mit `installieren.sh`. Das Installationsprogramm darf nichts abfragen und muss sich beliebig oft starten lassen.

## Auf dem Mac
`einrichten.sh` fragt einmal nach dem GitHub-Schlüssel (nur `home-server`, „Contents“ lesen) und legt alles in `~/Heimserver-Updates` ab.

| Befehl | Wirkung |
|---|---|
| `~/Heimserver-Updates/updates status` | Versionen und letzter Lauf |
| `~/Heimserver-Updates/updates jetzt` | Sofort nachsehen, auch nach Fehlern |
| `~/Heimserver-Updates/updates aus` | Abschalten |

Vor jedem Update: Prüfsumme und Kopie der Daten (die letzten drei, in `sicherungen/`). Danach muss die App antworten, sonst kommt die vorige vom Dienst installierte Fassung zurück. Beim ersten Update über den Dienst gibt es noch keine. Nach drei Fehlversuchen wartet er auf die nächste Version.

Ändern: `updates.mjs` bearbeiten, dann `npm run updates-bauen`.
