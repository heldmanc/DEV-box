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
// Baustein „updates“: Der Mac holt neue Versionen der Apps selbst.
// Quelle sind die GitHub-Releases im privaten Repo home-server (Tag <app>-v1.2.3, genau eine Datei).
// Sie entstehen erst, wenn dort alle Tests grün sind. Eingespielt wird mit dem Installationsprogramm der App.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const REPO = 'heldmanc/home-server';
const VERSUCHE = 3, SICHERUNGEN = 3, MB = 1024 * 1024;

export const appsFuer = home => [
  { id: 'heimserver', name: 'Heimserver', endung: '.sh', paket: join(home, 'Heimserver/programm/package.json'), daten: join(home, 'Heimserver/daten'), url: 'http://127.0.0.1:8787/' },
  { id: 'haushalt', name: 'Haushalt', endung: '.zip', paket: join(home, 'Library/Application Support/Haushalt/app/package.json'), daten: join(home, '.haushalt-server/daten'), url: 'http://127.0.0.1:8788/api/health', kennung: true },
  { id: 'zettelkasten', name: 'Zettelkasten', endung: '.zip', paket: join(home, 'Library/Application Support/Zettelkasten/app/package.json'), daten: join(home, 'Zettelkasten/karten'), url: 'http://127.0.0.1:8789/api/health', kennung: true }
];

export function vergleiche(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
}

/** Neuestes vollständiges Release einer App. Entwürfe, Vorabversionen und Dateien ohne Prüfsumme zählen nicht. */
export function neueste(releases, app) {
  const muster = new RegExp(`^${app.id}-v(\\d{1,5}\\.\\d{1,5}\\.\\d{1,5})$`);
  return releases.flatMap(r => {
    const version = muster.exec(r.tag_name)?.[1], a = r.assets?.[0], sha = /^sha256:([0-9a-f]{64})$/.exec(a?.digest || '')?.[1];
    return version && !r.draft && !r.prerelease && r.assets.length === 1 && a.state === 'uploaded' && a.name.endsWith(app.endung) && sha ? [{ version, sha, id: a.id }] : [];
  }).sort((a, b) => vergleiche(b.version, a.version))[0];
}

