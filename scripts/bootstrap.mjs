#!/usr/bin/env node
// Holt die DEV-box-Werkzeuge in ein App-Repo.
// Aufruf:  node scripts/bootstrap.mjs <ziel-ordner> --repo heldmanc/MeineApp --name "Meine App" [--force]
// Bestehende Dateien werden nicht überschrieben (außer mit --force); was übersprungen wurde, steht in der Ausgabe.
import { cp, mkdir, readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const target = args.find(a => !a.startsWith('--') && !['--repo', '--name'].includes(args[args.indexOf(a) - 1]));
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const repo = opt('--repo'), name = opt('--name'), force = args.includes('--force');
if (!target || !repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
  console.error('Aufruf: node scripts/bootstrap.mjs <ziel-ordner> --repo besitzer/repo --name "App-Name" [--force]');
  process.exit(2);
}
const appName = name || repo.split('/')[1];
const vars = { '{{REPO}}': repo, '{{APP_NAME}}': appName, '{{NAME}}': repo.split('/')[1].toLowerCase().replace(/[^a-z0-9-]/g, '-'), '{{KEY}}': repo.split('/')[1].toLowerCase().replace(/[^a-z0-9]/g, '') };
const root = fileURLToPath(new URL('..', import.meta.url));
const tpl = join(root, 'template');

async function* walk(dir) { for (const e of await readdir(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) yield* walk(p); else yield p; } }
const exists = p => stat(p).then(() => true, () => false);

const done = [], skipped = [];
for await (const src of walk(tpl)) {
  const rel = relative(tpl, src), dst = join(target, rel);
  if (await exists(dst) && !force) { skipped.push(rel); continue; }
  await mkdir(dirname(dst), { recursive: true });
  let txt = await readFile(src, 'utf8');
  for (const [k, v] of Object.entries(vars)) txt = txt.split(k).join(v);
  await writeFile(dst, txt, { mode: rel.startsWith('.githooks/') ? 0o755 : 0o644 });
  done.push(rel);
}
// Skills mitnehmen, damit Claude sie im App-Repo findet
await mkdir(join(target, '.claude', 'skills'), { recursive: true });
for (const dir of ['skills/app-dev-standards', ...(await readdir(join(root, 'skills/external'), { withFileTypes: true })).filter(e => e.isDirectory()).map(e => 'skills/external/' + e.name)]) {
  const dst = join(target, '.claude', 'skills', dir.split('/').pop());
  if (await exists(dst) && !force) { skipped.push('.claude/skills/' + dir.split('/').pop()); continue; }
  await cp(join(root, dir), dst, { recursive: true });
  done.push('.claude/skills/' + dir.split('/').pop() + '/');
}
try { if (await exists(join(target, '.git'))) execFileSync('git', ['-C', target, 'config', 'core.hooksPath', '.githooks']); } catch {}
console.log(`DEV-box → ${target} (${repo})\n  angelegt: ${done.length}\n  übersprungen (existiert): ${skipped.length}${skipped.length ? '\n   - ' + skipped.join('\n   - ') : ''}`);
