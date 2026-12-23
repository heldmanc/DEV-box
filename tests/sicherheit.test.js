import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { pruefeName, pruefeRepo, pruefeText } from '../bausteine/sicherheit/geheimnisse.mjs';
test('Schlüssel und echte Daten fallen auf, der Wert steht nie in der Meldung', () => {
  const k = 'github_pat_' + '1aB'.repeat(20), r = pruefeText('a.js', `x\nconst t='${k}'`);
  assert.deepEqual(r, ['a.js:2: GitHub-Schlüssel']); assert.deepEqual(pruefeText('a.js', `'${k}' // geheimnis-ok`), []);
  for (const s of ['sk-ant-' + 'a1'.repeat(20), 'tskey-auth-' + 'k1'.repeat(10), '-----BEGIN ' + 'PRIVATE KEY-----']) assert.equal(pruefeText('b', s).length, 1, s.slice(0, 8));
  assert.deepEqual(pruefeText('b', 'github_pat_ einfügen, sk-ant-…'), []);
  assert.equal(pruefeName('haushalt/bisherige-daten.json').length, 1); assert.equal(pruefeName('.env').length, 1); assert.equal(pruefeName('src/key.js').length, 0);
});
test('Die DEV-box selbst ist sauber', () => assert.deepEqual(pruefeRepo(fileURLToPath(new URL('..', import.meta.url))), []));
