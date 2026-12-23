import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync, spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createUpdates, neueste, vergleiche } from '../bausteine/updates/updates.mjs';
import { offen } from '../bausteine/updates/vorlage/scripts/freigabe.mjs';

const root = fileURLToPath(new URL('..', import.meta.url)), KEY = 'github_pat_' + 'a'.repeat(30);
const lauscht = s => new Promise(ok => s.listen(0, '127.0.0.1', () => ok('http://127.0.0.1:' + s.address().port)));

// Nachgebautes GitHub und eine App, deren „Programm“ eine Datei ist: version.txt = läuft, "kaputt" = antwortet nicht
async function aufbau(t) {
  const home = mkdtempSync(join(tmpdir(), 'zu hause-')), dir = join(home, 'Heimserver-Updates'), releases = [], dateien = new Map(), meldungen = [];
  const laeuft = join(home, 'version.txt'), daten = join(home, 'daten'); mkdirSync(daten); writeFileSync(join(daten, 'a.txt'), 'wichtig');
  const github = createServer((q, r) => {
    if (q.headers.authorization !== 'Bearer ' + KEY) return r.writeHead(401).end();
    if (q.url.includes('/releases/assets/')) return r.end(dateien.get(Number(q.url.split('/').pop())));
    r.end(JSON.stringify(releases));
  });
  const appServer = createServer((q, r) => { const v = existsSync(laeuft) && readFileSync(laeuft, 'utf8').trim(); r.writeHead(v && v !== 'kaputt' ? 200 : 503).end('{"app":"haushalt"}'); });
  const api = await lauscht(github), url = await lauscht(appServer);
  t.after(() => { github.close(); appServer.close(); github.closeAllConnections(); appServer.closeAllConnections(); rmSync(home, { recursive: true, force: true }); });
  const app = { id: 'haushalt', name: 'Haushalt', endung: '.zip', paket: join(home, 'gibt/es/nicht.json'), daten, url, kennung: true };
  const u = createUpdates({ home, dir, api, apps: [app], melde: m => meldungen.push(m), warte: 1 });
  let id = 0;
  const gib = (version, skript = `echo ${version} > "$HOME/version.txt"`, extra = {}) => {
    const p = mkdtempSync(join(tmpdir(), 'paket-')); mkdirSync(join(p, 'haushalt')); writeFileSync(join(p, 'haushalt/installieren.sh'), 'set -e\n' + skript);
    execFileSync('zip', ['-qr', 'x.zip', 'haushalt'], { cwd: p }); const b = readFileSync(join(p, 'x.zip')); rmSync(p, { recursive: true });
    dateien.set(++id, b);
    releases.push({ tag_name: 'haushalt-v' + version, draft: false, prerelease: false, assets: [{ id, name: 'x.zip', state: 'uploaded', digest: 'sha256:' + createHash('sha256').update(b).digest('hex') }], ...extra });
  };
  return { u, gib, releases, dir, home, api, meldungen, laeuft: () => existsSync(laeuft) ? readFileSync(laeuft, 'utf8').trim() : null };
}

test('Versionen werden als Zahlen verglichen, unfertige Releases zählen nicht', () => {
  assert.equal(vergleiche('2.10.0', '2.9.9'), 1);
  const a = { id: 1, name: 'x.zip', state: 'uploaded', digest: 'sha256:' + 'a'.repeat(64) }, r = (v, e = {}) => ({ tag_name: v, assets: [a], ...e });
  const app = { id: 'haushalt', endung: '.zip' };
  assert.equal(neueste([r('haushalt-v2.9.0'), r('haushalt-v2.10.0'), r('zettelkasten-v9.0.0'), r('haushalt-v3.0.0', { draft: true }), r('haushalt-v3.0.1', { prerelease: true }), r('haushalt-v3.0.2', { assets: [] }), r('haushalt-v3.0.3', { assets: [{ ...a, digest: null }] }), r('haushalt-v4.0.0-x')], app).version, '2.10.0');
  assert.equal(neueste([], app), undefined);
});

test('Neue Version wird eingespielt, danach ist Ruhe, die nächste folgt', async t => {
  const f = await aufbau(t); await f.u.schluessel(KEY);
  f.gib('2.4.2');
  assert.deepEqual((await f.u.lauf()).neu, ['Haushalt 2.4.2']); assert.equal(f.laeuft(), '2.4.2');
  assert.deepEqual(await f.u.lauf(), { neu: [], fehler: [] });
  f.gib('2.5.0'); await f.u.lauf(); assert.equal(f.laeuft(), '2.5.0');
  assert.deepEqual(f.meldungen, ['Haushalt 2.4.2 ist installiert.', 'Haushalt 2.5.0 ist installiert.']);
  const s = join(f.dir, 'sicherungen/haushalt'); assert.equal(readFileSync(join(s, readdirSync(s)[0], 'a.txt'), 'utf8'), 'wichtig');
  assert.equal(statSync(join(f.dir, 'schluessel.txt')).mode & 0o777, 0o600);
});

