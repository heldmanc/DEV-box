#!/bin/bash
# Richtet die automatischen Updates auf dem Mac ein. Erzeugt aus bausteine/updates (npm run updates-bauen), nicht von Hand ändern.
set -euo pipefail
main() {
ORT="$HOME/Heimserver-Updates"; LABEL="de.heimserver.updates"; PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"; DOMAIN="gui/$(id -u)"
stopp() { printf '\nAbgebrochen: %s\n' "$1" >&2; exit 1; }
[ "$(uname -s)" = Darwin ] || stopp "Das geht nur auf dem Mac."
[ "$(id -u)" != 0 ] || stopp "Bitte ohne sudo starten."
ls "$HOME"/Heimserver/node-*/bin/node >/dev/null 2>&1 || stopp "Der Heimserver ist noch nicht installiert."
umask 077
mkdir -p "$ORT" "$HOME/Library/LaunchAgents"
cat > "$ORT/updates.mjs" <<'__UPDATES_ENDE__'
@@UPDATES@@
__UPDATES_ENDE__
cat > "$ORT/updates" <<'__START_ENDE__'
#!/bin/bash
# Nimmt immer das neueste Node.js des Heimservers
NODE="$(ls -t "$HOME"/Heimserver/node-*/bin/node | head -n 1)"
LISTE="$HOME/Library/LaunchAgents/de.heimserver.updates.plist"
case "${1:-status}" in
  aus) launchctl bootout "gui/$(id -u)/de.heimserver.updates" 2>/dev/null; rm -f "$LISTE"; echo "Automatische Updates sind aus.";;
  *) exec "$NODE" "$HOME/Heimserver-Updates/updates.mjs" "$@";;
esac
__START_ENDE__
chmod 700 "$ORT/updates"
if [ ! -f "$ORT/schluessel.txt" ] || [ "${1:-}" = schluessel ]; then
  printf 'GitHub-Schlüssel mit Cmd+V einfügen und Enter drücken (er bleibt unsichtbar): '
  IFS= read -rs KEY < "${TTY:-/dev/tty}"; echo
  printf '%s' "$KEY" | "$ORT/updates" schluessel || stopp "Der Schlüssel wurde nicht gespeichert. Bitte den Befehl noch einmal starten."
fi
cat > "$PLIST" <<__PLIST_ENDE__
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>$LABEL</string>
<key>ProgramArguments</key><array><string>$ORT/updates</string><string>lauf</string></array>
<key>RunAtLoad</key><true/>
<key>StartInterval</key><integer>300</integer>
<key>AbandonProcessGroup</key><true/>
</dict></plist>
__PLIST_ENDE__
launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
OK=""
for _ in 1 2 3 4 5; do
  if launchctl bootstrap "$DOMAIN" "$PLIST" 2>/dev/null; then OK=1; break; fi
  sleep 1
done
[ -n "$OK" ] || stopp "Der Autostart ließ sich nicht einrichten."
printf '\nFertig. Der Mac sieht ab jetzt alle 5 Minuten nach neuen Versionen und spielt sie selbst ein.\n'
}
main "$@"
