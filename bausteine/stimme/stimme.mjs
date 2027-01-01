// Baustein „stimme“ (DEV-box/bausteine/stimme): natürliche deutsche Stimmen zur Auswahl, laufen ganz auf dem eigenen Rechner.
// Martin: Kokoro 82M, feinabgestimmt von kikiri-tts, ONNX von Godelaune. Die anderen: Piper (rhasspy/piper-voices), verpackt von k2-fsa/sherpa-onnx.
// Lautschrift: espeak-ng (GPL-3, eigenes npm-Paket). Braucht in der App: npm i onnxruntime-node espeak-ng, und das Programm tar.
// Jedes Modell wird einmal geladen und geprüft. Im Speicher liegt immer nur eines.
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process'; import { Readable } from 'node:stream'; import { pipeline } from 'node:stream/promises';
import { laute } from './aussprache.mjs';
const RATE = 24000, PIPER = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/';
/** Vorauswahl. lizenz: Modell oder Aufnahmen, vor dem Aufnehmen geprüft. Nicht dabei: „pavoque“ (nur nicht kommerziell). Neue Stimme: hier eintragen, mehr nicht */
export const STIMMEN = [
  { id: 'martin', name: 'Martin', wie: 'Männerstimme, sehr natürlich', mb: 326, lizenz: 'Apache-2.0', adresse: 'https://huggingface.co/Godelaune/Kokoro-82M-ONNX-German-Martin/resolve/a1cba7fbf0e72fbae38f0a3a48ce0dc8e6077804/kokoro-martin.onnx', summe: 'c302f1d8bc7adf40a842cb550e18c39a5026bdb1afdd29dbb700b501cb49276b' },
  { id: 'kerstin', name: 'Kerstin', wie: 'Frauenstimme', mb: 67, lizenz: 'CC0', archiv: 'kerstin-low', summe: '4bfe121d5f690a3b87acecd7ae1e70b48f4589ce6ae9f45a1809e6eb19fad97b' },
  { id: 'ramona', name: 'Ramona', wie: 'Frauenstimme', mb: 67, lizenz: 'M-AILABS (BSD-artig, auch kommerziell)', archiv: 'ramona-low', summe: '79f985c10f86c4d58205b519abc488aa65eb713d54665ff729880a02e2625a42' },
  { id: 'thorsten', name: 'Thorsten', wie: 'Männerstimme', mb: 67, lizenz: 'CC0', archiv: 'thorsten-medium', summe: '50487d9c95fdf2191f31d2588569381063ba1591dcd4c7d4bdd30f12b2191714' }
];
/** Dieselbe Hörprobe für jede Stimme */
export const PROBE = 'Schön, dass du da bist. Ich spreche ruhig und lasse dir Zeit. Wollen wir über einen Gedanken aus deinem Zettelkasten reden?';

