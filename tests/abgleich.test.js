import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAbgleich } from '../bausteine/abgleich/abgleich.mjs';

test('Abgleich: ohne Mac weiterarbeiten, später nachreichen, Änderungen anderer Geräte holen', async () => {
  const mac = { rev: 0, e: {} }; let da = false; const box = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
  const holen = async (u, o = {}) => { if (!da) throw new TypeError('weg'); const x = new URL(u, 'http://x'), k = decodeURIComponent(x.pathname.split('/')[4] || ''); if (o.method) { mac.e[k] = { key: k, rev: ++mac.rev, ...(o.method === 'PUT' ? { value: JSON.parse(o.body).value } : { deleted: true }) }; return Response.json({}); } return Response.json({ rev: mac.rev, entries: Object.values(mac.e).filter(e => e.rev > +x.searchParams.get('since')) }); };
  const s = box(), a = createAbgleich({ app: 'rezepte', speicher: s, holen }); a.setze('h:milch', '1 l'); a.setze('h:eier', '2'); await a.gleiche(); assert.equal(a.stand, 'getrennt'); assert.equal(a.offen(), 2);
  const a2 = createAbgleich({ app: 'rezepte', speicher: s, holen }); assert.deepEqual(a2.alle('h:'), { milch: '1 l', eier: '2' }, 'übersteht Neuladen'); da = true; await a2.gleiche(); assert.equal(a2.offen(), 0);
  const b = createAbgleich({ app: 'rezepte', speicher: box(), holen }); await b.gleiche(); assert.equal(b.wert('h:milch'), '1 l'); b.setze('h:milch', undefined); await b.gleiche(); await a2.gleiche(); assert.deepEqual(a2.alle('h:'), { eier: '2' }); assert.equal(a2.stand, 'aktuell');
});
