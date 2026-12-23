// Baustein „sicherheit“: findet versehentlich gespeicherte Schlüssel und echte Daten in allen Dateien, die Git kennt.
// Aufruf: node geheimnisse.mjs   Bewusste Ausnahme (z. B. Testwert): „geheimnis-ok“ in dieselbe Zeile schreiben.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const MUSTER = {
  'GitHub-Schlüssel': /\b(github_pat_[A-Za-z0-9_]{40,}|gh[pousr]_[A-Za-z0-9]{36,})/,
  'Anthropic-Schlüssel': /\bsk-ant-[A-Za-z0-9_-]{30,}/,
  'Tailscale-Schlüssel': /\btskey-[a-z]+-[A-Za-z0-9-]{15,}/,
  'Google-Schlüssel': /\bAIza[A-Za-z0-9_-]{35}/,
  'AWS-Schlüssel': /\bAKIA[A-Z0-9]{16}\b/,
  'Privater Schlüssel': /-----BEGIN [A-Z ]*PRIVATE KEY-----/
};
const DATEIEN = /(^|\/)(bisherige-daten\.json|haushalts-code\.txt|schluessel\.txt|intern\.txt|geraete\.json|\.env(\..+)?|.+\.(pem|p12|key))$/;

export function pruefeText(name, text) {
  return text.split('\n').flatMap((z, i) => z.includes('geheimnis-ok') ? [] : Object.entries(MUSTER).filter(([, m]) => m.test(z)).map(([art]) => `${name}:${i + 1}: ${art}`));
}
export const pruefeName = name => DATEIEN.test(name) && !name.endsWith('.example') ? [`${name}: gehört nicht ins Repo`] : [];

export function pruefeRepo(root) {
  return execFileSync('git', ['ls-files', '-z'], { cwd: root, maxBuffer: 1e8 }).toString().split('\0').filter(Boolean).flatMap(n => {
    const f = join(root, n); let s; try { s = statSync(f); } catch { return []; }
    return [...pruefeName(n), ...(s.isFile() && s.size < 5e6 ? pruefeText(n, readFileSync(f, 'utf8')) : [])];
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const f = pruefeRepo(process.cwd());   // der gefundene Wert selbst wird nie ausgegeben
  if (f.length) { console.error(f.join('\n')); process.exit(1); }
  console.log('Keine Schlüssel und keine echten Daten gefunden.');
}
