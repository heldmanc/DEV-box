import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alleVerbindungen, sucheVerbindungen } from '../bausteine/verbindungen/verbindungen.mjs';
import { neu, verbinde } from '../bausteine/verlauf/verlauf.mjs';
const k = (id, titel, ...l) => l.reduce((a, x) => verbinde(a, ...x), neu({ id, titel }));
const K = [k('liebe', 'Liebe als Medium', ['geld', 'ergänzt', 'Beide machen etwas Unwahrscheinliches wahrscheinlich.'], ['fromm', 'widerspricht', 'Fromm sieht eine Fähigkeit, Luhmann eine Regel.']), k('geld', 'Geld als Medium', ['team', 'wendet an', 'Vertrauen ersetzt die Prüfung im Einzelfall.']), k('fromm', 'Kunst des Liebens'), k('team', 'Vertrauen im Team'), k('macht', 'Macht', ['geld', 'ergänzt', 'Auch Macht erhöht die Wahrscheinlichkeit, dass andere mitmachen.'])];
const paare = r => r.map(v => v.von + '>' + v.nach);

test('Das Warum macht Verbindungen quer durch die Themen auffindbar', () => assert.deepEqual(new Set(paare(sucheVerbindungen(K, 'Was macht Dinge wahrscheinlicher?'))), new Set(['liebe>geld', 'macht>geld'])));
test('Treffer im Warum stehen vor Treffern im Titel', () => { const r = sucheVerbindungen(K, 'Vertrauen'); assert.equal(r[0].grund, 'Vertrauen ersetzt die Prüfung im Einzelfall.'); assert.deepEqual(sucheVerbindungen(K, 'Fromm')[0].woerter, ['fromm']); });
test('Mehrere Stichwörter: wer mehr trifft, steht vorn', () => assert.equal(paare(sucheVerbindungen(K, 'Fähigkeit Regel Geld'))[0], 'liebe>fromm'));
test('Nach Art filtern, auch ohne Stichwort', () => { assert.deepEqual(paare(sucheVerbindungen(K, '', { art: 'widerspricht' })), ['liebe>fromm']); assert.deepEqual(paare(sucheVerbindungen(K, 'Welche Verbindungen gibt es, bei denen etwas widerspricht?')), ['liebe>fromm']); });
test('Nur Füllwörter oder nichts Passendes ergibt nichts', () => { assert.deepEqual(sucheVerbindungen(K, 'und die mit'), []); assert.deepEqual(sucheVerbindungen(K, 'Photosynthese'), []); });
test('Verweise auf gelöschte Karten und alte ohne Warum stören nicht', () => { const alt = [{ id: 'a', titel: 'A', links: [['b', 'ergänzt'], ['weg', 'ergänzt']] }, { id: 'b', titel: 'B' }], r = alleVerbindungen(alt); assert.equal(r.length, 1); assert.equal(r[0].grund, ''); });
test('Private Verbindungen lassen sich ausschließen, sobald eine Seite privat ist', () => assert.deepEqual(paare(sucheVerbindungen(K, 'wahrscheinlich', { sichtbar: x => x.id !== 'liebe' })), ['macht>geld']));
