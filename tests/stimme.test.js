import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
import { laute, lesbar } from '../bausteine/stimme/aussprache.mjs';
import { WEGE, merkeWeg, messeWeg } from '../bausteine/stimme/stimme-messen.mjs';
import { STIMMEN, createStimme, stuecke, wav, zahlen } from '../bausteine/stimme/stimme.mjs';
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
  const y = bau({ kaputt: true }); try { await assert.rejects(y.s.holen(), /Prüfsumme/); assert.equal(y.s.bereit(), false); assert.deepEqual(fs.readdirSync(path.join(y.dir, 'martin')), [], 'nichts Halbes bleibt liegen'); } finally { y.s.ende(); fs.rmSync(y.dir, { recursive: true }); }
});
test('Ist der Rechner zu langsam, übernimmt die andere Stimme', async () => { const x = bau({ dauer: 1500 }); try { await x.s.holen(); for (let i = 0; i < 3; i++) await x.s.sprich('Hallo.'); assert.equal(x.s.bereit(), false); assert.match(x.s.stand().grund, /zu langsam/); assert.equal(await x.s.sprich('Hallo.'), null); } finally { x.s.ende(); fs.rmSync(x.dir, { recursive: true }); } });
test('Ein unaussprechbarer Satz schaltet die Stimme nicht ab', async () => { const x = bau({ mehr: { sprecher: async t => /kaputt/.test(t[0]) ? [] : t } }); try { await x.s.holen(); assert.equal(await x.s.sprich('kaputt'), null); assert.ok(await x.s.sprich('Gut.')); } finally { x.s.ende(); fs.rmSync(x.dir, { recursive: true }); } });
test('Speicher wird nach einer Pause frei und bei Bedarf neu geladen', async () => { const x = bau({ idleMs: 10 }); try { await x.s.holen(); await x.s.sprich('Eins.'); await new Promise(r => setTimeout(r, 60)); assert.equal(x.weg, 1); assert.ok(await x.s.sprich('Zwei.')); assert.equal(x.geladen, 2); } finally { x.s.ende(); fs.rmSync(x.dir, { recursive: true }); } });
test('Aufwärmen lädt genau einmal', async () => { const x = bau(); try { x.s.warm(); assert.equal(x.geladen, 0); await x.s.holen(); x.s.warm(); x.s.warm(); await x.s.sprich('Hallo.'); assert.equal(x.geladen, 1); } finally { x.s.ende(); fs.rmSync(x.dir, { recursive: true }); } });
const PIPER = STIMMEN.find(s => s.archiv);
test('Mehrere Stimmen: jede wird einzeln geladen, geprüft, entpackt und gemessen', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stimmen-')), x = { t: 0, geladen: [], weg: [], entpackt: [] }, neu = () => createStimme({ dir, summe: SUMME, fetch: async () => new Response(DATEI), uhr: () => x.t, sprecher: async t => t, idleMs: 1e6,
    entpacken: async (archiv, ordner, namen) => { x.entpackt.push(namen); for (const n of namen) fs.writeFileSync(path.join(ordner, n), 'x'); },
    laden: async (datei, s) => { x.geladen.push(s.id); return { rate: 16000, ton: async () => { x.t += 200; return new Float32Array(16000); }, ende: async () => { x.weg.push(s.id); } }; } });
  let s = neu(); try {
    assert.ok(STIMMEN.length >= 3 && STIMMEN.every(v => v.name && v.wie && v.lizenz && /^[0-9a-f]{64}$/.test(v.summe)));
    assert.deepEqual(s.liste().map(v => v.bereit), STIMMEN.map(() => false)); assert.equal(await s.sprich('Hallo.', 1, PIPER.id), null);
    await s.vorbereiten(); assert.ok(s.liste().every(v => v.bereit && v.faktor === 0.2), JSON.stringify(s.liste())); assert.equal(x.entpackt.length, STIMMEN.filter(v => v.archiv).length);
    assert.ok(!fs.readdirSync(path.join(dir, PIPER.id)).some(n => /neu|bz2/.test(n)), 'nichts Halbes bleibt liegen');
    assert.equal((await s.sprich('Hallo.', 1, PIPER.id)).readUInt32LE(24), 16000, 'jede Stimme hat ihre eigene Abtastrate'); assert.equal(s.name(PIPER.id), PIPER.name); assert.equal(s.name('gibtsnicht'), 'Martin');
    await s.sprich('Hallo.', 1, 'martin'); assert.equal(x.geladen.length - x.weg.length, 1, 'nur ein Modell liegt im Speicher'); assert.equal(x.weg.at(-1), PIPER.id);
    await s.ende(); const vorher = x.geladen.length; s = neu(); assert.equal(s.liste()[0].faktor, 0.2, 'Messung bleibt erhalten'); await s.vorbereiten(); assert.equal(x.geladen.length, vorher, 'misst nicht noch einmal');
  } finally { await s.ende(); fs.rmSync(dir, { recursive: true }); }
});
test('Eine langsame Stimme sperrt nur sich selbst; eine kaputte hält die anderen nicht auf', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stimmen-')); let t = 0; const s = createStimme({ dir, summe: SUMME, fetch: async a => new Response(String(a).includes(PIPER.archiv) ? 'halb' : DATEI), uhr: () => t, sprecher: async x => x, idleMs: 1e6, entpacken: async (a, o, n) => n.forEach(x => fs.writeFileSync(path.join(o, x), 'x')),
    laden: async (d, v) => ({ rate: 24000, ton: async () => { t += v.id === 'martin' ? 1500 : 100; return new Float32Array(24000); }, ende: async () => {} }) });
  try { await s.vorbereiten(); const l = Object.fromEntries(s.liste().map(v => [v.id, v])); assert.equal(l[PIPER.id].bereit, false); for (let i = 0; i < 3; i++) await s.sprich('Hallo.'); assert.equal(s.bereit('martin'), false); assert.match(s.stand('martin').grund, /zu langsam/); const gut = STIMMEN.find(v => v.archiv && v !== PIPER); assert.equal(s.bereit(gut.id), true); assert.ok(await s.sprich('Hallo.', 1, gut.id)); }
  finally { await s.ende(); fs.rmSync(dir, { recursive: true }); }
});
test('Laute für die weiteren Stimmen: Anfang, Pausen dazwischen, Ende; Unbekanntes fällt weg', () => { assert.deepEqual(zahlen('ab#', { '^': [1], _: [0], $: [2], a: [5], b: [6] }), [1, 0, 5, 0, 6, 0, 2]); });
test('Vorab gesprochene Texte schaltet das Tempo nie ab, auch nicht während einer Pause der Stimme', async () => {
  const x = bau({ dauer: 1500 }); try {
    await x.s.holen(); for (let i = 0; i < 5; i++) assert.ok(await x.s.sprich('Satz.', 1, 'martin', { vorab: true })); assert.equal(x.s.bereit(), true); assert.equal(x.s.liste()[0].faktor, 1.5, 'gemessen wird trotzdem');
    for (let i = 0; i < 3; i++) await x.s.sprich('Live.'); assert.equal(await x.s.sprich('Live.'), null); const geladen = x.geladen;
    assert.ok(await x.s.sprich('Satz.', 1, 'martin', { vorab: true })); assert.ok(await x.s.sprich('Satz.', 1, 'martin', { vorab: true })); assert.equal(x.geladen - geladen, 1, 'nicht für jeden Satz neu laden'); assert.equal(await x.s.sprich('Live.'), null, 'die Pause läuft weiter');
  } finally { await x.s.ende(); fs.rmSync(x.dir, { recursive: true }); }
});
test('Nach einer langsamen Phase wird die Stimme ohne Neustart wieder versucht', async () => {
  let dauer = 1500, t = 0; const x = bau({ mehr: { pauseMs: 60e3, uhr: () => t, laden: async () => ({ ton: async () => { t += dauer; return new Float32Array(24000); }, ende: async () => {} }) } }); try {
    await x.s.holen(); for (let i = 0; i < 3; i++) await x.s.sprich('Live.'); assert.match(x.s.stand().grund, /zu langsam/); t += 59e3; assert.equal(await x.s.sprich('Live.'), null);
    t += 2e3; dauer = 200; assert.deepEqual(x.s.stand(), { bereit: true, laedt: false, grund: '' }); for (let i = 0; i < 5; i++) assert.ok(await x.s.sprich('Live.')); assert.equal(x.s.liste()[0].faktor, 0.2);
  } finally { await x.s.ende(); fs.rmSync(x.dir, { recursive: true }); }
});
test('Startet das Modell nicht, folgt später ein neuer Versuch', async () => {
  let kaputt = true, t = 0; const x = bau({ mehr: { pauseMs: 60e3, uhr: () => t, laden: async () => { if (kaputt) throw new Error('kein Speicher'); return { ton: async () => new Float32Array(24000), ende: async () => {} }; } } }); try {
    await x.s.holen(); assert.equal(await x.s.sprich('Eins.'), null); assert.match(x.s.stand().grund, /nicht starten/); assert.equal(await x.s.sprich('Eins.', 1, 'martin', { vorab: true }), null); kaputt = false; t += 61e3; assert.ok(await x.s.sprich('Zwei.'));
    await x.s.ende(); kaputt = true; x.s.warm(); await x.s.sprich('Drei.'); assert.match(x.s.stand().grund, /nicht starten/); kaputt = false; t += 61e3; assert.ok(await x.s.sprich('Vier.'));
  } finally { await x.s.ende(); fs.rmSync(x.dir, { recursive: true }); }
});
test('Die Messung vergleicht die Rechenwege, merkt sich den schnellsten, und die Stimme lädt danach damit', async () => {
  const x = bau(); let t = 0; try {
    await x.s.holen(); const lade = async (datei, s, o) => ({ ton: async () => { t += o.threads === 4 ? 500 : 1600; return new Float32Array(24000); }, ende: async () => {} });
    const l = []; for (const w of WEGE.filter(w => w.merken)) l.push(await messeWeg({ dir: x.dir, weg: w, laden: lade, sprecher: async a => a, uhr: () => t }));
    assert.deepEqual(l.map(r => [r.id, r.faktor]), [['alle', 1.6], ['vier', 0.5], ['zwei', 1.6]]); assert.equal(merkeWeg(x.dir, [...l, { id: 'coreml', faktor: 0.1 }, { id: 'zwei', fehler: 'x' }]).id, 'vier', 'Core ML wird nur gemessen, Fehler zählen nicht');
    const wie = []; const s = createStimme({ dir: x.dir, laden: async (d, v, o) => { wie.push([v.id, o]); return { ton: async () => new Float32Array(24000), ende: async () => {} }; }, sprecher: async a => a }); await s.sprich('Hallo.'); await s.ende(); assert.deepEqual(wie, [['martin', { threads: 4 }]]);
    assert.equal(merkeWeg(x.dir, [{ id: 'alle', fehler: 'x' }]), null); assert.ok(fs.existsSync(path.join(x.dir, 'rechnen.json')), 'ohne Ergebnis bleibt der alte Stand');
  } finally { await x.s.ende(); fs.rmSync(x.dir, { recursive: true }); }
});
