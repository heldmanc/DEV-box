// Mitschreiben beim Sprechen (home-server #248): Ton teilen, Stücke ohne verlorenes Wort zusammenfügen
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMitschrift, createTeiler, fuege } from '../bausteine/sprache-teile.js';

const warte = ms => new Promise(r => setTimeout(r, ms));
async function bis(f) { for (let i = 0; i < 200; i++) { if (f()) return; await warte(5); } assert.fail('kommt nicht'); }
// Mikrofon: 50 ms je Block bei 16 kHz. Jeder Block trägt seine Nummer, damit fehlende Stücke auffallen
const RATE = 16000, N = RATE / 20, laut = 0.1;
const block = (nr, pegel) => { const a = new Float32Array(N).fill(pegel); a.nr = nr; return a; };
/** [[Sekunden, laut?], …] → Blöcke */
const aufnahme = (...teile) => teile.flatMap(([s, an]) => Array(Math.round(s * 20)).fill(an ? laut : 0)).map((p, i) => block(i, p));
const teile = (bloecke, opt = {}, frei) => { const t = createTeiler({ rate: RATE, ...opt }), out = []; bloecke.forEach((b, i) => { const s = t.push(b, frei?.(i)); if (s) out.push(s); }); const r = t.ende(); if (r) out.push(r); return out; };
const sekunden = s => s.teile.length / 20, nummern = s => s.teile.map(b => b.nr);

test('Teilen: an der Sprechpause, nicht bei jeder kurzen, alles bleibt genau einmal drin', () => {
  const b = aufnahme([3, 1], [0.8, 0], [5, 1], [0.8, 0], [4, 1]), s = teile(b);
  assert.equal(s.length, 2); assert.ok(sekunden(s[0]) > 8.8 && sekunden(s[0]) < 9.7); assert.ok(!s[1].ueberlappt); assert.deepEqual(s.flatMap(nummern), b.map(x => x.nr));
});
test('Teilen: ohne Pause nach 20 Sekunden, mit Überlappung', () => {
  const b = aufnahme([50, 1]), s = teile(b); assert.ok(s.every(x => sekunden(x) <= 20)); assert.equal(s[0].ueberlappt, false);
  for (let i = 1; i < s.length; i++) { assert.equal(s[i].ueberlappt, true); assert.equal(nummern(s[i])[0], nummern(s[i - 1]).at(-1) - 29); }
  assert.equal(nummern(s.at(-1)).at(-1), b.length - 1);
});
test('Teilen: Rechnet der Mac noch, wird das Stück länger statt die Schlange', () => {
  const b = aufnahme([7, 1], [1, 0], [7, 1], [1, 0], [2, 1]); assert.equal(teile(b).length, 3); assert.equal(teile(b, {}, () => false).length, 1);
});
test('Teilen: Stille geht nicht an den Mac, leise Gesprochenes schon', () => {
  assert.deepEqual(teile(aufnahme([45, 0])), []); const leise = aufnahme([5, 1]).map(b => block(b.nr, 0.006)); assert.equal(teile(leise).length, 1);
});
test('Teilen: Leises am Satzende gilt nicht als Pause, dort überlappen die Stücke', () => {
  const b = [...aufnahme([7, 1]), ...Array(60).fill(0.01)].map((x, i) => typeof x === 'number' ? block(i, x) : x), s = teile(b);
  assert.equal(s[1].ueberlappt, true); assert.ok(nummern(s[1])[0] < nummern(s[0]).at(-1)); assert.equal(nummern(s.at(-1)).at(-1), b.length - 1);
});
test('Teilen: Nach der letzten Pause kommt Raumgeräusch nicht als eigenes Stück, leise Gesprochenes schon', () => {
  const mit = ende => [...Array(140).fill(laut), ...Array(18).fill(0.004), ...ende].map((p, i) => block(i, p));
  assert.equal(teile([block(0, 0), block(0, 0), ...mit([])]).length, 1, 'das Mikrofon beginnt oft mit Nullen');
  const leise = teile([...Array(140).fill(laut), ...Array(60).fill(0.0075)].map((p, i) => block(i, p))); assert.equal(nummern(leise.at(-1)).at(-1), 199, 'gleichmäßig leise Gesprochenes bleibt');
  assert.equal(teile(mit([])).length, 1); assert.equal(teile(mit(Array(20).fill(0.008))).length, 2);
});

