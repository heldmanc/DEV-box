// Baustein „push“ (DEV-box/bausteine/push): Benachrichtigungen aufs Handy, auch wenn die App zu ist.
// Web Push nach RFC 8291 (Verschlüsselung), RFC 8188 (aes128gcm) und RFC 8292 (VAPID). Nur Node.js, keine Pakete.
// Apple/Google leiten die Nachricht weiter, können sie aber nicht lesen: nur das Handy hat den Schlüssel.
import { createCipheriv, createECDH, createPrivateKey, generateKeyPairSync, hkdfSync, randomBytes, sign } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const b64 = b => Buffer.from(b).toString('base64url'), raw = s => Buffer.from(String(s), 'base64url');
const fail = (status, msg) => Object.assign(new Error(msg), { status });
// Nur echte Push-Dienste. Sonst könnte ein Gerät den Server beliebige Adressen aufrufen lassen.
const HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

/** Inhalt für genau ein Gerät verschlüsseln. salt/ecdh nur für Tests angeben. */
export function encrypt(text, { p256dh, auth }, salt = randomBytes(16), ecdh = createECDH('prime256v1')) {
  const theirs = raw(p256dh); let mine; try { mine = ecdh.getPublicKey(); } catch { mine = ecdh.generateKeys(); }
  const hk = (secret, s, info, n) => Buffer.from(hkdfSync('sha256', secret, s, info, n));
  const ikm = hk(ecdh.computeSecret(theirs), raw(auth), Buffer.concat([Buffer.from('WebPush: info\0'), theirs, mine]), 32);
  const c = createCipheriv('aes-128-gcm', hk(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), hk(ikm, salt, 'Content-Encoding: nonce\0', 12));
  const body = Buffer.concat([c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const size = Buffer.alloc(4); size.writeUInt32BE(4096);
  return Buffer.concat([salt, size, Buffer.from([mine.length]), mine, body]);
}

/** dir: Ordner für Schlüssel und Geräteliste · subject: https- oder mailto-Adresse des Absenders (Apple verlangt eine echte) */
export function createPush({ dir, subject = 'https://github.com/heldmanc/DEV-box', fetch = globalThis.fetch, now = Date.now, hosts = HOSTS, log = () => {} }) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const keyFile = join(dir, 'push-schluessel.json'), listFile = join(dir, 'push-geraete.json');
  const read = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return d; throw e; } };
  const write = (f, v) => { writeFileSync(f + '.tmp', JSON.stringify(v), { mode: 0o600 }); renameSync(f + '.tmp', f); };
  let jwk = read(keyFile, null);
  if (!jwk) { jwk = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' }); write(keyFile, jwk); }
  const priv = createPrivateKey({ key: jwk, format: 'jwk' }), publicKey = b64(Buffer.concat([Buffer.from([4]), raw(jwk.x), raw(jwk.y)]));
  let list = read(listFile, []);
  const save = next => { write(listFile, next); list = next; };

  function vapid(origin) {
    const t = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64(JSON.stringify({ aud: origin, exp: Math.floor(now() / 1000) + 12 * 3600, sub: subject }));
    return `vapid t=${t}.${b64(sign('sha256', Buffer.from(t), { key: priv, dsaEncoding: 'ieee-p1363' }))}, k=${publicKey}`;
  }
  async function deliver(d, msg, ttl) {
    const u = new URL(d.endpoint);
    try {
      const r = await fetch(d.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000), body: encrypt(JSON.stringify(msg), d.keys), headers: { authorization: vapid(u.origin), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(ttl), urgency: 'normal' } });
      if (r.ok) return true;
      if (r.status === 404 || r.status === 410) save(list.filter(x => x.endpoint !== d.endpoint)); // Gerät hat abgeschaltet
      else log('push', new Error(`${u.host} antwortet mit ${r.status}`));
    } catch (e) { log('push', new Error(`${u.host} nicht erreichbar: ${e.cause?.code || e.name}`)); }
    return false;
  }
  return {
    publicKey,
    list: () => structuredClone(list),
    get: endpoint => structuredClone(list.find(x => x.endpoint === endpoint)),
    /** Gerät anmelden oder ändern. info: eigene Angaben der App, z. B. { person, erledigt: true } */
    subscribe(sub, info = {}) {
      let u; try { u = new URL(sub.endpoint); } catch { throw fail(400, 'Anmeldung ungültig'); }
      if (u.protocol !== 'https:' || u.port || !hosts.test(u.hostname) || sub.endpoint.length > 1000) throw fail(400, 'Unbekannter Push-Dienst');
      if (raw(sub.keys?.p256dh).length !== 65 || raw(sub.keys?.auth).length !== 16) throw fail(400, 'Schlüssel ungültig');
      if (!list.some(x => x.endpoint === sub.endpoint) && list.length >= 50) throw fail(400, 'Zu viele Geräte');
      save([...list.filter(x => x.endpoint !== sub.endpoint), { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }, info }]);
    },
    update(endpoint, info) { save(list.map(x => x.endpoint === endpoint ? { ...x, info: { ...x.info, ...info } } : x)); },
    unsubscribe(endpoint) { save(list.filter(x => x.endpoint !== endpoint)); },
    /** msg: { title, body, url?, tag? } · who(info, endpoint) wählt die Geräte. Gibt die Zahl der angenommenen Nachrichten zurück. */
    async send(msg, who = () => true, { ttl = 12 * 3600 } = {}) {
      const m = { ...msg, title: String(msg.title).slice(0, 120), body: String(msg.body || '').slice(0, 600) };
      return (await Promise.all(list.filter(d => who(d.info, d.endpoint)).map(d => deliver(d, m, ttl)))).filter(Boolean).length;
    }
  };
}
