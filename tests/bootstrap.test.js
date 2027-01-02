// Prüft, dass ein neues Projekt alle DEV-box-Werkzeuge bekommt und die Platzhalter ersetzt werden.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const run = (dir, ...a) => execFileSync('node', ['scripts/bootstrap.mjs', dir, ...a], { cwd: new URL('..', import.meta.url).pathname, encoding: 'utf8' });

test('legt Standards, Tests, CI und Skills an', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'devbox-'));
  run(dir, '--repo', 'heldmanc/Test-App', '--name', 'Test App');
  for (const f of ['CLAUDE.md', 'README.md', 'package.json', 'playwright.config.js', '.githooks/pre-push', '.github/workflows/ci.yml', '.github/pull_request_template.md', 'src/diagnostics.js', 'tests/unit/diagnostics.test.js', 'tests/e2e/fixtures.js', 'tests/serve.mjs', '.claude/skills/app-dev-standards/SKILL.md', '.claude/skills/app-dev-standards/CHATS.md', '.claude/skills/test-driven-development/SKILL.md', '.claude/skills/webapp-testing/SKILL.md'])
    await stat(join(dir, f));
  const claude = await readFile(join(dir, 'CLAUDE.md'), 'utf8');
  assert.match(claude, /# Test App — engineering rules/);
  assert.match(claude, /repos\/heldmanc\/Test-App\/issues/);
  assert.doesNotMatch(claude + await readFile(join(dir, 'package.json'), 'utf8'), /\{\{/);
  assert.ok((await stat(join(dir, '.githooks/pre-push'))).mode & 0o100, 'Hook ist ausführbar');
  // Die mitgelieferten Unit-Tests laufen im neuen Projekt grün
  execFileSync('node', ['--test', 'tests/unit/diagnostics.test.js'], { cwd: dir });
});

test('überschreibt bestehende Dateien nicht', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'devbox-'));
  await writeFile(join(dir, 'README.md'), 'MEIN README');
  const out = run(dir, '--repo', 'heldmanc/X', '--name', 'X');
  assert.equal(await readFile(join(dir, 'README.md'), 'utf8'), 'MEIN README');
  assert.match(out, /übersprungen \(existiert\): 1/);
});

test('verlangt ein gültiges Repo', () => {
  assert.throws(() => run('/tmp/x', '--repo', 'kaputt'));
});

test('der Leitfaden für Chats ist verlinkt und nennt, was Chats allein entscheiden und was nicht', async () => {
  const lies = f => readFile(new URL('../' + f, import.meta.url), 'utf8');
  for (const f of ['CLAUDE.md', 'README.md', 'skills/app-dev-standards/SKILL.md', 'template/CLAUDE.md']) assert.match(await lies(f), /CHATS\.md/, f);
  const t = await lies('skills/app-dev-standards/CHATS.md');
  assert.match(t, /in jedem Claude-Konto, auch in neuen Chats/);
  for (const a of ['Ablauf', 'Das entscheidet der Chat allein', 'Das entscheidet Constantin', 'Wann ein Chat fertig ist']) assert.ok(t.includes('. ' + a + '\n'), a);
  for (const w of ['Geld', 'Datenschutz', 'Recht', 'Zugänge', 'endgültiges Löschen', 'abgeschwächt']) assert.ok(t.includes(w), w);
});
