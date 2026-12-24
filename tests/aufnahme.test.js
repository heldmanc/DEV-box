import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diktat } from '../bausteine/gespraech/aufnahme.js';

const knopf = (offen = true) => ({ textContent: 'Sprechen', isConnected: true, disabled: false, classList: { add() {}, remove() {} }, closest: () => ({ open: offen }) });
const setze = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
const warte = async f => { for (let i = 0; i < 100 && !f(); i++) await new Promise(r => setTimeout(r, 10)); };
function umgebung(antwort) {
  const x = { spuren: 0, anfragen: 0, meldungen: [] };
  setze('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => x.spuren++ }] }) } });
  setze('MediaRecorder', class { state = 'inactive'; mimeType = 'audio/webm'; start() { this.state = 'recording'; } stop() { this.state = 'inactive'; this.ondataavailable({ data: 'ton' }); this.onstop(); } });
  setze('window', { AudioContext: class { async decodeAudioData() { return { sampleRate: 16000, getChannelData: () => new Float32Array(1600) }; } close() {} } });
  setze('fetch', async () => { x.anfragen++; return antwort(); }); return x;
}
test('Diktat: Gesprochenes kommt hinter das schon Getippte, das Mikrofon geht aus', async () => {
  const x = umgebung(() => Response.json({ text: 'mit Dill' })), k = knopf(), feld = { value: 'Gurkensalat', dispatchEvent() { x.event = true; } }; diktat(k, feld, t => x.meldungen.push(t));
  await k.onclick(); assert.equal(k.textContent, 'Fertig gesprochen'); await k.onclick(); await warte(() => x.event); assert.equal(feld.value, 'Gurkensalat mit Dill'); assert.equal(x.spuren, 1); assert.match(x.meldungen.at(-1), /Stimmt das so/); assert.equal(k.textContent, 'Sprechen');
});
test('Diktat: Mac meldet einen Fehler, Getipptes bleibt; Dialog zu heißt verwerfen', async () => {
  const x = umgebung(() => Response.json({ error: 'Der Mac ist ausgelastet.' }, { status: 503 })), k = knopf(), feld = { value: 'a', dispatchEvent() {} }; diktat(k, feld, t => x.meldungen.push(t)); await k.onclick(); await k.onclick(); await warte(() => /ausgelastet/.test(x.meldungen.at(-1))); assert.equal(feld.value, 'a'); assert.match(x.meldungen.at(-1), /ausgelastet/);
  const y = umgebung(() => Response.json({ text: 'nein' })), z = knopf(false); diktat(z, { value: '' }, () => {}); await z.onclick(); await warte(() => y.spuren); assert.equal(y.spuren, 1); assert.equal(y.anfragen, 0);
});