export const stuecke = (t, max = 300) => { const o = []; let r = String(t).trim(); while (r.length > max) { const x = r.slice(0, max), i = Math.max(...['. ', '? ', '! ', '; ', ': ', ', '].map(z => x.lastIndexOf(z) + 1), 0) || x.lastIndexOf(' ') || max; o.push(r.slice(0, i > 0 ? i : max).trim()); r = r.slice(i > 0 ? i : max).trim(); } if (r) o.push(r); return o; };
export function wav(teile, rate = RATE) {
  const n = teile.reduce((a, t) => a + t.length, 0), b = Buffer.alloc(44 + n * 2); let o = 44;
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (const t of teile) for (const x of t) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), o); o += 2; } return b;
}
export async function espeak(teile) {
  const { default: ESpeakNg } = await import('espeak-ng'), still = () => {};
  const e = await ESpeakNg({ arguments: ['--phonout', 'aus', '-q', '-b', '1', '--ipa', '-v', 'de', '-f', 'ein'], print: still, printErr: still, preRun: [m => m.FS.writeFile('ein', teile.join('\n\n'))] });
  return e.FS.readFile('aus', { encoding: 'utf8' }).split('\n').map(x => x.trim()).filter(Boolean);
}
/** threads: so viele Kerne rechnen mit, fehlt es, entscheidet onnxruntime. wege: andere Rechenwerke, etwa ['coreml', 'cpu'] */
async function kokoro(datei, { threads, wege } = {}) {
  const ort = await import('onnxruntime-node').then(m => m.default || m), roh = fs.readFileSync(new URL('./martin.bin', import.meta.url)), stil = new Float32Array(roh.buffer.slice(roh.byteOffset, roh.byteOffset + 1024));
  const zeichen = JSON.parse(fs.readFileSync(new URL('./laute.json', import.meta.url))), s = await ort.InferenceSession.create(datei, { ...(threads && { intraOpNumThreads: threads }), ...(wege && { executionProviders: wege }) });
  return {
    async ton(l, tempo) { const ids = [0, ...[...l].map(c => zeichen[c]).filter(x => x !== undefined).slice(0, 508), 0]; const r = await s.run({ tokens: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]), style: new ort.Tensor('float32', stil, [1, 256]), speed: new ort.Tensor('float32', Float32Array.of(tempo), [1]) }); return r.waveform.data; },
    ende: () => s.release()
  };
}
/** Lautschrift → Zahlen für Piper: zwischen allen Lauten steht eine Pause */
export const zahlen = (l, karte) => [...karte['^'], ...karte._, ...[...l].flatMap(c => karte[c] ? [...karte[c], ...karte._] : []), ...karte.$];
async function piper(datei) {
  const ort = await import('onnxruntime-node').then(m => m.default || m), c = JSON.parse(fs.readFileSync(datei + '.json')), i = c.inference, s = await ort.InferenceSession.create(datei);
  return {
    rate: c.audio.sample_rate,
    async ton(l, tempo) { const ids = zahlen(l, c.phoneme_id_map), r = await s.run({ input: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]), input_lengths: new ort.Tensor('int64', BigInt64Array.of(BigInt(ids.length)), [1]), scales: new ort.Tensor('float32', Float32Array.of(i.noise_scale, i.length_scale / tempo, i.noise_w), [3]) }); return r[s.outputNames[0]].data; },
    ende: () => s.release()
  };
}
export const modellLaden = (datei, s, o) => s.archiv ? piper(datei) : kokoro(datei, o);
/** Schnellster Rechenweg für Martin auf diesem Rechner, gemessen mit stimme-messen.mjs. Leer = noch nicht gemessen */
export const RECHNEN = 'rechnen.json';
const rechenweg = dir => { try { const { threads } = JSON.parse(fs.readFileSync(path.join(dir, RECHNEN))); return Number.isInteger(threads) && threads > 0 && threads <= 64 ? { threads } : {}; } catch { return {}; } };
const tar = (archiv, ordner, namen) => new Promise((ok, no) => execFile('tar', ['-xjf', archiv, '-C', ordner, ...namen], { timeout: 120e3 }, e => e ? no(new Error('Stimme: Auspacken ging nicht.')) : ok()));
/** dir: Ordner für alle Modelle, je Stimme ein Unterordner. pauseMs: so lange ruht eine zu langsame oder kaputte Stimme, dann wird sie wieder versucht. laden, sprecher, fetch, entpacken und uhr sind für Tests austauschbar */
export function createStimme({ dir, summe, idleMs = 3 * 60e3, zuLangsam = 1, pauseMs = 10 * 60e3, fetch = globalThis.fetch, laden = modellLaden, sprecher = espeak, entpacken = tar, uhr = Date.now, log = () => {} }) {
  const messung = path.join(dir, 'stimmen.json'), z = Object.fromEntries(STIMMEN.map(s => [s.id, { sperre: null, tempi: [], live: [], holt: null, faktor: null }]));
  try { const m = JSON.parse(fs.readFileSync(messung)); for (const id in z) if (Number.isFinite(m[id])) z[id].faktor = m[id]; } catch {}
  let modell = null, wer = '', timer = null, kette = Promise.resolve(), zuletzt = -Infinity;
  const von = id => STIMMEN.find(s => s.id === id) || STIMMEN[0], ordner = s => path.join(dir, s.id), datei = s => path.join(ordner(s), s.archiv ? 'stimme.onnx' : 'kokoro-martin.onnx');
  const da = s => fs.existsSync(datei(s)), frei = async () => { const m = modell; modell = null; wer = ''; try { await (await m)?.ende(); } catch {} };
  const ruhe = () => { clearTimeout(timer); timer = setTimeout(() => { kette = kette.then(frei); }, idleMs); timer.unref?.(); };
  const hole = async s => { if (wer !== s.id) await frei(); wer = s.id; return modell ||= laden(datei(s), s, s.archiv ? {} : rechenweg(dir)); };
  const sperre = x => { if (x.sperre && uhr() >= x.sperre.bis) { x.sperre = null; x.live = []; } return x.sperre; };
  const sperren = (x, grund, tempo = false) => { x.sperre = { grund, tempo, bis: uhr() + pauseMs }; }, KAPUTT = 'Die Stimme ließ sich nicht starten.';
  const merke = (s, faktor) => { faktor = Math.round(faktor * 100) / 100; if (z[s.id].faktor === faktor) return; z[s.id].faktor = faktor; try { fs.writeFileSync(messung, JSON.stringify(Object.fromEntries(Object.entries(z).filter(([, x]) => x.faktor !== null).map(([id, x]) => [id, x.faktor])))); } catch (e) { log('stimme', e); } };
  const bereit = id => { const s = von(id); return !sperre(z[s.id]) && da(s); };
  const stand = id => { const s = von(id), x = z[s.id]; return { bereit: bereit(s.id), laedt: !!x.holt, grund: sperre(x)?.grund || '' }; };
  /** Modell einmal laden. Erst nach bestandener Prüfsumme gilt es als vorhanden. */
  const holen = id => { const s = von(id), x = z[s.id]; return da(s) ? Promise.resolve() : x.holt ||= (async () => {
    const ziel = datei(s), neu = ziel + '.neu', innen = `vits-piper-de_DE-${s.archiv}`, namen = ['.onnx.json', '.onnx'].map(e => `${innen}/de_DE-${s.archiv}${e}`); fs.mkdirSync(ordner(s), { recursive: true });
    try {
      const r = await fetch(s.adresse || `${PIPER}${innen}.tar.bz2`); if (!r.ok) throw new Error('Stimme: Server ' + r.status); const h = crypto.createHash('sha256'); await pipeline(Readable.fromWeb(r.body), async function* (q) { for await (const x of q) { h.update(x); yield x; } }, fs.createWriteStream(neu)); if (h.digest('hex') !== (summe || s.summe)) throw new Error('Stimme: Die Prüfsumme stimmt nicht.');
      if (!s.archiv) fs.renameSync(neu, ziel); else { fs.mkdirSync(path.join(ordner(s), innen), { recursive: true }); await entpacken(neu, ordner(s), namen); fs.renameSync(path.join(ordner(s), namen[0]), ziel + '.json'); fs.renameSync(path.join(ordner(s), namen[1]), ziel); }
    } finally { fs.rmSync(neu, { force: true }); fs.rmSync(path.join(ordner(s), innen), { recursive: true, force: true }); x.holt = null; }
  })(); };
  /** WAV-Datei, oder null: dann soll die App ihre andere Stimme nehmen, der Grund steht in stand(). vorab: Niemand wartet auf genau diesen Satz (Podcast, Hörprobe), das Tempo schaltet die Stimme dann nicht ab */
  function sprich(text, tempo = 1, id = 'martin', { vorab = false } = {}) {
    const s = von(id), x = z[s.id], job = kette.then(async () => {
      const zu = sperre(x); if (zu && !(vorab && zu.tempo) || !da(s)) return null; clearTimeout(timer); let weg = false;
      try {
        const kalt = wer !== s.id || !modell, m = await hole(s), rate = m.rate || RATE, teile = []; let rechnen = 0;
        for (const st of stuecke(text)) { let l; try { l = await laute(st, sprecher); } catch (e) { log('stimme', e); ruhe(); return null; } if (!l) continue; const t = uhr(); teile.push(await m.ton(l, Math.min(1.3, Math.max(0.7, tempo)))); rechnen += uhr() - t; }
        if (!teile.length) return wav([new Float32Array(rate / 10)], rate);
        const sek = teile.reduce((a, t) => a + t.length, 0) / rate; if (!kalt || laden !== modellLaden) { const f = rechnen / 1000 / sek; x.tempi = [...x.tempi, f].slice(-3); if (!vorab) x.live = [...x.live, f].slice(-3); merke(s, x.tempi.reduce((a, b) => a + b, 0) / x.tempi.length); } // der erste Satz nach dem Laden zählt nicht
        if (!vorab && x.live.length === 3 && x.live.every(y => y > zuLangsam)) { sperren(x, 'Der Rechner ist für diese Stimme gerade zu langsam.', true); weg = true; log('stimme', new Error(x.sperre.grund)); }
        return wav(teile, rate);
      } catch (e) { sperren(x, KAPUTT); weg = true; log('stimme', e); return null; } finally { zuletzt = Date.now(); weg ? await frei() : ruhe(); }
    });
    kette = job.catch(() => {}); return job;
  }
  return {
    bereit, stand, holen, sprich, name: id => von(id).name,
    /** Für die Auswahl. faktor: Rechenzeit je Sekunde Ton auf diesem Rechner, unter 1 stockt nichts; null = noch nicht gemessen */
    liste: () => STIMMEN.map(({ id, name, wie, mb }) => ({ id, name, wie, mb, ...stand(id), faktor: z[id].faktor })),
    /** Alle Stimmen nacheinander holen und einmal messen. Gemessen wird nie mitten in einem Gespräch, dann eben beim nächsten Aufruf */
    async vorbereiten() {
      for (const s of STIMMEN) try { await holen(s.id); } catch (e) { log('stimme', e); }
      const gesprochen = zuletzt; for (const s of STIMMEN) if (bereit(s.id) && z[s.id].faktor === null) { if (Date.now() - gesprochen < 120e3) return; await sprich('Hallo.', 1, s.id); await sprich(PROBE, 1, s.id); }
    },
    /** Modell schon beim Start eines Gesprächs laden, damit der erste Satz schnell kommt */
    warm(id) { const s = von(id), x = z[s.id]; if (!bereit(s.id)) return; kette = kette.then(async () => { try { await hole(s); ruhe(); } catch (e) { sperren(x, KAPUTT); modell = null; log('stimme', e); } }); },
    ende() { clearTimeout(timer); return kette.then(frei); }
  };
}
