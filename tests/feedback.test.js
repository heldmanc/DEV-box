// Feedback-Blase: Eine leere Aufnahme ergibt einen verständlichen Hinweis, nicht die englische Meldung des Browsers (home-server #420)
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
