import { test } from 'node:test';
import assert from 'node:assert/strict';
import { naechsteFrage, plan, stand, woche } from '../bausteine/uebung/uebung.mjs';
const E = (stueck, ziel, d, x = {}) => ({ stueck, ziel, d, ...x }), T = (stueck, ziel, d, ergebnis) => ({ stueck, ziel, d, ergebnis });

test('Nach dem Üben: nur fragen, was noch fehlt', () => {
  const e = E('Just Friends', 'Guide Tones', '2026-12-24', { dauer: 30 });
  assert.equal(naechsteFrage(e).feld, 'gut'); assert.equal(naechsteFrage({ ...e, gut: 'a', schlecht: 'b' }).feld, 'naechstes'); assert.equal(naechsteFrage({ ...e, gut: 'a', schlecht: 'b', naechstes: 'c' }), null);
});
test('Kalter Test: am nächsten Tag, dann 3, 7 und 21 Tage; wackelt oder weg fängt von vorn an', () => {
  const e = [E('Just Friends', 'Guide Tones', '2026-12-28')], f = t => stand(e, t)[0].faellig;
  assert.equal(f([]), '2026-12-29');
  const t = [T('just friends', ' guide  tones', '2026-12-29', 'sitzt')]; assert.equal(f(t), '2027-01-01');
  t.push(T('Just Friends', 'Guide Tones', '2027-01-01', 'sitzt')); assert.equal(f(t), '2027-01-08');
  t.push(T('Just Friends', 'Guide Tones', '2027-01-08', 'sitzt')); assert.equal(f(t), '2027-01-29');
  t.push(T('Just Friends', 'Guide Tones', '2027-01-29', 'sitzt')); assert.equal(f(t), '2027-02-19', 'nie länger als drei Wochen');
  assert.equal(f([...t, T('Just Friends', 'Guide Tones', '2027-02-19', 'wackelt')]), '2027-02-20');
  assert.equal(f([t[0], T('Just Friends', 'Guide Tones', '2026-12-29', 'sitzt')]), '2027-01-01', 'zweimal am Tag zählt einmal');
});
test('Plan: Fälliges kalt zuerst, Unsicheres im Wechsel, Sicheres bleibt draußen', () => {
  const e = [E('A', 'x', '2026-12-20'), E('B', 'y', '2026-12-22'), E('C', 'z', '2026-12-23', { naechstes: 'langsamer anfangen' })];
  const p = plan(e, [T('A', 'x', '2026-12-23', 'sitzt'), T('B', 'y', '2026-12-23', 'weg')], '2026-12-24');
  assert.deepEqual(p.kalt.map(x => x.stueck), ['B', 'C']); assert.deepEqual(p.wechsel.map(x => x.stueck), ['B', 'C']); assert.equal(p.vorsatz, 'langsamer anfangen');
  assert.deepEqual(plan([], [], '2026-12-24'), { kalt: [], wechsel: [], minutenJeStelle: 3, vorsatz: null });
});
test('Wochenrückblick mit Vorwoche und Tempo, Unsinn fällt auf', () => {
  const e = [E('A', 'x', '2026-12-17', { dauer: 20, tempo: 80 }), E('A', 'x', '2026-12-18', { dauer: 10 }), E('A', 'x', '2026-12-24', { dauer: '30', tempo: 100 })];
  const w = woche(e, [T('A', 'x', '2026-12-24', 'sitzt')], '2026-12-24');
  assert.deepEqual(w.jetzt, { tage: 2, minuten: 40, sitzt: 1 }); assert.deepEqual(w.davor, { tage: 1, minuten: 20, sitzt: 0 }); assert.deepEqual(w.tempo, [{ stueck: 'A', ziel: 'x', von: 80, bis: 100 }]);
  assert.throws(() => stand([E('A', 'x', 'heute')], []), /Datum/); assert.throws(() => stand([E('A', 'x', '2026-12-24')], [T('A', 'x', '2026-12-25', 'super')]), /Ergebnis/);
});