test('Defekte Version: vorige kommt zurück, nach drei Versuchen Pause, Zugangscodes bleiben aus dem Protokoll', async t => {
  const f = await aufbau(t); await f.u.schluessel(KEY);
  f.gib('1.0.0'); await f.u.lauf();
  f.gib('1.1.0', 'echo "Haushalts-Code: GEHEIM"; echo Hinweis; echo kaputt > "$HOME/version.txt"; echo x >> "$HOME/zaehler"');
  for (let i = 0; i < 5; i++) assert.match((await f.u.lauf()).fehler[0], /Version 1\.0\.0 läuft wieder/);
  assert.equal(f.laeuft(), '1.0.0'); assert.equal(readFileSync(join(f.home, 'zaehler'), 'utf8').split('\n').length - 1, 3); assert.equal(f.meldungen.length, 2);
  const p = readFileSync(join(f.dir, 'protokoll.txt'), 'utf8'); assert.match(p, /Hinweis/); assert.doesNotMatch(p, /GEHEIM/);
  f.gib('1.1.1'); await f.u.lauf(); assert.equal(f.laeuft(), '1.1.1');
});

test('Falsche Prüfsumme wird nie ausgeführt', async t => {
  const f = await aufbau(t); await f.u.schluessel(KEY);
  f.gib('1.0.0'); f.releases[0].assets[0].digest = 'sha256:' + '0'.repeat(64);
  assert.match((await f.u.lauf()).fehler[0], /Prüfsumme/); assert.equal(f.laeuft(), null);
});

test('Falscher Schlüssel wird nicht gespeichert, ohne Schlüssel passiert nichts', async t => {
  const f = await aufbau(t);
  await assert.rejects(f.u.schluessel('ghp_x'), /kein GitHub-Schlüssel/); await assert.rejects(f.u.schluessel(KEY + 'b'), /lehnt den Schlüssel ab/);
  assert.ok(!existsSync(join(f.dir, 'schluessel.txt'))); assert.match((await f.u.lauf()).fehler[0], /fehlt/); assert.match(f.u.status(), /Problem/);
});

test('Nie zwei Läufe zugleich, eine verwaiste Sperre stört nicht', async t => {
  const f = await aufbau(t); await f.u.schluessel(KEY); f.gib('1.0.0');
  writeFileSync(join(f.dir, 'laeuft'), String(process.pid)); assert.ok((await f.u.lauf()).besetzt);
  writeFileSync(join(f.dir, 'laeuft'), '99999999'); await f.u.lauf(); assert.equal(f.laeuft(), '1.0.0');
});

test('Installationsprogramm darf einen Dienst im Hintergrund lassen', async t => {
  const f = await aufbau(t); await f.u.schluessel(KEY);
  f.gib('1.0.0', 'sleep 5 &\necho 1.0.0 > "$HOME/version.txt"'); const t0 = Date.now(); await f.u.lauf(); assert.ok(Date.now() - t0 < 4000);
});

test('einrichten.sh ist aktuell und richtet auf einem nachgebauten Mac alles ein', async t => {
  execFileSync(process.execPath, [join(root, 'bausteine/updates/bauen.mjs'), '--pruefen']);
  const f = await aufbau(t), bin = join(f.home, 'bin'), node = join(f.home, 'Heimserver/node-22/bin'); mkdirSync(bin); mkdirSync(node, { recursive: true });
  const cmd = (d, n, s) => { writeFileSync(join(d, n), '#!/bin/bash\n' + s); chmodSync(join(d, n), 0o755); };
  cmd(bin, 'uname', 'echo Darwin'); cmd(bin, 'id', 'echo 501'); cmd(bin, 'launchctl', 'echo "$*" >> "$HOME/launchctl.log"'); cmd(node, 'node', `exec "${process.execPath}" "$@"`);
  const tty = join(f.home, 'tty'); writeFileSync(tty, KEY + '\n');
  const lauf = (...a) => new Promise(ok => { let o = ''; const p = spawn('bash', a, { env: { ...process.env, HOME: f.home, PATH: bin + ':' + process.env.PATH, TTY: tty, UPDATES_API: f.api } }); p.stdout.on('data', d => o += d); p.stderr.on('data', d => o += d); p.on('close', c => ok({ c, o })); });
  const r = await lauf(join(root, 'bausteine/updates/einrichten.sh')); assert.equal(r.c, 0, r.o); assert.match(r.o, /Fertig/); assert.ok(!r.o.includes(KEY));
  assert.match(readFileSync(join(f.home, 'launchctl.log'), 'utf8'), /bootstrap gui\/501/);
  assert.match(readFileSync(join(f.home, 'Library/LaunchAgents/de.heimserver.updates.plist'), 'utf8'), /<integer>300</);
  assert.match((await lauf(join(f.dir, 'updates'), 'jetzt')).o, /Alles ist aktuell/);
  writeFileSync(tty, ''); assert.equal((await lauf(join(root, 'bausteine/updates/einrichten.sh'))).c, 0, 'zweites Mal ohne Schlüssel');
  assert.match((await lauf(join(f.dir, 'updates'), 'aus')).o, /sind aus/);
  assert.equal(spawnSync('bash', ['-n', join(root, 'bausteine/updates/einrichten.sh')]).status, 0);
});

test('freigabe.mjs: nur Apps mit neuer Version, unvollständige Apps fallen auf', t => {
  const d = mkdtempSync(join(tmpdir(), 'hs-')); t.after(() => rmSync(d, { recursive: true }));
  const app = (n, version, scripts = { test: 'x', paket: 'x' }) => { mkdirSync(join(d, n), { recursive: true }); writeFileSync(join(d, n, 'package.json'), JSON.stringify({ version, scripts })); };
  app('heimserver', '1.5.0'); app('haushalt', '2.4.2'); assert.deepEqual(offen(d, ['heimserver-v1.5.0']), ['haushalt']);
  app('haushalt', '2.4.2', {}); assert.throws(() => offen(d, []), /paket/);
});
