// Feedback-Blase: Eine leere Aufnahme ergibt einen verständlichen Hinweis, nicht die englische Meldung des Browsers (home-server #420).
// Mit dem Heimserver läuft der Text schon beim Sprechen mit, und ohne Verbindung geht keine Aufnahme verloren (home-server #408)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const CODE = readFileSync(new URL('../bausteine/feedback/feedback-client.js', import.meta.url), 'utf8');
function element() {
  return { style: {}, dataset: {}, value: '', textContent: '', hidden: false, disabled: false, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, append() {}, focus() {}, addEventListener() {} };
}
/** Gerade so viel Browser, dass sich die Blase öffnen und aufnehmen lässt */
function blase({ decode }) {
  const teile = {}, x = { anfragen: 0, zu: 0, teil: s => teile[s] ??= element() };
  const umgebung = {
    document: { createElement: () => ({ ...element(), attachShadow: () => ({ querySelector: x.teil, querySelectorAll: () => [], append() {}, addEventListener(art, f) { if (art === 'click') x.klick = f; } }) }), body: element(), addEventListener() {} },
    CSSStyleSheet: class { replaceSync() {} }, Blob, Response, AbortSignal, setTimeout, clearTimeout, addEventListener() {},
    navigator: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } },
    MediaRecorder: class { state = 'inactive'; mimeType = 'audio/webm'; start() { this.state = 'recording'; } stop() { this.state = 'inactive'; this.ondataavailable({ data: new Blob([]) }); this.onstop(); } },
    AudioContext: class { decodeAudioData = decode; close() { x.zu++; } },
    fetch: async () => { x.anfragen++; return Response.json({ text: '' }); }
  };
  umgebung.window = umgebung.self = umgebung.globalThis = umgebung;
  vm.runInNewContext(CODE, umgebung); umgebung.AppFeedback({ app: 'test' }); x.teil('.o').hidden = false;
  // Alle Klicks laufen über den gemeinsamen Zuhörer der Blase
  x.tippe = async () => { const b = { dataset: {}, classList: { contains: c => c === 'rec' } }; x.klick({ stopPropagation() {}, target: { closest: () => b, classList: { contains: () => false } } }); };
  x.bis = async f => { for (let i = 0; i < 100 && !f(); i++) await new Promise(r => setTimeout(r, 10)); }; return x;
}
test('Feedback-Blase: leere Aufnahme ergibt einen verständlichen Hinweis, nichts geht an den Mac', async () => {
  const x = blase({ decode: async () => { throw new Error('Unable to decode audio data'); } });
  await x.tippe(); await x.bis(() => x.teil('.rec').textContent === 'Fertig gesprochen'); assert.equal(x.teil('.rec').textContent, 'Fertig gesprochen');
  await x.tippe(); await x.bis(() => !x.teil('.rec').disabled && x.zu);
  assert.equal(x.teil('.m').textContent, 'Ich habe nichts gehört. Versuch es noch einmal.');
  assert.equal(x.teil('.rec').disabled, false); assert.equal(x.anfragen, 0); assert.equal(x.zu, 1);
});

/** Browser mit Mikrofon-Blöcken. Der Import läuft über die echten Dateien, so wie der Heimserver sie ausliefert */
function mitMikrofon({ antwort }) {
  const teile = {}, x = { wege: [], teil: s => teile[s] ??= element(), importe: [] }, spur = { stop() {} };
  const umgebung = {
    document: { createElement: () => ({ ...element(), attachShadow: () => ({ querySelector: x.teil, querySelectorAll: () => [], append() {}, addEventListener(art, f) { if (art === 'click') x.klick = f; } }) }), body: element() },
    CSSStyleSheet: class { replaceSync() {} }, Blob, Response, AbortSignal, AbortController, setTimeout, clearTimeout,
    navigator: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [spur] }) } },
    AudioWorkletNode: class { port = {}; constructor() { x.mikro = this.port; } disconnect() {} },
    AudioContext: class { sampleRate = 16000; audioWorklet = { addModule: async () => {} }; async resume() {} async close() {} createMediaStreamSource() { return { connect() {} }; } },
    fetch: async url => { x.wege.push(url); return url.endsWith('/start') ? Response.json({}) : antwort(x.wege.filter(w => !w.endsWith('/start')).length); }
  };
  umgebung.self = umgebung;
  umgebung.importiere = pfad => { x.importe.push(pfad); return import(new URL('../bausteine' + pfad, import.meta.url)); };
  vm.runInNewContext(CODE.replace("import('/", "importiere('/"), umgebung);   // vm kennt import() nur mit Node-Schalter
  umgebung.AppFeedback({ app: 'test', maxSeconds: 10 }); x.teil('.o').hidden = false;
  x.tippe = () => x.klick({ stopPropagation() {}, target: { closest: () => ({ dataset: {}, classList: { contains: c => c === 'rec' } }), classList: { contains: () => false } } });
  x.sprich = (ms, pegel) => { for (let i = 0; i < ms; i += 50) x.mikro.onmessage({ data: new Float32Array(800).fill(pegel) }); };
  x.bis = async f => { for (let i = 0; i < 200 && !f(); i++) await new Promise(r => setTimeout(r, 10)); assert.ok(f(), String(f)); }; return x;
}
test('Feedback-Blase: der Text erscheint schon beim Sprechen, der Rest kommt am Ende dazu', async () => {
  const x = mitMikrofon({ antwort: n => Response.json({ text: n === 1 ? 'Guten Morgen' : 'zusammen' }) });
  x.tippe(); await x.bis(() => x.teil('.rec').textContent === 'Fertig gesprochen');
  assert.deepEqual(x.importe, ['/sprache-teile.js']); assert.ok(x.wege.includes('/api/ai/listen/start'), 'Modell lädt schon');
  x.sprich(6000, 0.2); x.sprich(1000, 0); await x.bis(() => x.teil('textarea').value === 'Guten Morgen');
  assert.equal(x.teil('.rec').textContent, 'Fertig gesprochen', 'die Aufnahme läuft noch');
  x.sprich(2000, 0.2); x.tippe(); await x.bis(() => !x.teil('.rec').disabled);
  assert.equal(x.teil('textarea').value, 'Guten Morgen zusammen');
});
test('Feedback-Blase: ohne Verbindung bleibt die Aufnahme und lässt sich noch einmal versuchen', async () => {
  let weg = true; const x = mitMikrofon({ antwort: () => { if (weg) throw new TypeError('offline'); return Response.json({ text: 'Alles da' }); } });
  x.tippe(); await x.bis(() => x.teil('.rec').textContent === 'Fertig gesprochen'); x.sprich(2000, 0.2);
  x.tippe(); await x.bis(() => x.teil('.rec').textContent === 'Noch einmal versuchen'); assert.match(x.teil('.m').textContent, /Deine Aufnahme ist noch da/);
  weg = false; x.tippe(); await x.bis(() => x.teil('textarea').value === 'Alles da');
});
