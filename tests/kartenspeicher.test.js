import { test } from 'node:test'; import assert from 'node:assert/strict';
import '../bausteine/kartenspeicher/karten-client.js';
// Kleiner Speicher mit denselben Antworten wie /api/karten; gegen die echten Server prüft heldmanc/home-server
function server() {
  let rev = 0; const k = {}; const raus = id => ({ key: id, rev: k[id].rev, ...(k[id].value ? { value: k[id].value } : { deleted: true }) });
  return async (u, o) => { const url = new URL('http://x' + u), id = url.pathname.split('/')[4], b = o.body && JSON.parse(o.body), da = k[id]?.rev || 0, r = (status, j) => new Response(JSON.stringify(j), { status });
    if (o.method === 'GET') { const s = +url.searchParams.get('since') || 0; return r(200, { rev, entries: Object.keys(k).filter(i => k[i].rev > s && (s || k[i].value)).map(raus) }); }
    const base = +(b ? b.baseRev : url.searchParams.get('baseRev')); if (base !== da) return r(409, { entry: raus(id) }); k[id] = { rev: ++rev, value: b?.value }; return r(200, raus(id)); };
}
const geraet = (fetch, n) => { const x = { k: {}, s: {} }; x.a = KartenAbgleich({ app: 'a', fetch, neueId: () => 'neu' + n, lesen: () => x.k, schreiben: (id, w) => { x.k = { ...x.k }; if (w) x.k[id] = w; else delete x.k[id]; }, speicher: { getItem: i => x.s[i] ?? null, setItem: (i, v) => { x.s[i] = v; } } }); return x; };
test('zwei Geräte werden gleich, bei doppelter Änderung bleiben beide Fassungen', async () => {
  const f = server(), a = geraet(f, 'a'), b = geraet(f, 'b'); a.k = { m1: { title: 'Eins', text: '', daten: {} } }; await a.a.jetzt(); await b.a.jetzt(); assert.equal(b.k.m1.title, 'Eins');
  a.k = { m1: { ...a.k.m1, title: 'A' } }; b.k = { m1: { ...b.k.m1, title: 'B' } }; await a.a.jetzt(); await b.a.jetzt(); await a.a.jetzt(); assert.deepEqual(Object.values(a.k).map(x => x.title).sort(), ['A', 'B (andere Fassung)']); assert.deepEqual(Object.keys(a.k).sort(), Object.keys(b.k).sort());
  a.k = {}; await a.a.jetzt(); assert.equal(Object.keys(a.k).length, 2, 'geleerter Browser löscht nichts');
});
test('eine Karte, die die App nicht annimmt, bleibt im Speicher', async () => {
  const f = server(), b = geraet(f, 'b'); b.k = { m1: { title: 'Nur Text', text: 'Idee', daten: {} } }; await b.a.jetzt();
  const a = KartenAbgleich({ app: 'a', fetch: f, neueId: () => 'neu', lesen: () => ({}), schreiben: () => {}, speicher: { getItem: () => null, setItem: () => {} } }); await a.jetzt(); await a.jetzt();
  const c = geraet(f, 'c'); await c.a.jetzt(); assert.deepEqual(Object.keys(c.k), ['m1']);   // ein frisches Gerät sieht, was wirklich im Speicher liegt
});
