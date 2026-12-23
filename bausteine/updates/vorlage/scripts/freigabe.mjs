// Welche Apps haben eine neue Version ohne Release? Ausgabe: JSON-Liste ihrer Ordner.
// Jeder App-Ordner hat package.json mit "version" und "paket" (legt genau eine Datei in release/ ab).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const APPS = ['heimserver', 'haushalt', 'zettelkasten'];
export function offen(root, tags) {
  return APPS.filter(app => {
    const p = join(root, app, 'package.json');
    if (!existsSync(p)) return false;
    const { version, scripts } = JSON.parse(readFileSync(p, 'utf8'));
    if (!/^\d+\.\d+\.\d+$/.test(version || '')) throw new Error(`${app}: Version fehlt oder ist nicht im Format 1.2.3`);
    if (!scripts?.paket || !scripts?.test) throw new Error(`${app}: "test" und "paket" müssen in package.json stehen`);
    return !tags.includes(`${app}-v${version}`);
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(offen(process.cwd(), readFileSync(0, 'utf8').split('\n'))));
