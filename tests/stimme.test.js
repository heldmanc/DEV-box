import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
import { laute, lesbar } from '../bausteine/stimme/aussprache.mjs';
import { createStimme, stuecke, wav } from '../bausteine/stimme/stimme.mjs';
test('Abkürzungen, Jahreszahlen und Fremdwörter klingen richtig', () => {
  assert.equal(lesbar('Das ist z. B. ein **Code** [1, 2].'), 'Das ist zum Beispiel ein Code .'); assert.equal(lesbar('Um 1800, dann 1982 und die 1970er'), 'Um 18 hundert, dann 19 hundert 82 und die 19 hundert 70er');
  assert.equal(lesbar('1500 Euro und 1.234 Karten, 2027'), '1500 Euro und 1.234 Karten, 2027'); assert.equal(lesbar('Jazz-Voicings bei Miles'), 'Dschäss-Woissings bei Mails'); assert.equal(lesbar('S. 12, ca. 5 %'), 'Seite 12, etwa 5 Prozent');
});
test('Satzzeichen bleiben, Sprachmarken und Lücken von espeak verschwinden', async () => {
  const gefragt = []; const l = await laute('Eine Party, und du? Der Code (ein Medium) wurde wichtig.', async t => { gefragt.push(...t); return t.map(x => ({ 'Eine Party': 'aɪnə (en)pˈɑːti(de)', 'und du': 'ʊnt duː', 'Der Code': 'dɛɾ kˈoːt', 'ein Medium': 'aɪn mˈeː', 'wurde wichtig': 'vˌ??də vˈɪç' })[x]); });
  assert.equal(l, 'aɪnə pˈɑːti, ʊnt duː? dɛɾ kˈoːd, aɪn mˈeː, vˌʊɐdə vˈɪç.'); assert.equal(await laute(' … ', async () => []), ''); assert.equal(await laute('Eins zwei, drei', async t => t.length > 1 ? ['a'] : t[0] === 'drei' ? ['d'] : ['e', 'z']), 'e z, d'); await assert.rejects(laute('Eins, zwei', async () => []), /unvollständig/);
});
test('Lange Sätze werden an Pausen geteilt', () => { const s = stuecke('Das ist ein Satz, der weitergeht. '.repeat(30)); assert.ok(s.length > 2 && s.every(x => x.length <= 300)); assert.equal(stuecke('x'.repeat(700)).join('').length, 700); });
test('Der Ton ist eine gültige Datei', () => { const b = wav([Float32Array.of(0, 1, -2)], 24000); assert.equal(b.toString('latin1', 0, 4), 'RIFF'); assert.equal(b.readUInt32LE(24), 24000); assert.equal(b.length, 44 + 6); assert.equal(b.readInt16LE(48), -32767); });
const DATEI = Buffer.from('modell'), SUMME = crypto.createHash('sha256').update(DATEI).digest('hex');
function bau(o = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stimme-')), x = { dir, geladen: 0, weg: 0, holen: 0, t: 0 };
  x.s = createStimme({ dir, summe: SUMME, fetch: async () => { x.holen++; return new Response(o.kaputt ? 'halb' : DATEI); }, laden: async () => { x.geladen++; return { ton: async l => { x.t += o.dauer ?? 100; return new Float32Array(24000); }, ende: async () => { x.weg++; } }; }, sprecher: async t => t, uhr: () => x.t, idleMs: o.idleMs ?? 1e6, ...o.mehr }); return x;
}
test('Ohne Modell nicht bereit; nach dem Laden mit richtiger Prüfsumme schon', async () => {
  const x = bau(); try { assert.equal(x.s.bereit(), false); assert.equal(await x.s.sprich('Hallo.'), null); await x.s.holen(); assert.equal(x.s.bereit(), true); assert.equal((await x.s.sprich('Hallo.', 0.9)).toString('latin1', 0, 4), 'RIFF'); await x.s.holen(); assert.equal(x.holen, 1); } finally { x.s.ende(); fs.rmSync(x.dir, { recursive: true }); }
  const y = bau({ kaputt: true }); try { await assert.rejects(y.s.holen(), /Prüfsumme/); assert.equal(y.s.bereit(), false); assert.deepEqual(fs.readdirSync(y.dir), [], 'nichts Halbes bleibt liegen'); } finally { y.s.ende(); fs.rmSync(y.dir, { recursive: true }); }
});
test('Ist der Rechner zu langsam, übernimmt die andere Stimme', async () => { const x = bau({ dauer: 1500 }); try { await x.s.holen(); for (let i = 0; i < 3; i++) await x.s.sprich('Hallo.'); assert.equal(x.s.bereit(), false); assert.match(x.s.stand().grund, /zu langsam/); assert.equal(await x.s.sprich('Hallo.'), null); } finally { x.s.ende(); fs.rmSync(x.dir, { recursive: true }); } });
test('Ein unaussprechbarer Satz schaltet die Stimme nicht ab', async () => { const x = bau({ mehr: { sprecher: async t => /kaputt/.test(t[0]) ? [] : t } }); try { await x.s.holen(); assert.equal(await x.s.sprich('kaputt'), null); assert.ok(await x.s.sprich('Gut.')); } finally { x.s.ende(); fs.rmSync(x.dir, { recursive: true }); } });
test('Speicher wird nach einer Pause frei und bei Bedarf neu geladen', async () => { const x = bau({ idleMs: 10 }); try { await x.s.holen(); await x.s.sprich('Eins.'); await new Promise(r => setTimeout(r, 60)); assert.equal(x.weg, 1); assert.ok(await x.s.sprich('Zwei.')); assert.equal(x.geladen, 2); } finally { x.s.ende(); fs.rmSync(x.dir, { recursive: true }); } });
test('Aufwärmen lädt genau einmal', async () => { const x = bau(); try { x.s.warm(); assert.equal(x.geladen, 0); await x.s.holen(); x.s.warm(); x.s.warm(); await x.s.sprich('Hallo.'); assert.equal(x.geladen, 1); } finally { x.s.ende(); fs.rmSync(x.dir, { recursive: true }); } });
