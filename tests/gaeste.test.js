import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createGaeste } from '../bausteine/gaeste/gastzugang.mjs';

test('Gäste: Code gilt 7 Tage, nur Prüfsummen gespeichert, Beenden trifft nur eine Person', t => {
  const dir = mkdtempSync(join(tmpdir(), 'gast-')); t.after(() => rmSync(dir, { recursive: true }));
  let jetzt = 1e12; const auf = () => createGaeste({ dir, now: () => jetzt }), g = auf(), code = g.code('anna'), a = g.anmelden(code, 'iPhone'), b = g.anmelden(g.code('ben'), '');
  assert.equal(auf().finde(a).person, 'anna'); assert.equal(g.anmelden('FALSCH', ''), null);
  for (const f of readdirSync(dir)) { const s = readFileSync(join(dir, f), 'utf8'); assert.ok(!s.includes(code.replaceAll('-', '')) && !s.includes(a)); assert.equal(statSync(join(dir, f)).mode & 0o777, 0o600); }
  jetzt += 7 * 864e5 + 1; assert.equal(g.anmelden(code, ''), null); assert.equal(g.finde(a).person, 'anna');
  g.beenden('anna'); assert.equal(g.finde(a), null); assert.equal(g.finde(b).person, 'ben');
  g.abgleich([]); g.abgleich(['ben']); assert.equal(g.finde(b), null, 'gleicher Name kommt nicht zurück');
});
