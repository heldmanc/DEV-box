import { test } from 'node:test'; import assert from 'node:assert/strict';
import { monat, schiebe } from '../bausteine/kalender/kalender.js';

test('Monatsraster: Montag zuerst, leere Felder am Rand, Schaltjahr', () => {
  const d = monat('2026-12');
  assert.equal(d.titel, 'Dezember 2026');
  assert.ok(d.wochen.every(w => w.length === 7));
  assert.deepEqual(d.wochen[0], [null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  assert.deepEqual(d.wochen.at(-1), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null]);
  assert.equal(monat('2028-02').wochen.flat().filter(Boolean).length, 29);
});
test('Blättern über den Jahreswechsel', () => {
  assert.equal(schiebe('2026-12', 1), '2027-01');
  assert.equal(schiebe('2027-01', -1), '2026-12');
});
