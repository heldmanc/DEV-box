import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createGeraete, createVersuche, geraeteName } from '../bausteine/geraete/geraete.mjs';

test('Jedes Gerät hat einen eigenen Schlüssel und lässt sich einzeln sperren, auch nach einem Neustart', t => {
  const d = mkdtempSync(join(tmpdir(), 'g-')), datei = join(d, 'geraete-liste.json'); t.after(() => rmSync(d, { recursive: true }));
  let jetzt = 1e12; const now = () => jetzt, g = createGeraete({ datei, now });
  const a = g.neu('Mozilla (iPhone; …)'), b = g.neu('Android 15'); assert.notEqual(a.schluessel, b.schluessel);
  assert.equal(g.finde(a.schluessel).name, 'iPhone'); assert.equal(g.finde('x'.repeat(43)), null); assert.equal(g.finde(undefined), null);
  assert.ok(!readFileSync(datei, 'utf8').includes(a.schluessel)); assert.equal(statSync(datei).mode & 0o777, 0o600); assert.ok(!JSON.stringify(g.liste()).includes('hash'));
  g.merkePush(a.geraet.id, 'https://push/1'); jetzt += 2 * 36e5; g.finde(b.schluessel); assert.equal(g.liste()[0].id, b.geraet.id, 'zuletzt benutztes zuerst');
  assert.equal(g.altGilt(), true); assert.equal(g.sperre(a.geraet.id), 'https://push/1'); assert.equal(g.sperre(a.geraet.id), null);
  const neu = createGeraete({ datei, now }); assert.equal(neu.finde(a.schluessel), null); assert.ok(neu.finde(b.schluessel)); assert.equal(neu.altGilt(), false);
});
test('Alte Anmeldungen gelten nur 30 Tage weiter', t => {
  const d = mkdtempSync(join(tmpdir(), 'g-')); t.after(() => rmSync(d, { recursive: true }));
  let jetzt = 1e12; const g = createGeraete({ datei: join(d, 'l.json'), now: () => jetzt }); jetzt += 29 * 864e5; assert.ok(g.altGilt()); jetzt += 2 * 864e5; assert.ok(!g.altGilt());
});
test('Falsche Codes: ab fünf eine Warnung je Stunde, ab zehn Pause', () => {
  let jetzt = 0; const w = [], v = createVersuche({ warne: n => w.push(n), now: () => jetzt });
  for (let i = 0; i < 10; i++) { assert.equal(v.gesperrt(), false); v.falsch(); }
  assert.equal(v.gesperrt(), true); assert.deepEqual(w, [5]); jetzt += 11 * 6e4; assert.equal(v.gesperrt(), false);
  jetzt += 36e5; for (let i = 0; i < 5; i++) v.falsch(); assert.deepEqual(w, [5, 5]); assert.equal(geraeteName(''), 'Gerät');
});

test('Abmelden entfernt nur das eigene Gerät, alle anderen bleiben samt Übergang angemeldet', t => {
  const d = mkdtempSync(join(tmpdir(), 'ge-')); t.after(() => rmSync(d, { recursive: true })); const g = createGeraete({ datei: join(d, 'g.json') }), a = g.neu('iPhone'), b = g.neu('Macintosh');
  g.abmelden(a.geraet.id); g.abmelden('gibtsnicht'); assert.equal(g.finde(a.schluessel), null); assert.equal(g.finde(b.schluessel).name, 'Mac'); assert.equal(g.altGilt(), true);
});
