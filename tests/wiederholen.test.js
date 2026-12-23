import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWiederholen, einschaetzung, frageNach, imThema, stufe } from '../bausteine/wiederholen/wiederholen.mjs';
const TAG = 864e5, t0 = Date.UTC(2026, 11, 23, 9), w = createWiederholen({ streuen: false });
const tage = l => Math.round((Date.parse(l.faellig) - Date.parse(l.log.at(-1).wann)) / TAG);

test('Je besser eine Karte sitzt, desto größer wird der Abstand', () => {
  let l = null, t = t0; const a = []; for (let i = 0; i < 5; i++) { l = w.bewerte(l, 'gut', { jetzt: t }); a.push(tage(l)); t = Date.parse(l.faellig); }
  assert.ok(a[0] >= 1); for (let i = 1; i < a.length; i++) assert.ok(a[i] > a[i - 1], a.join());
});
test('Vergessen verkürzt den Abstand, die Karte kommt aber frühestens morgen wieder', () => {
  let l = w.bewerte(null, 'gut', { jetzt: t0 }); l = w.bewerte(l, 'gut', { jetzt: Date.parse(l.faellig) }); const vorher = tage(l); l = w.bewerte(l, 'weg', { jetzt: Date.parse(l.faellig) }); assert.ok(tage(l) < vorher && tage(l) >= 1);
});
test('Aufschreiben allein gilt nicht als verstanden', () => {
  assert.equal(stufe(null), 'festgehalten'); let l = w.bewerte(null, 'gut', { jetzt: t0 }); assert.equal(stufe(l), 'erklärt', 'einmal frei erklärt');
  l = w.bewerte(l, 'gut', { jetzt: t0 + 3 * TAG }); assert.equal(stufe(l), 'erklärt', 'drei Tage reichen nicht'); l = w.bewerte(l, 'gut', { jetzt: t0 + 12 * TAG }); assert.equal(stufe(l), 'erklärt', 'einmal mit Abstand reicht nicht'); l = w.bewerte(l, 'gut', { jetzt: t0 + 30 * TAG }); assert.equal(stufe(l), 'sitzt', 'zweimal mit Abstand');
  l = w.bewerte(l, 'weg', { jetzt: t0 + 60 * TAG }); assert.equal(stufe(l), 'festgehalten', 'Vergessen stuft zurück');
});
test('Mehrmals am selben Tag täuscht kein Können vor', () => { let l = null; for (let i = 0; i < 4; i++) l = w.bewerte(l, 'leicht', { jetzt: t0 + i * 6e4 }); assert.equal(stufe(l), 'erklärt'); });
test('Eine Sitzung passt in 15 Minuten und beginnt mit dem, was am ehesten weg ist', () => {
  const k = Array.from({ length: 40 }, (_, i) => ({ id: 'k' + i, ueben: true, lernen: w.bewerte(null, i % 2 ? 'gut' : 'schwer', { jetzt: t0 - (i + 5) * TAG }) })), s = w.sitzung(k, { minuten: 15, jetzt: t0 });
  assert.equal(s.karten.length, 10); assert.equal(s.spaeter, 30); const r = s.karten.map(x => w.erinnerung(x.lernen, t0)); assert.deepEqual(r, [...r].sort((a, b) => a - b));
});
test('Nur gewählte Karten, nichts vor der Zeit, neue nur begrenzt', () => {
  const neu = i => ({ id: 'n' + i, ueben: true }), k = [{ id: 'aus' }, { id: 'zukunft', ueben: true, lernen: w.bewerte(null, 'leicht', { jetzt: t0 }) }, ...Array.from({ length: 8 }, (_, i) => neu(i))], s = w.sitzung(k, { jetzt: t0 + 6e4 });
  assert.deepEqual(s.karten.map(x => x.id), ['n0', 'n1', 'n2', 'n3', 'n4']); assert.equal(s.spaeter, 3);
});
test('Ist etwas liegen geblieben, kommen keine neuen Karten dazu', () => {
  const alt = Array.from({ length: 20 }, (_, i) => ({ id: 'a' + i, ueben: true, lernen: w.bewerte(null, 'gut', { jetzt: t0 - 30 * TAG }) })), s = w.sitzung([{ id: 'neu', ueben: true }, ...alt], { jetzt: t0 }); assert.ok(s.karten.every(k => k.id !== 'neu'));
});
test('Einschätzung zeigt, ob man sich überschätzt, erst ab genug Antworten', () => {
  let l = null; for (let i = 0; i < 4; i++) l = w.bewerte(l, i % 2 ? 'gut' : 'weg', { jetzt: t0 + i * TAG, sicher: true }); assert.equal(einschaetzung([{ lernen: l }]), null);
  const k = Array.from({ length: 10 }, (_, i) => ({ lernen: w.bewerte(null, i < 4 ? 'gut' : 'weg', { jetzt: t0, sicher: true }) })); assert.deepEqual(einschaetzung(k), { sicher: 10, gewusst: 4 });
});
test('Unbekannte Bewertung wird abgelehnt, der alte Stand bleibt unverändert', () => { const l = w.bewerte(null, 'gut', { jetzt: t0 }), vor = JSON.stringify(l); assert.throws(() => w.bewerte(l, 'super')); w.bewerte(l, 'weg', { jetzt: t0 + TAG }); assert.equal(JSON.stringify(l), vor); });
test('Der Stand übersteht das Speichern als Text', () => { const l = JSON.parse(JSON.stringify(w.bewerte(null, 'gut', { jetzt: t0 }))); assert.ok(tage(w.bewerte(l, 'gut', { jetzt: Date.parse(l.faellig) })) > 1); });
test('Der Vorsatz bestimmt, wie eng abgefragt wird', () => {
  const lauf = o => { let l = null, t = t0; for (let i = 0; i < 4; i++) { l = w.bewerte(l, 'gut', { jetzt: t, ...o }); t = Date.parse(l.faellig); } return tage(l); };
  const reihe = ziel => { let l = null, t = t0; return Array.from({ length: 6 }, () => { l = w.bewerte(l, 'gut', { jetzt: t, ziel }); t = Date.parse(l.faellig); return tage(l); }); }, a = reihe('erklaeren'), b = reihe('sitzen');
  assert.ok(a.every((x, i) => x >= b[i]) && a[2] > b[2], 'geringerer Anspruch fragt nie öfter'); assert.ok(Math.max(...a, ...b) <= 365); assert.ok(lauf({ ziel: 'erklaeren', maxTage: 30 }) <= 30); assert.throws(() => w.bewerte(null, 'gut', { ziel: 'egal' }), /Vorsatz/); assert.throws(() => w.bewerte(null, 'gut', { maxTage: 0 }), /Zeitraum/);
});
test('Themen, die nur gesammelt werden, fragen nie von selbst', () => {
  const k = [{ id: 'a', ueben: true }, { id: 'b', ueben: true }], s = w.sitzung(k, { jetzt: t0, ziel: x => x.id === 'a' ? 'sammeln' : 'sitzen' }); assert.deepEqual(s.karten.map(x => x.id), ['b']); assert.equal(s.spaeter, 0);
});
test('Auf Wunsch fragt ein Thema alles ab, Fälliges zuerst, auch vor der Zeit', () => {
  const k = [{ id: 'spaeter', lernen: w.bewerte(null, 'leicht', { jetzt: t0 }) }, { id: 'neu' }, { id: 'faellig', lernen: w.bewerte(null, 'gut', { jetzt: t0 - 20 * TAG }) }], s = w.sitzung(k, { jetzt: t0 + TAG, aufWunsch: true, ziel: () => 'sammeln' }); assert.deepEqual(s.karten.map(x => x.id), ['faellig', 'neu', 'spaeter']);
});
test('Zu einem Thema gehören alle Karten darunter, auch bei einem Kreis', () => {
  const k = [{ id: 't' }, { id: 'a', oben: 't' }, { id: 'b', oben: 'a' }, { id: 'x' }, { id: 'k1', oben: 'k2' }, { id: 'k2', oben: 'k1' }]; assert.deepEqual(imThema(k, 't').map(x => x.id), ['a', 'b']); assert.deepEqual(imThema(k, 'k1').map(x => x.id), ['k2']);
});
test('Die Art der Abfrage: erst erklären, dann wechselnd, nie eine Frage ohne Grundlage', () => {
  const k = { id: 'a', titel: 'Code' }; assert.equal(frageNach(k).art, 'erklaeren'); const l = w.bewerte(null, 'gut', { jetzt: t0 }), g = { ...k, lernen: l }; assert.equal(frageNach(g).art, 'beispiel');
  const l2 = w.bewerte(l, 'gut', { jetzt: t0 + 9 * TAG }); assert.equal(frageNach({ ...k, lernen: l2 }).art, 'erklaeren', 'ohne Einwand und Verweis'); assert.equal(frageNach({ ...k, lernen: l2, einwand: 'E' }).art, 'einwand');
  assert.equal(frageNach(k, 'einwand').art, 'erklaeren', 'Wunsch ohne Grundlage'); assert.equal(frageNach({ ...k, links: [['b', 'ergänzt']] }, 'verbinden').art, 'verbinden'); assert.equal(frageNach(g, 'erklaeren').art, 'erklaeren');
});
