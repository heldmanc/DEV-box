import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto';
import { mkdtempSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPush, encrypt } from '../bausteine/push/push-server.mjs';

const raw = s => Buffer.from(s, 'base64url');
const phone = () => { const e = createECDH('prime256v1'); e.generateKeys(); const auth = randomBytes(16); return { e, auth, sub: (id = 'a') => ({ endpoint: 'https://web.push.apple.com/' + id, keys: { p256dh: e.getPublicKey('base64url'), auth: auth.toString('base64url') } }) }; };
function decrypt(b, { e, auth }) {
  const salt = b.subarray(0, 16), len = b[20], theirs = b.subarray(21, 21 + len), c = b.subarray(21 + len), hk = (k, s, i, n) => Buffer.from(hkdfSync('sha256', k, s, i, n));
  const ikm = hk(e.computeSecret(theirs), auth, Buffer.concat([Buffer.from('WebPush: info\0'), e.getPublicKey(), theirs]), 32);
  const d = createDecipheriv('aes-128-gcm', hk(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), hk(ikm, salt, 'Content-Encoding: nonce\0', 12)); d.setAuthTag(c.subarray(-16));
  return Buffer.concat([d.update(c.subarray(0, -16)), d.final()]).subarray(0, -1).toString();
}
const setup = (status = 201) => { const calls = [], dir = mkdtempSync(join(tmpdir(), 'push-')), opt = { dir, fetch: async (url, o) => { calls.push({ url, ...o }); return { ok: status < 300, status }; } }; return { calls, dir, opt, p: createPush(opt) }; };

test('Verschlüsselung stimmt mit dem Beispiel aus RFC 8291 überein', () => {
  const as = createECDH('prime256v1'); as.setPrivateKey(raw('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'));
  const out = encrypt('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, raw('DGv6ra1nlYgDCS1FRnbzlw'), as);
  assert.equal(out.toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('Nur das Handy kann die Nachricht lesen, der Absender ist gültig unterschrieben', async () => {
  const { p, calls } = setup(), h = phone(); p.subscribe(h.sub(), { person: 'p1' });
  assert.equal(await p.send({ title: 'Müll', body: 'geheim' }), 1);
  const c = calls[0]; assert.doesNotMatch(c.body.toString('latin1'), /geheim/); assert.deepEqual(JSON.parse(decrypt(c.body, h)), { title: 'Müll', body: 'geheim' });
  const [, t, k] = /^vapid t=(.+), k=(.+)$/.exec(c.headers.authorization), [a, b, s] = t.split('.'), claims = JSON.parse(raw(b));
  assert.equal(claims.aud, 'https://web.push.apple.com'); assert.ok(claims.exp - Date.now() / 1000 < 86400); assert.equal(k, p.publicKey);
  const pub = raw(k); assert.ok(verify('sha256', Buffer.from(a + '.' + b), { key: createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') } }), dsaEncoding: 'ieee-p1363' }, raw(s)));
});
test('Geräte und Schlüssel überstehen einen Neustart, Dateien sind geschützt', () => {
  const { p, opt, dir } = setup(); p.subscribe(phone().sub(), { person: 'p1' });
  const q = createPush(opt); assert.equal(q.publicKey, p.publicKey); assert.equal(q.list().length, 1);
  for (const f of ['push-schluessel.json', 'push-geraete.json']) assert.equal(statSync(join(dir, f)).mode & 0o777, 0o600);
});
test('Auswahl nach Angaben, Ändern und Abmelden', async () => {
  const { p, calls } = setup(); p.subscribe(phone().sub('a'), { person: 'p1' }); p.subscribe(phone().sub('b'), { person: 'p2' });
  await p.send({ title: 'x' }, i => i.person !== 'p1'); assert.deepEqual(calls.map(c => c.url), ['https://web.push.apple.com/b']);
  p.update('https://web.push.apple.com/b', { x: 1 }); assert.deepEqual(p.get('https://web.push.apple.com/b').info, { person: 'p2', x: 1 });
  p.unsubscribe('https://web.push.apple.com/b'); assert.equal(p.list().length, 1);
});
test('Abgemeldete Geräte (410) verschwinden, bei Störungen (500) bleiben sie', async () => {
  for (const [s, n] of [[410, 0], [500, 1]]) { const { p } = setup(s); p.subscribe(phone().sub()); assert.equal(await p.send({ title: 'x' }), 0); assert.equal(p.list().length, n); }
});
test('Fremde Adressen und kaputte Schlüssel werden abgelehnt', () => {
  const { p } = setup(), s = phone().sub();
  for (const endpoint of ['http://web.push.apple.com/a', 'https://127.0.0.1/a', 'https://evilpush.apple.com.example.com/', 'https://web.push.apple.com:8443/a', 'https://xpush.apple.com/', 'nix'])
    assert.throws(() => p.subscribe({ ...s, endpoint }), { status: 400 }, endpoint);
  assert.throws(() => p.subscribe({ ...s, keys: { p256dh: 'AA', auth: 'AA' } }), { status: 400 });
});
