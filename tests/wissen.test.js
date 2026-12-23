import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWissen } from '../bausteine/wissen/wissen.mjs';

const PACK = { karten: [
  { nr: 1, titel: 'Liebe als Medium', aussage: 'Liebe ist ein Code.', beispiel: 'Ein Blick', themen: ['Systemtheorie', 'Erfunden'], links: [2, 1, 99], quelle: 'Liebe als Passion', fragen: ['Wozu?'] },
  { nr: 2, titel: 'Doppelte Kontingenz', aussage: 'Beide warten.', beispiel: '', themen: ['Systemtheorie'], links: [], quelle: '', fragen: [] }
], kapitel: [{ titel: 'Einstieg', karten: [2, 1, 7] }] };
const sse = (text, stop = 'end_turn', out = 1000) => [
  { type: 'message_start', message: { usage: { input_tokens: 500, output_tokens: 1 } } },
  { type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: 'geheim' } },
  ...text.match(/[^]{1,40}/g).map(t => ({ type: 'content_block_delta', delta: { type: 'text_delta', text: t } })),
  { type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: out } }, { type: 'message_stop' }
].map(e => `event: ${e.type}\r\ndata: ${JSON.stringify(e)}\r\n\r\n`).join('');
// In kleine Stücke zerlegt, damit Umlaute und Zeilen mitten im Paket brechen
const body = s => new ReadableStream({ start(c) { const b = new TextEncoder().encode(s); for (let i = 0; i < b.length; i += 7) c.enqueue(b.subarray(i, i + 7)); c.close(); } });
function setup({ answer = () => new Response(body(sse(JSON.stringify(PACK)))), ...rest } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'wissen-')), keyFile = join(dir, 'key.txt'), calls = []; writeFileSync(keyFile, 'sk-test\n');
  const opt = { dir, keyFile, fetch: async (url, o) => { calls.push({ url, ...o, json: JSON.parse(o.body) }); return answer(); }, ...rest };
  return { w: createWissen(opt), calls, opt, dir };
}
const ask = { frage: 'Wie beschreibt Luhmann Liebe?', themen: [{ name: 'Systemtheorie', offen: true }] };

