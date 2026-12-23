import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ueberblick, verbreitung } from '../bausteine/ueberblick/ueberblick.mjs';
const f = (id, passung, verbreitung, bekannt) => ({ id, passung, verbreitung, bekannt }), viele = Array.from({ length: 20 }, (_, i) => f('f' + i, 5 - i / 5, 3, true));
const ids = r => r.eintraege.map(e => e.id);

test('Drei Stufen ohne Lücke und ohne Wiederholung', () => {
  const a = [1, 2, 3, 4].map(stufe => ueberblick(viele, { stufe })); assert.deepEqual(a.map(x => x.eintraege.length), [4, 6, 10, 0]); assert.equal(new Set(a.flatMap(ids)).size, 20); assert.deepEqual(a.map(x => x.mehr), [true, true, false, false]);
});
test('Passung schlägt Verbreitung', () => assert.deepEqual(ids(ueberblick([f('bekannt', 3, 5), f('passend', 5, 1)])), ['passend', 'bekannt']));
test('Fehlt die Verbreitung, wird niemand bestraft', () => assert.deepEqual(ids(ueberblick([f('a', 4, 1), f('ohne', 4, null), f('b', 4, 5)])), ['b', 'ohne', 'a']));
test('Etwas Neues und etwas wenig Zitiertes ist immer in der ersten Stufe, ist aber passend', () => {
  const l = [...viele, f('neu', 3.4, 5, false), f('leise', 3.3, 1, false), f('unpassend', 0.5, 5, false)], e = ueberblick(l).eintraege; assert.ok(e.some(x => !x.bekannt)); assert.ok(e.some(x => x.id === 'leise')); assert.ok(!e.some(x => x.id === 'unpassend')); assert.equal(e.length, 4);
  assert.ok(e.find(x => x.id === 'leise').warum.includes('wenig zitiert'));
});
test('Der Filter zählt richtig und gilt für alle Stufen', () => { const l = [...viele, f('neu', 1, 1, false)]; assert.deepEqual(ids(ueberblick(l, { filter: 'neu' })), ['neu']); const r = ueberblick(l); assert.equal(r.bekannt + r.neu, r.eintraege.length); assert.equal(ueberblick(l, { filter: 'bekannt' }).eintraege.every(e => e.bekannt), true); });
test('Leere Liste und falsche Stufe', () => { assert.deepEqual(ueberblick([]).eintraege, []); assert.throws(() => ueberblick(viele, { stufe: 0 })); });
test('Verbreitung zählt alle Ausgaben zusammen, zu wenig Daten heißt unbekannt statt unbedeutend', () => {
  // OpenAlex am 23.12.2026: „Liebe als Passion“ deutsch 2, 1, 0, 0 und englisch 208
  assert.equal(verbreitung([2, 1, 0, 0]), null); assert.equal(verbreitung([2, 1, 0, 0, 208]), 3); assert.equal(verbreitung([]), null); assert.equal(verbreitung([12]), 1); assert.equal(verbreitung([50000]), 5);
  const r = ueberblick([f('klassiker', 5, verbreitung([2, 1]), true), f('anderes', 4.5, 4, true)]); assert.equal(r.eintraege[0].id, 'klassiker');
});
