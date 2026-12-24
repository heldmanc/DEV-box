import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createBilder } from '../bausteine/bilder/bilder.mjs';
import { abbildung, groesse, gueltig } from '../bausteine/bilder/entzerren.js';

test('bilder: speichert nur echte Bilder im eigenen Ordner, löschen darf man zweimal', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bilder-')), b = createBilder(dir), jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(20)]);
  try {
    await b.speichere('app', 'foto-1', jpg); assert.deepEqual(await b.lies('app', 'foto-1'), { inhalt: jpg, typ: 'image/jpeg' }); assert.deepEqual(readdirSync(join(dir, 'app')), ['foto-1']);
    await assert.rejects(b.speichere('app', 'foto-2', Buffer.from('<svg xmlns="x"></svg>')), { status: 415 }); await assert.rejects(b.speichere('app', '../x-y', jpg), { status: 400 }); await assert.rejects(b.speichere('../app', 'foto', jpg), { status: 400 });
    await b.loesche('app', 'foto-1'); await b.loesche('app', 'foto-1'); await assert.rejects(b.lies('app', 'foto-1'), { status: 404 });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test('bilder: Entzerren bildet die Ecken aufeinander ab', () => {
  const e = [{ x: 20, y: 10 }, { x: 85, y: 20 }, { x: 90, y: 80 }, { x: 10, y: 90 }], [a, b, c, d, f, g, i, j] = abbildung(e, 200, 100), n = i * 200 + j * 100 + 1;
  assert.ok(Math.abs((a * 200 + b * 100 + c) / n - 90) < 1e-6 && Math.abs((d * 200 + f * 100 + g) / n - 80) < 1e-6);
  assert.ok(gueltig(e) && !gueltig([e[1], e[0], e[2], e[3]])); assert.equal(groesse(e, 40).w, 40);
});
