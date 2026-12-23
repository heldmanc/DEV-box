import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aendere, daten, ersetze, fassungen, merke, neu, verbinde, zurueck } from '../bausteine/verlauf/verlauf.mjs';
const T = n => new Date(Date.UTC(2026, 11, n, 12)).toISOString();
const k = () => neu({ id: 'a', titel: 'Alt', text: 'x', links: [] }, { wann: T(1), text: 'aus einem Gespräch' });

test('Eine Änderung braucht einen Grund und hebt die Fassung davor auf', () => {
  const a = k(); assert.throws(() => aendere(a, { titel: 'Neu' }, ' ', { wann: T(2) }), /Grund/);
  const b = aendere(a, { titel: 'Neu' }, 'klarer', { wann: T(2) }), v = b.verlauf.at(-1);
  assert.equal(b.titel, 'Neu'); assert.equal(a.titel, 'Alt', 'Das Original bleibt unberührt'); assert.deepEqual(v.felder, ['titel']); assert.deepEqual(v.vorher, { titel: 'Alt' }); assert.equal(v.grund, 'klarer');
});
test('Ohne echte Änderung entsteht kein Eintrag', () => { const a = k(); assert.equal(aendere(a, { titel: 'Alt' }, 'egal'), a); });
test('Interne Felder lassen sich nicht über eine Änderung umschreiben', () => { const b = aendere(k(), { id: 'z', verlauf: [], titel: 'N' }, 'g'); assert.equal(b.id, 'a'); assert.equal(b.verlauf.length, 2); });
test('Drei Daten: erstellt, geändert, zuletzt im Gespräch', () => {
  let a = k(); assert.deepEqual(daten(a), { erstellt: T(1), geaendert: null, gespraech: null });
  a = merke(a, 'gespräch', 'kam im Team auf', { wann: T(3) }); a = aendere(a, { text: 'y' }, 'g', { wann: T(4) });
  assert.deepEqual(daten(a), { erstellt: T(1), geaendert: T(4), gespraech: T(3) });
});
test('Gespräche landen nur als kurze Notiz im Verlauf', () => { assert.throws(() => merke(k(), 'gespräch', 'a'.repeat(281)), /kurz/); assert.throws(() => merke(k(), 'notiz', ' '), /leer/); assert.throws(() => merke(k(), 'geändert', 'x'), /Art/); });
test('Eine alte Fassung zurückholen ist selbst ein Eintrag', () => {
  let a = aendere(k(), { titel: 'B' }, '1'); a = aendere(a, { text: 'z', titel: 'C' }, '2');
  assert.deepEqual(fassungen(a).map(f => f.titel), ['Alt', 'B', 'C']);
  const r = zurueck(a, 0, 'war besser'); assert.equal(r.titel, 'Alt'); assert.equal(r.text, 'x'); assert.equal(r.verlauf.length, 4); assert.equal(r.verlauf.at(-1).art, 'zurückgeholt'); assert.deepEqual(fassungen(r).at(-1).titel, 'Alt');
});
test('Ein Feld, das erst später dazukam, verschwindet beim Zurückholen wieder', () => { const a = aendere(k(), { einwand: 'E' }, 'g'); assert.equal('einwand' in fassungen(a)[0], false); assert.equal('einwand' in zurueck(a, 0, 'g'), false); });
test('Verbinden verlangt eine Art und eine Begründung, doppelt geht nicht', () => {
  const a = verbinde(k(), 'b', 'widerspricht', 'andere Annahme'); assert.deepEqual(a.links, [['b', 'widerspricht']]); assert.equal(a.verlauf.at(-1).grund, 'andere Annahme');
  assert.throws(() => verbinde(a, 'b', 'widerspricht', 'x'), /schon/); assert.throws(() => verbinde(k(), 'b', 'irgendwie', 'x'), /Art/); assert.throws(() => verbinde(k(), 'b', 'ergänzt', ''), /Grund/); assert.throws(() => verbinde(k(), 'a', 'ergänzt', 'x'), /selbst/);
});
test('Entscheidungen werden ersetzt, nicht umgeschrieben', () => {
  const [alt, nv] = ersetze({ ...k(), status: 'gilt' }, { id: 'n', titel: 'Neu' }, 'Forschung', { wann: T(9) });
  assert.equal(alt.titel, 'Alt'); assert.equal(alt.status, 'ersetzt'); assert.equal(alt.ersetztDurch, 'n'); assert.equal(nv.status, 'gilt'); assert.equal(nv.ersetzt, 'a'); assert.equal(nv.verlauf.length, 1); assert.throws(() => ersetze(alt, { id: 'm' }, 'g'), /schon ersetzt/);
});
