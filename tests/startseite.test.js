import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { besitzer, createAnmeldung, tailscaleAnmeldung, tailscaleStatus } from '../bausteine/anmeldung/anmeldung.mjs';
import { liesApps, pruefeAngaben, pruefeHomescreen } from '../bausteine/startseite/apps.mjs';
import '../bausteine/startseite/startseite-client.js';
const { ordne } = globalThis.AppStartseite;

const HOST = 'mein-mac.tail1.ts.net';
const req = (h = {}, e = {}) => ({ method: 'GET', socket: { remoteAddress: '127.0.0.1' }, ...e, headers: { host: HOST, 'tailscale-user-login': 'ich@example.com', ...h } });

test('Anmeldung: nur das eigene Konto kommt ohne Code hinein', () => {
  const wer = createAnmeldung({ eigentuemer: 'Ich@example.com', gaeste: { 'Sie@example.com': ['haushalt'] } });
  assert.deepEqual(wer(req()).scope, ['*']); assert.deepEqual(wer(req({ 'tailscale-user-login': 'sie@example.com' })).scope, ['haushalt']);
  assert.ok(wer(req({ origin: 'https://' + HOST }, { method: 'POST' }))); assert.ok(wer(req({ host: HOST + ':8444', origin: `https://${HOST}:8444` }, { method: 'PUT' })));
  for (const [was, r] of Object.entries({
    fremd: req({ 'tailscale-user-login': 'x@example.com' }), leer: req({ 'tailscale-user-login': '' }), direkt: req({}, { socket: { remoteAddress: '192.168.1.5' } }),
    localhost: req({ host: 'localhost:8787' }), aehnlich: req({ host: 'mac.ts.net.boese.de' }), funnel: req({ 'tailscale-funnel-request': '?1' }),
    fremdeSeite: req({ origin: 'https://heldmanc.github.io' }), andererPort: req({ origin: `https://${HOST}:8443` }, { method: 'POST' }), ohneHerkunft: req({}, { method: 'POST' })
  })) assert.equal(wer(r), null, was);
  assert.equal(createAnmeldung({ eigentuemer: null })(req()), null); assert.equal(createAnmeldung({})(req({ 'tailscale-user-login': 'undefined' })), null);
});

test('Besitzer des Macs aus Tailscale', () => {
  const s = { Self: { UserID: 7 }, User: { 7: { LoginName: 'Ich@Example.com' }, 8: { LoginName: 'sie@example.com' } } };
  assert.equal(besitzer(JSON.stringify(s)), 'ich@example.com'); assert.equal(besitzer({ ...s, Self: { UserID: 7, Tags: ['tag:server'] } }), null); assert.equal(besitzer({}), null);
});

test('Anmeldung holt das Konto selbst, auch wenn Tailscale erst später startet, und lässt vorher niemanden hinein', async () => {
  const s = JSON.stringify({ Self: { UserID: 7 }, User: { 7: { LoginName: 'ich@example.com' } } }), log = []; let da = false, n = 0;
  const wer = tailscaleAnmeldung({ lies: async () => { n++; if (!da) throw new Error('aus'); return s; }, alle: 5, log: (w, e) => log.push(e.message) });
  await new Promise(r => setTimeout(r, 40)); assert.ok(n > 1); assert.equal(wer(req()), null); assert.deepEqual(log, ['aus'], 'nur einmal melden');
  da = true; await new Promise(r => setTimeout(r, 40)); assert.deepEqual(wer(req()).scope, ['*']); const m = n; await new Promise(r => setTimeout(r, 30)); assert.equal(n, m, 'danach Ruhe'); wer.stop();
  await assert.rejects(tailscaleStatus('/gibt/es/nicht'), /antwortet nicht/);
});

const A = [{ id: 'haushalt', name: 'Unser Haushalt', bereich: 'Alltag', seit: '2026-12-23' }, { id: 'jazz', name: 'Jazz ear trainer', bereich: 'Musik', seit: '2026-12-19', beschreibung: 'Gehör üben' }, { id: 'ideen', name: 'Ideen', bereich: 'Planung', seit: '2026-12-24' }];
const ids = o => ordne(A, o).map(a => a.id).join();
test('Liste: suchen, sortieren, filtern', () => {
  assert.equal(ids(), 'ideen,haushalt,jazz'); assert.equal(ids({ benutzt: { jazz: 5, haushalt: 9 } }), 'haushalt,jazz,ideen');
  assert.equal(ids({ sortierung: 'name' }), 'ideen,jazz,haushalt'); assert.equal(ids({ sortierung: 'neu', benutzt: { jazz: 5 } }), 'ideen,haushalt,jazz');
  assert.equal(ids({ suche: 'GEHOR' }), 'jazz'); assert.equal(ids({ suche: 'haus unser' }), 'haushalt'); assert.equal(ids({ bereich: 'Musik' }), 'jazz'); assert.equal(ids({ bereich: 'Musik', suche: 'ideen' }), '');
});

test('Neuer Ordner mit app.json erscheint von selbst, eine kaputte App stört die anderen nicht', t => {
  const d = mkdtempSync(join(tmpdir(), 'apps-')); t.after(() => rmSync(d, { recursive: true }));
  const lege = (o, j) => { mkdirSync(join(d, o)); writeFileSync(join(d, o, 'app.json'), j); };
  lege('ideen', JSON.stringify({ ...A[2], icon: '💡' })); lege('kaputt', '{'); lege('falsch', JSON.stringify({ ...A[1], icon: '🎷' })); mkdirSync(join(d, 'gemeinsam'));
  const r = liesApps(d); assert.deepEqual(r.apps.map(a => a.url), ['/ideen/']); assert.equal(r.fehler.length, 2); assert.deepEqual(liesApps(join(d, 'nichts')), { apps: [], fehler: [] });
  assert.equal(pruefeAngaben({ ...A[2], icon: '💡', url: 'javascript:alert(1)' }).length, 1); assert.equal(pruefeAngaben({ ...A[2], icon: '💡', url: '//boese.de' }).length, 1);
});

test('Home-Bildschirm: eigenes Symbol und eigener Bereich sind Pflicht', t => {
  const d = mkdtempSync(join(tmpdir(), 'app-')); t.after(() => rmSync(d, { recursive: true }));
  assert.equal(pruefeHomescreen(d, 'ideen').length, 2);
  writeFileSync(join(d, 'index.html'), '<link rel="manifest" href="manifest.json"><link rel="apple-touch-icon" href="/ideen/icon.png">'); writeFileSync(join(d, 'icon.png'), '');
  const m = x => writeFileSync(join(d, 'manifest.json'), JSON.stringify({ name: 'Ideen', display: 'standalone', start_url: './', scope: './', ...x }));
  m(); assert.deepEqual(pruefeHomescreen(d, 'ideen'), []); m({ scope: '/' }); assert.equal(pruefeHomescreen(d, 'ideen').length, 1);
});