test('Zusammenfügen: Wiederholte Wörter stehen im Zweifel einmal zu viel da, nie zu wenig', () => {
  const nullen = fuege('Nummer null null null', 'null null null sieben', true); assert.ok(nullen.split('null').length - 1 >= 4, nullen); assert.match(nullen, /sieben$/);
});
test('Zusammenfügen: doppelt Gehörtes fällt weg, sonst bleibt jedes Wort', () => {
  assert.equal(fuege('', 'Hallo.', false), 'Hallo.'); assert.equal(fuege('Hallo.', '', true), 'Hallo.');
  assert.equal(fuege('Das war sehr', 'sehr schön.', false), 'Das war sehr sehr schön.');
  assert.equal(fuege('Ich gehe morgen in die Stadt.', 'In die Stadt und kaufe Brot.', true), 'Ich gehe morgen in die Stadt und kaufe Brot.');
  assert.equal(fuege('ich sehe die Katze und die', 'die Katze und die Maus', true), 'ich sehe die Katze und die Maus');
  assert.equal(fuege('Ich gehe mor', 'gehe morgen einkaufen.', true), 'Ich gehe morgen einkaufen.');
  assert.equal(fuege('und dann kaufe ich Bro', 'aufe ich Brot und Milch', true), 'und dann kaufe ich Brot und Milch');
  assert.equal(fuege('Ich mag die alte Tür', 'die Lampe ist neu', true), 'Ich mag die alte Tür die Lampe ist neu');
  assert.equal(fuege('eins zwei', 'drei vier', true), 'eins zwei drei vier');
});

test('Mitschrift: Text läuft mit, nach dem Ende fehlt nur das letzte Stück', async () => {
  const texte = [], toene = []; let n = 0;
  const m = createMitschrift({ rate: RATE, hoere: async t => { toene.push(t.length); return `Satz ${++n}.`; }, onText: t => texte.push(t) });
  for (const b of aufnahme([7, 1], [1, 0], [7, 1], [1, 0], [2, 1])) { m.push(b); await null; await null; await null; }
  await bis(() => texte.length === 2); assert.deepEqual(texte, ['Satz 1.', 'Satz 1. Satz 2.']);
  assert.equal(await m.fertig(), 'Satz 1. Satz 2. Satz 3.'); assert.equal(toene.length, 3); assert.equal(toene.reduce((a, b) => a + b), 18 * RATE);
});
test('Mitschrift: Bricht die Verbindung ab, bleibt das Stück und geht noch einmal raus', async () => {
  let weg = true; const gehoert = [], m = createMitschrift({ rate: RATE, hoere: async t => { if (weg) throw new Error('Der Mac ist gerade nicht erreichbar.'); gehoert.push(t.length); return 'Teil'; } });
  for (const b of aufnahme([7, 1], [1, 0], [7, 1])) m.push(b);
  await assert.rejects(m.fertig(), /nicht erreichbar/); await assert.rejects(m.fertig(), /nicht erreichbar/); weg = false;
  assert.equal(await m.fertig(), 'Teil Teil'); assert.equal(gehoert.reduce((a, b) => a + b), 15 * RATE); assert.equal(await m.fertig(), 'Teil Teil');
});
test('Mitschrift: Nach einem Aussetzer geht das Stück schon bei der nächsten Pause wieder raus', async () => {
  let n = 0; const texte = [], m = createMitschrift({ rate: RATE, hoere: async () => { if (!n++) throw new Error('weg'); return 'Teil'; }, onText: t => texte.push(t) });
  for (const b of aufnahme([7, 1], [1, 0], [7, 1], [1, 0])) { m.push(b); await warte(0); }
  await bis(() => texte.length === 2); assert.equal(n, 3);
});
test('Mitschrift: Verwerfen, während das Ende noch wartet, ist kein Fehler', async () => {
  const m = createMitschrift({ rate: RATE, hoere: (_, s) => new Promise((_, nein) => s.addEventListener('abort', () => nein(s.reason))) });
  for (const b of aufnahme([3, 1])) m.push(b); const f = m.fertig(); await warte(5); m.verwirf(); assert.equal(await f, '');
});
test('Mitschrift: Nach dem Verwerfen kommt kein Text mehr und die laufende Anfrage bricht ab', async () => {
  let signal, los; const texte = [], m = createMitschrift({ rate: RATE, hoere: (_, s) => { signal = s; return new Promise(r => { los = r; }); }, onText: t => texte.push(t) });
  for (const b of aufnahme([7, 1], [1, 0])) m.push(b);
  await bis(() => signal); m.verwirf(); assert.equal(signal.aborted, true); los('zu spät'); await warte(5); assert.deepEqual(texte, []); assert.equal(await m.fertig(), '');
});
