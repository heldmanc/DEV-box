import { test } from 'node:test';
import assert from 'node:assert/strict';
import { einfluss, sollFragen, ueberblick, verbreitung } from '../bausteine/ueberblick/ueberblick.mjs';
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
const u = (id, gut, neu, verbreitung, thema = 'T') => ({ id, gut, neu, verbreitung, thema });
test('Das eigene Urteil zählt ab dem ersten Mal, wächst mit der Zahl und bleibt gedeckelt', () => {
  assert.equal(einfluss([]), 0); const eins = einfluss([u('a', true)]); assert.ok(eins > 0 && eins < 0.05); assert.ok(einfluss(Array(40).fill(u('a', true))) > eins); assert.equal(einfluss(Array(5000).fill(u('a', true))), 0.3);
});
test('Ein einzelnes Urteil kippt nichts, viele verschieben die Reihenfolge', () => {
  const l = [f('x', 4.4, 3, true), f('y', 4, 3, false)], o = n => ids(ueberblick(l, { urteile: Array.from({ length: n }, (_, i) => u('z' + i, true, true, 3)).concat(Array.from({ length: n }, (_, i) => u('w' + i, false, false, 3))) }));
  assert.deepEqual(o(1), ['x', 'y']); assert.deepEqual(o(60), ['y', 'x']);
});
test('„Passt nicht“ gilt für diesen Treffer nur in diesem Thema', () => {
  const l = [f('x', 4.1, 3, true), f('y', 4, 3, true)], v = Array(30).fill(u('x', false, false, 3, 'Liebe')).concat(Array(30).fill(u('q', true, false, 3, 'Liebe'))); assert.deepEqual(ids(ueberblick(l, { urteile: v, thema: 'Liebe' })), ['y', 'x']); assert.deepEqual(ids(ueberblick(l, { urteile: v, thema: 'Geld' })), ['x', 'y']);
});
test('Auch wer nur Bekanntes mag, sieht weiter etwas Neues', () => { const v = Array(300).fill(u('b', true, false, 5)).concat(Array(300).fill(u('n', false, true, 2))); assert.ok(ueberblick([...viele, f('neu', 3, 3, false)], { urteile: v }).eintraege.some(e => !e.bekannt)); });
test('Regler verschieben in ihre Richtung und haben Grenzen', () => { const l = [f('klassiker', 4, 5, true), f('neu', 4, 3, false)]; assert.equal(ids(ueberblick(l))[0], 'klassiker'); assert.equal(ids(ueberblick(l, { regler: 2 }))[0], 'neu'); assert.deepEqual(ids(ueberblick(l, { regler: 99 })), ids(ueberblick(l, { regler: 3 }))); });
test('Wann der Agent nach der Auswahl fragt: anfangs immer, später seltener, nie nach eigenem Urteil', () => { assert.deepEqual([0, 4, 5, 6, 8].map(n => sollFragen(n, false)), [true, true, true, false, true]); assert.equal(sollFragen(0, true), false); });
test('Die Verbreitung zählt nie mehr als ein Viertel, auch nicht mit dem Regler auf „mehr Bekanntes“', () => {
  // Bei genau einem Viertel wiegen 4 Stufen Verbreitung so viel wie 1,33 Passung. Alle sind schon bekannt, damit nur dieser Anteil wirkt
  const l = [f('beliebt', 3.6, 5, true), f('passend', 5, 1, true)]; for (const regler of [-3, -2, -1, 0, 1, 2, 3]) assert.deepEqual(ids(ueberblick(l, { regler })), ['passend', 'beliebt'], `Regler ${regler}`);
  assert.deepEqual(ids(ueberblick([f('beliebt', 3.7, 5, true), f('passend', 5, 1, true)], { regler: -3 })), ['beliebt', 'passend'], 'ein Viertel bleibt es');
});