/** Startet ein Programm ohne Eingabe. Antwort: { code, text } */
function starte(cmd, args, { cwd, env, ms = 30 * 60000 } = {}) {
  return new Promise(ok => {
    let text = '';
    const p = spawn(cmd, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const uhr = setTimeout(() => { text += '\nZeit abgelaufen'; try { process.kill(-p.pid, 'SIGKILL'); } catch { /* schon beendet */ } }, ms);
    const fertig = code => { clearTimeout(uhr); p.stdout.destroy(); p.stderr.destroy(); ok({ code, text }); };
    for (const s of [p.stdout, p.stderr]) s.on('data', d => { text = (text + d).slice(-20000); });
    p.on('error', e => { text += e.message; fertig(1); });
    // „exit“ statt „close“: ein vom Installationsprogramm gestarteter Dienst darf die Ausgabe offen halten
    p.on('exit', code => setTimeout(() => fertig(code ?? 1), 100));
  });
}

export function createUpdates({ home = homedir(), dir = join(home, 'Heimserver-Updates'), api = 'https://api.github.com', apps = appsFuer(home), melde = () => {}, warte = 1000 } = {}) {
  const standDatei = join(dir, 'stand.json'), schluesselDatei = join(dir, 'schluessel.txt'), protokoll = join(dir, 'protokoll.txt'), sperre = join(dir, 'laeuft');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const lies = () => { try { return JSON.parse(readFileSync(standDatei, 'utf8')); } catch { return { apps: {} }; } };
  const schreibe = s => { writeFileSync(standDatei + '.neu', JSON.stringify(s, null, 2), { mode: 0o600 }); renameSync(standDatei + '.neu', standDatei); };
  const log = t => {
    if (existsSync(protokoll) && statSync(protokoll).size > MB) renameSync(protokoll, protokoll + '.alt');
    writeFileSync(protokoll, `${new Date().toISOString()} ${t}\n`, { flag: 'a', mode: 0o600 });
  };

  async function hole(pfad, accept, key, ms) {
    let r;
    try { r = await fetch(`${api}/repos/${REPO}${pfad}`, { headers: { accept, authorization: 'Bearer ' + key, 'user-agent': 'heimserver-updates', 'x-github-api-version': '2022-11-28' }, signal: AbortSignal.timeout(ms) }); }
    catch { throw new Error('GitHub ist gerade nicht erreichbar.'); }
    if (r.status === 401) throw new Error('GitHub lehnt den Schlüssel ab. Ist er abgelaufen?');
    if (r.status === 403 || r.status === 404) throw new Error('Der Schlüssel darf home-server nicht lesen. Fehlt das Repo oder die Berechtigung „Contents“?');
    if (!r.ok) throw new Error(`GitHub antwortet mit Fehler ${r.status}.`);
    return r;
  }
  const releases = async key => (await hole('/releases?per_page=100', 'application/vnd.github+json', key, 30000)).json();

  function installiert(app, stand) {
    let platte;
    try { platte = JSON.parse(readFileSync(app.paket, 'utf8')).version; } catch { /* noch nicht installiert oder ohne Angabe */ }
    return [platte, stand.apps[app.id]?.version].filter(v => /^\d+\.\d+\.\d+$/.test(v || '')).sort(vergleiche).pop() || '0.0.0';
  }

  async function gesund(app) {
    for (let i = 0; i < 20; i++) {
      try {
        const r = await fetch(app.url, { signal: AbortSignal.timeout(3000) });
        if (app.kennung ? r.ok && (await r.json()).app === app.id : r.status < 500) return true;
      } catch { /* startet noch */ }
      await new Promise(ok => setTimeout(ok, warte));
    }
    return false;
  }

  function sichere(app) {
    if (!existsSync(app.daten)) return;
    const ort = join(dir, 'sicherungen', app.id);
    mkdirSync(ort, { recursive: true, mode: 0o700 });
    cpSync(app.daten, join(ort, new Date().toISOString().replace(/[:.]/g, '-')), { recursive: true, preserveTimestamps: true });
    for (const alt of readdirSync(ort).sort().slice(0, -SICHERUNGEN)) rmSync(join(ort, alt), { recursive: true, force: true });
  }

  async function installiere(app, datei) {
    const tmp = join(dir, 'arbeit');
    rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { mode: 0o700 });
    try {
      let skript = datei;
      if (app.endung === '.zip') {
        const z = await starte('unzip', ['-oq', datei, '-d', tmp], { ms: 120000 });
        if (z.code) return z;
        const treffer = ['', ...readdirSync(tmp)].map(d => join(tmp, d, 'installieren.sh')).filter(existsSync);
        if (treffer.length !== 1) return { code: 1, text: 'installieren.sh fehlt im Paket' };
        skript = treffer[0];
      }
      const env = { ...process.env, HOME: home, PATH: `${process.env.PATH || ''}:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin` };
      const r = await starte('/bin/bash', [skript], { cwd: tmp, env });
      if (r.code) return r;
      return await gesund(app) ? r : { code: 1, text: r.text + '\nDie App antwortet nach dem Update nicht.' };
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }

  async function aktualisiere(app, neu, von, key) {
    const ort = join(dir, 'pakete', app.id), datei = join(ort, neu.version + app.endung);
    mkdirSync(ort, { recursive: true, mode: 0o700 });
    const inhalt = Buffer.from(await (await hole(`/releases/assets/${neu.id}`, 'application/octet-stream', key, 10 * 60000)).arrayBuffer());
    if (createHash('sha256').update(inhalt).digest('hex') !== neu.sha) throw new Error('Die geladene Datei ist beschädigt (Prüfsumme falsch).');
    writeFileSync(datei, inhalt, { mode: 0o600 });
    sichere(app);
    const r = await installiere(app, datei);
    if (!r.code) {
      for (const f of readdirSync(ort)) if (![neu.version, von].includes(f.slice(0, -app.endung.length))) rmSync(join(ort, f));
      return;
    }
    // Zeilen mit Zugangscodes gehören nicht ins Protokoll
    log(`${app.name} ${neu.version}, Ausgabe:\n${r.text.split('\n').filter(z => !/code/i.test(z)).slice(-30).join('\n')}`);
    rmSync(datei, { force: true });
    const alt = join(ort, von + app.endung);
    const zurueck = existsSync(alt) ? !(await installiere(app, alt)).code : null;
    throw new Error(zurueck ? `Installation fehlgeschlagen. Version ${von} läuft wieder.` : zurueck === false ? `Installation fehlgeschlagen, auch Version ${von} startet nicht.` : 'Installation fehlgeschlagen. Eine frühere Fassung zum Zurückgehen liegt noch nicht vor.');
  }

  function sperren() {
    for (let i = 0; i < 2; i++) {
      try { writeFileSync(sperre, String(process.pid), { flag: 'wx' }); return true; }
      catch {
        const pid = Number(readFileSync(sperre, 'utf8'));
        try { process.kill(pid, 0); return false; } catch { rmSync(sperre, { force: true }); }
      }
    }
    return false;
  }

  /** Einmal nachsehen und alles Neue einspielen. erneut: auch Versionen, die schon mehrfach gescheitert sind */
  async function lauf({ erneut = false } = {}) {
    if (!sperren()) return { besetzt: true, neu: [], fehler: [] };
    const neu = [], fehler = [], stand = lies();
    try {
      let key = '';
      try { key = readFileSync(schluesselDatei, 'utf8').trim(); } catch { /* unten */ }
      let liste;
      try { if (!key) throw new Error('Der GitHub-Schlüssel fehlt.'); liste = await releases(key); }
      catch (e) {
        if (stand.fehler !== e.message) log(e.message);
        Object.assign(stand, { fehler: e.message, geprueft: new Date().toISOString() }); schreibe(stand);
        return { neu, fehler: [e.message] };
      }
      delete stand.fehler;
      for (const app of apps) {
        const ziel = neueste(liste, app), von = installiert(app, stand), s = stand.apps[app.id] ||= {};
        if (!ziel || vergleiche(ziel.version, von) <= 0) continue;
        if (s.gescheitert !== ziel.sha || erneut) { s.gescheitert = ziel.sha; s.versuche = 0; }
        if (s.versuche >= VERSUCHE) { fehler.push(s.fehler); continue; }
        try {
          log(`${app.name}: ${von} → ${ziel.version}`);
          await aktualisiere(app, ziel, von, key);
          stand.apps[app.id] = { version: ziel.version, seit: new Date().toISOString() };
          neu.push(`${app.name} ${ziel.version}`); log(`${app.name} ${ziel.version} läuft`); melde(`${app.name} ${ziel.version} ist installiert.`);
        } catch (e) {
          s.versuche++; s.fehler = `${app.name} ${ziel.version}: ${e.message}`; fehler.push(s.fehler); log(s.fehler);
          if (s.versuche === VERSUCHE) melde(s.fehler);
        }
        schreibe(stand);
      }
      stand.geprueft = new Date().toISOString(); schreibe(stand);
      return { neu, fehler };
    } finally { rmSync(sperre, { force: true }); }
  }

  async function schluessel(key) {
    if (!/^github_pat_\w{20,}$/.test(key)) throw new Error('Das ist kein GitHub-Schlüssel. Er beginnt mit github_pat_.');
    await releases(key);
    writeFileSync(schluesselDatei, key + '\n', { mode: 0o600 }); chmodSync(schluesselDatei, 0o600);
  }

  function status() {
    const s = lies();
    return [...apps.map(a => { const v = installiert(a, s), n = s.apps[a.id]; return `${a.name}: ${v === '0.0.0' ? 'Version unbekannt' : v}${n?.fehler ? ` – ${n.fehler}` : ''}`; }),
      `Zuletzt nachgesehen: ${s.geprueft ? new Date(s.geprueft).toLocaleString('de-DE') : 'noch nie'}`, ...(s.fehler ? [`Problem: ${s.fehler}`] : [])].join('\n');
  }
  return { lauf, schluessel, status };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const melde = text => spawn('osascript', ['-e', 'on run argv', '-e', 'display notification (item 1 of argv) with title "Heimserver"', '-e', 'end run', text], { stdio: 'ignore' }).on('error', () => {});
  const u = createUpdates({ melde, api: process.env.UPDATES_API }), befehl = process.argv[2] || 'status';
  try {
    if (befehl === 'schluessel') { let k = ''; for await (const c of process.stdin) k += c; await u.schluessel(k.trim()); }
    else if (befehl === 'lauf' || befehl === 'jetzt') {
      const r = await u.lauf({ erneut: befehl === 'jetzt' });
      if (befehl === 'jetzt') console.log(r.besetzt ? 'Es läuft gerade schon ein Update.' : [...r.neu.map(n => 'Neu: ' + n), ...r.fehler, ...(r.neu.length || r.fehler.length ? [] : ['Alles ist aktuell.'])].join('\n'));
    } else if (befehl === 'status') console.log(u.status());
    else throw new Error('Befehle: status, jetzt');
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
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
