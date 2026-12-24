// Baustein „stimme“ (DEV-box/bausteine/stimme): natürliche deutsche Stimme „Martin“, läuft ganz auf dem eigenen Rechner.
// Modell: Kokoro 82M, feinabgestimmt von kikiri-tts, ONNX von Godelaune (Apache-2.0). Lautschrift: espeak-ng (GPL-3, eigenes npm-Paket).
// Braucht in der App: npm i onnxruntime-node espeak-ng. Das Modell (326 MB) wird einmal geladen und geprüft.
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { Readable } from 'node:stream'; import { pipeline } from 'node:stream/promises';
import { laute } from './aussprache.mjs';
const ADRESSE = 'https://huggingface.co/Godelaune/Kokoro-82M-ONNX-German-Martin/resolve/a1cba7fbf0e72fbae38f0a3a48ce0dc8e6077804/kokoro-martin.onnx', SUMME = 'c302f1d8bc7adf40a842cb550e18c39a5026bdb1afdd29dbb700b501cb49276b', RATE = 24000;

export const stuecke = (t, max = 300) => { const o = []; let r = String(t).trim(); while (r.length > max) { const x = r.slice(0, max), i = Math.max(...['. ', '? ', '! ', '; ', ': ', ', '].map(z => x.lastIndexOf(z) + 1), 0) || x.lastIndexOf(' ') || max; o.push(r.slice(0, i > 0 ? i : max).trim()); r = r.slice(i > 0 ? i : max).trim(); } if (r) o.push(r); return o; };
export function wav(teile, rate = RATE) {
  const n = teile.reduce((a, t) => a + t.length, 0), b = Buffer.alloc(44 + n * 2); let o = 44;
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (const t of teile) for (const x of t) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), o); o += 2; } return b;
}
async function espeak(teile) {
  const { default: ESpeakNg } = await import('espeak-ng'), still = () => {};
  const e = await ESpeakNg({ arguments: ['--phonout', 'aus', '-q', '-b', '1', '--ipa', '-v', 'de', '-f', 'ein'], print: still, printErr: still, preRun: [m => m.FS.writeFile('ein', teile.join('\n\n'))] });
  return e.FS.readFile('aus', { encoding: 'utf8' }).split('\n').map(x => x.trim()).filter(Boolean);
}
async function kokoro(datei) {
  const ort = await import('onnxruntime-node').then(m => m.default || m), roh = fs.readFileSync(new URL('./martin.bin', import.meta.url)), stil = new Float32Array(roh.buffer.slice(roh.byteOffset, roh.byteOffset + 1024));
  const zeichen = JSON.parse(fs.readFileSync(new URL('./laute.json', import.meta.url))), s = await ort.InferenceSession.create(datei);
  return {
    async ton(l, tempo) { const ids = [0, ...[...l].map(c => zeichen[c]).filter(x => x !== undefined).slice(0, 508), 0]; const r = await s.run({ tokens: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]), style: new ort.Tensor('float32', stil, [1, 256]), speed: new ort.Tensor('float32', Float32Array.of(tempo), [1]) }); return r.waveform.data; },
    ende: () => s.release()
  };
}
/** laden, sprecher, fetch und uhr sind für Tests austauschbar */
export function createStimme({ dir, summe = SUMME, idleMs = 3 * 60e3, zuLangsam = 1, fetch = globalThis.fetch, laden = kokoro, sprecher = espeak, uhr = Date.now, log = () => {} }) {
  const datei = path.join(dir, 'kokoro-martin.onnx'); let modell = null, timer = null, kette = Promise.resolve(), holt = null, grund = '', tempi = [];
  const da = () => fs.existsSync(datei), frei = async () => { const m = modell; modell = null; try { await (await m)?.ende(); } catch {} };
  const ruhe = () => { clearTimeout(timer); timer = setTimeout(() => { kette = kette.then(frei); }, idleMs); timer.unref?.(); };
  return {
    bereit: () => !grund && da(), stand: () => ({ bereit: !grund && da(), laedt: !!holt, grund }),
    /** Modell einmal laden. Erst nach bestandener Prüfsumme gilt es als vorhanden. */
    holen: () => da() ? Promise.resolve() : holt ||= (async () => {
      const neu = datei + '.neu'; fs.mkdirSync(dir, { recursive: true });
      try { const r = await fetch(ADRESSE); if (!r.ok) throw new Error('Stimme: Server ' + r.status); const h = crypto.createHash('sha256'); await pipeline(Readable.fromWeb(r.body), async function* (q) { for await (const x of q) { h.update(x); yield x; } }, fs.createWriteStream(neu)); if (h.digest('hex') !== summe) throw new Error('Stimme: Die Prüfsumme stimmt nicht.'); fs.renameSync(neu, datei); }
      finally { fs.rmSync(neu, { force: true }); holt = null; }
    })(),
    /** Modell schon beim Start eines Gesprächs laden, damit der erste Satz schnell kommt */
    warm() { if (grund || !da()) return; kette = kette.then(async () => { try { await (modell ||= laden(datei)); ruhe(); } catch (e) { grund = 'Die Stimme ließ sich nicht starten.'; modell = null; log('stimme', e); } }); },
    /** WAV-Datei, oder null: dann soll die App ihre andere Stimme nehmen */
    sprich(text, tempo = 1) {
      const job = kette.then(async () => {
        if (grund || !da()) return null; clearTimeout(timer);
        try {
          const kalt = !modell, m = await (modell ||= laden(datei)), teile = []; let rechnen = 0;
          for (const s of stuecke(text)) { let l; try { l = await laute(s, sprecher); } catch (e) { log('stimme', e); ruhe(); return null; } if (!l) continue; const t = uhr(); teile.push(await m.ton(l, Math.min(1.3, Math.max(0.7, tempo)))); rechnen += uhr() - t; }
          if (!teile.length) return wav([new Float32Array(2400)]);
          const sek = teile.reduce((a, t) => a + t.length, 0) / RATE; if (!kalt || laden !== kokoro) tempi = [...tempi, rechnen / 1000 / sek].slice(-3); // der erste Satz nach dem Laden zählt nicht
          if (tempi.length === 3 && tempi.every(x => x > zuLangsam)) { grund = 'Der Rechner ist für diese Stimme zu langsam.'; log('stimme', new Error(grund)); }
          return wav(teile);
        } catch (e) { grund = 'Die Stimme ließ sich nicht starten.'; log('stimme', e); return null; } finally { grund ? await frei() : ruhe(); }
      });
      kette = job.catch(() => {}); return job;
    },
    ende() { clearTimeout(timer); return kette.then(frei); }
  };
}
