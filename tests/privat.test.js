import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ansicht, brueckenThemen, nurFrei } from '../bausteine/privat/privat.mjs';
const T = [{ name: 'Systemtheorie', claude: true, gast: true }, { name: 'Arbeit', claude: false, gast: true }, { name: 'Beziehung' }];
const K = [{ id: 'code', titel: 'Liebe als Code', themen: ['Systemtheorie'], oben: 'streit', links: [['streit', 'wendet an', 'Unser Streit am Montag'], ['po', 'ergänzt', 'Gleiches Prinzip']], verlauf: [{ text: 'Unser Streit' }], frage: 'Warum streiten wir?', herkunft: { frage: 'privat?', werk: 'Luhmann' } },
  { id: 'streit', titel: 'Streit', themen: ['Beziehung'], links: [] }, { id: 'po', titel: 'Team', themen: ['Arbeit'], links: [] }, { id: 'ohne', titel: 'Ohne Thema', themen: [], links: [] }];
test('Eine Brücke zu einem privaten Thema ist selbst privat', () => {
  const b = { id: 'b', titel: 'Brücke', themen: brueckenThemen(K[0], K[1]), links: [] }; assert.deepEqual(b.themen, ['Systemtheorie', 'Beziehung']);
  for (const wer of ['claude', 'gast']) assert.equal(nurFrei(T, wer)(b), false);
  assert.deepEqual(brueckenThemen(K[0], K[3]), [], 'ohne Thema heißt privat, auch für die Brücke');
});
test('Du siehst alles', () => assert.equal(ansicht(K, T, 'ich'), K));
test('Ein Gast sieht weder private Karten noch Spuren davon', () => {
  const g = ansicht(K, T, 'gast'); assert.deepEqual(g.map(k => k.id), ['code', 'po']); assert.deepEqual(g[0].links, [['po', 'ergänzt', 'Gleiches Prinzip']]);
  assert.doesNotMatch(JSON.stringify(g), /[Ss]treit|privat/); assert.equal(K[0].links.length, 2, 'das Original bleibt');
});
test('Claude bekommt weniger als ein Gast, wenn du es so einstellst', () => assert.deepEqual(ansicht(K, T, 'claude').map(k => k.id), ['code']));
test('Im Zweifel gesperrt', () => { assert.throws(() => ansicht(K, T, 'admin'), /Unbekannt/); assert.throws(() => ansicht(K, T), /Unbekannt/); assert.deepEqual(ansicht(K, [], 'gast'), []); assert.equal(nurFrei([{ name: 'A', gast: 'ja' }], 'gast')({ themen: ['A'] }), false); });
