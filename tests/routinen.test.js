import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../bausteine/routinen/routinen.mjs';

test('Routine anlegen, abhaken, heute dran; Challenge mit Fortschritt', () => {
  const r = R.neu('routine', 'sport', { proWoche: 2, jetzt: 'T' }), c = R.neu('challenge', 'Früh raus', { dauer: 10, start: '2026-12-22', jetzt: 'T' });
  assert.equal(r.title, 'Sport');
  assert.deepEqual(R.heuteDran({ r }, '2026-12-24'), ['r']);
  assert.deepEqual(R.heuteDran({ r: R.haken(r, '2026-12-24', true, 'T') }, '2026-12-24'), []);
  assert.deepEqual(R.stand(R.lies(c), '2026-12-24'), { tag: 3, dauer: 10, geschafft: 0, vorbei: false, beginnt: false });
  assert.equal(R.lies({ daten: 'kaputt' }), null);
});

test('Übernahme lehnt fremde Dateien ab', async () => {
  await assert.rejects(R.ausSicherung('{}', 'x'), /keine Sicherung/);
});
