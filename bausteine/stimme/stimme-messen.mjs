// Wie schnell spricht Martin auf diesem Rechner, und womit am schnellsten? Misst jeden Rechenweg einzeln und merkt sich den besten, die Stimme lädt danach damit.
//   node stimme-messen.mjs <Ordner der Modelle>      dauert wenige Minuten. Zum Vergleich erst ohne geladene KI, zuletzt mit: So läuft es im Gespräch, und der letzte Lauf gilt
// Jeder Weg läuft in einem eigenen Prozess: Stürzt einer ab, betrifft das weder die anderen noch die App. Gesprochen wird nur ein fester Probetext, kein Ton wird gespeichert.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFile } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { laute } from './aussprache.mjs';
import { PROBE, RECHNEN, STIMMEN, espeak, modellLaden } from './stimme.mjs';
/** merken: darf übernommen werden. Core ML wird nur gemessen: Ob der Ton dort stimmt, muss erst jemand hören */
export const WEGE = [
  { id: 'alle', name: 'Vorgabe, alle Kerne', merken: true, o: {} },
  { id: 'vier', name: '4 Kerne', merken: true, o: { threads: 4 } },
  { id: 'zwei', name: '2 Kerne', merken: true, o: { threads: 2 } },
  { id: 'coreml', name: 'Core ML', nur: 'darwin', o: { wege: ['coreml', 'cpu'] } }
];
const SAETZE = [PROBE, 'Ein System besteht aus dem, was es von seiner Umwelt unterscheidet, und genau diese Grenze muss es ständig neu ziehen.', 'Stell dir ein Gespräch am Küchentisch vor: Jeder Satz knüpft an den vorigen an, und nur deshalb geht es weiter.'];
const runde = x => Math.round(x * 100) / 100;
/** faktor: Rechenzeit je Sekunde Ton. Der erste Satz nach dem Laden zählt nicht */
export async function messeWeg({ dir, weg, laden = modellLaden, sprecher = espeak, uhr = Date.now }) {
  const s = STIMMEN[0], a = uhr(), m = await laden(path.join(dir, s.id, 'kokoro-martin.onnx'), s, weg.o), start = uhr() - a; let rechnen = 0, sek = 0;
  try {
    await m.ton(await laute('Hallo.', sprecher), 1);
    for (const t of SAETZE) { const l = await laute(t, sprecher), b = uhr(), ton = await m.ton(l, 1); rechnen += uhr() - b; sek += ton.length / 24000; }
  } finally { await m.ende(); }
  return { id: weg.id, faktor: runde(rechnen / 1000 / sek), start: runde(start / 1000) };
}
/** Schnellsten Weg festhalten. null = nichts gemessen, dann bleibt der alte Stand */
export function merkeWeg(dir, ergebnisse) {
  const von = r => WEGE.find(w => w.id === r.id), gut = ergebnisse.filter(r => von(r)?.merken && Number.isFinite(r.faktor)).sort((a, b) => a.faktor - b.faktor)[0]; if (!gut) return null;
  fs.writeFileSync(path.join(dir, RECHNEN), JSON.stringify(von(gut).o)); return gut;
}
const SELBST = fileURLToPath(import.meta.url);
const einzeln = (dir, weg) => new Promise(ok => execFile(process.execPath, [SELBST, dir, weg.id], { timeout: 180e3 }, (e, out) => { try { ok(JSON.parse(String(out).trim().split('\n').at(-1))); } catch { ok({ id: weg.id, fehler: e?.killed ? 'dauert zu lange' : 'geht hier nicht' }); } }));
async function kiGeladen() { try { const { models } = await (await fetch('http://127.0.0.1:11434/api/ps', { signal: AbortSignal.timeout(2000) })).json(); return models.length ? 'geladen' : 'läuft, aber kein Modell geladen'; } catch { return 'läuft nicht'; } }
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const [dir, nur] = process.argv.slice(2), komma = x => String(x).replace('.', ',');
  if (!dir || !fs.existsSync(path.join(dir, 'martin', 'kokoro-martin.onnx'))) { console.error('Martin liegt nicht in diesem Ordner.'); process.exitCode = 1; }
  else if (nur) console.log(JSON.stringify(await messeWeg({ dir, weg: WEGE.find(w => w.id === nur) })));
  else {
    console.log(`${os.cpus()[0]?.model || 'Rechner'}, ${Math.round(os.totalmem() / 2 ** 30)} GB, KI ${await kiGeladen()}`); const l = [];
    for (const w of WEGE) if (!w.nur || w.nur === process.platform) { const r = await einzeln(dir, w); l.push(r); console.log(`${w.name}: ${r.fehler || `${komma(r.faktor)} Sekunden Rechenzeit je Sekunde Ton, Laden ${komma(r.start)} s`}`); }
    const b = merkeWeg(dir, l); console.log(b ? `Gemerkt: ${WEGE.find(w => w.id === b.id).name}. Ziel sind höchstens 0,7. Es gilt, sobald die Stimme das nächste Mal geladen wird.` : 'Nichts gemessen, es bleibt beim alten Stand.'); if (!b) process.exitCode = 1;
  }
}