test('Ein Vorschlag allein schickt nichts ins Internet, erst das Okay', async () => {
  const { w, calls } = setup(), v = w.vorschlagen(ask);
  assert.equal(calls.length, 0); assert.ok(v.hoechstens > 0); assert.match(v.gesendet, /Luhmann/);
  await w.freigeben(v.id); assert.equal(calls.length, 1);
  assert.equal(calls[0].json.messages[0].content, v.gesendet, 'Gesendet wird genau das Gezeigte');
});
test('Ein Okay gilt genau einmal, auch bei doppeltem Tippen', async () => {
  const { w, calls } = setup(), v = w.vorschlagen(ask);
  const r = await Promise.allSettled([w.freigeben(v.id), w.freigeben(v.id)]);
  assert.deepEqual(r.map(x => x.status), ['fulfilled', 'rejected']); assert.equal(calls.length, 1);
  await assert.rejects(w.freigeben('erfunden'), { status: 404 });
});
test('Abgelehnt oder abgelaufen heißt: keine Anfrage', async () => {
  let t = 1e12; const { w, calls } = setup({ now: () => t });
  const a = w.vorschlagen(ask); w.ablehnen(a.id); await assert.rejects(w.freigeben(a.id), { status: 404 });
  const b = w.vorschlagen(ask); t += 31 * 60e3; await assert.rejects(w.freigeben(b.id), { status: 404 }); assert.equal(calls.length, 0);
});
test('Gesperrte Themen und gemischte Karten verlassen den Mac nie', () => {
  const { w } = setup();
  assert.throws(() => w.vorschlagen({ ...ask, themen: [{ name: 'Beziehung', offen: false }] }), { status: 403 });
  assert.throws(() => w.vorschlagen({ ...ask, themen: [...ask.themen, { name: 'Beziehung' }] }), { status: 403 });
  assert.throws(() => w.vorschlagen({ ...ask, themen: [] }), { status: 400 });
  const v = w.vorschlagen({ ...ask, vorhanden: [{ titel: 'Autopoiesis', themen: ['Systemtheorie'] }, { titel: 'Streit gestern', themen: ['Systemtheorie', 'Beziehung'] }, { titel: 'Ohne Thema', themen: [] }] });
  assert.match(v.gesendet, /Autopoiesis/); assert.doesNotMatch(v.gesendet, /Streit|Ohne Thema/);
});
test('Aus der Antwort werden Entwürfe mit geprüften Verknüpfungen und Kapiteln', async () => {
  const { w } = setup({ now: () => Date.UTC(2026, 11, 23, 16, 10) }), v = w.vorschlagen(ask), p = await w.freigeben(v.id), [a, b] = p.karten;
  assert.equal(p.karten.length, 2); assert.deepEqual(a.links, [b.id]); assert.deepEqual(a.tags, ['Systemtheorie']);
  assert.match(a.id, /^[a-zA-Z0-9][\w-]{0,59}$/); assert.match(a.source, /nicht nachgeschlagen/);
  assert.deepEqual(a.herkunft, { art: 'claude', stand: 'zusammengefasst', datum: '2026-12-23T16:10:00.000Z', frage: ask.frage, anfrage: v.gesendet, modell: 'claude-opus-5-6', paket: p.id, werk: 'Liebe als Passion' }); assert.deepEqual(p.kapitel, [{ titel: 'Einstieg', karten: [b.id, a.id] }]);
  assert.equal(b.title, 'Doppelte Kontingenz');
});
test('Ein bezahltes Paket übersteht einen Neustart, Dateien sind geschützt', async () => {
  const { w, opt, dir } = setup(), p = await w.freigeben(w.vorschlagen(ask).id), n = createWissen(opt);
  assert.deepEqual(n.paket(p.id), p); assert.throws(() => n.paket('../key'), { status: 404 });
  for (const f of ['wissen-kosten.json', `paket-${p.id}.json`]) assert.equal(statSync(join(dir, f)).mode & 0o777, 0o600);
  assert.ok(Math.abs(n.kosten().verbraucht - (500 * 4 + 1000 * 20) / 1e6) < 1e-9);
});
test('Das Monatslimit hält, auch bei gleichzeitigen Freigaben', async () => {
  let t = Date.UTC(2026, 11, 23); const { w, calls } = setup({ now: () => t, limit: 0.5 }), a = w.vorschlagen(ask), b = w.vorschlagen(ask);
  const r = await Promise.allSettled([w.freigeben(a.id), w.freigeben(b.id)]);
  assert.equal(r[1].reason.status, 402); assert.equal(calls.length, 1);
  t = Date.UTC(2027, 0, 2); assert.equal(w.kosten().verbraucht, 0);
});
test('Abgebrochene, abgeschnittene und abgelehnte Antworten ergeben keine Karten', async () => {
  for (const [antwort, status] of [[sse('{"karten":[', 'max_tokens'), 502], [sse('Nein', 'refusal'), 422], [sse('{}', 'schema_enforcement_failed'), 502], [sse('{"kar').split('event: message_delta')[0], 502], [sse('kein json'), 502]]) {
    const { w } = setup({ answer: () => new Response(body(antwort)) }); await assert.rejects(w.freigeben(w.vorschlagen(ask).id), { status }); assert.ok(w.kosten().verbraucht > 0);
  }
});
test('Fehler von außen kosten nichts und verraten weder Schlüssel noch Frage', async () => {
  for (const answer of [() => new Response('sk-test Luhmann', { status: 401 }), () => new Response('', { status: 529 }), () => { throw new TypeError('sk-test'); }]) {
    const { w } = setup({ answer });
    await assert.rejects(w.freigeben(w.vorschlagen(ask).id), e => !/sk-test|Luhmann/.test(e.message) && e.status >= 500); assert.equal(w.kosten().verbraucht, 0);
  }
  const { w } = setup({ keyFile: '/gibt/es/nicht' }); await assert.rejects(w.freigeben(w.vorschlagen(ask).id), /Schlüssel/); assert.equal(w.kosten().verbraucht, 0);
});
test('Die Anfrage passt zur aktuellen Schnittstelle', async () => {
  const { w, calls } = setup(); await w.freigeben(w.vorschlagen(ask).id); const { json: j, headers: h } = calls[0];
  assert.equal(h['x-api-key'], 'sk-test'); assert.equal(h['anthropic-version'], '2026-10-21'); assert.equal(j.stream, true); assert.equal(j.output_config.format.type, 'json_schema');
  for (const k of ['temperature', 'top_p', 'thinking']) assert.equal(k in j, false);
});
