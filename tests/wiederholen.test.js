import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWiederholen, einschaetzung, stufe } from '../bausteine/wiederholen/wiederholen.mjs';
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
  l = w.bewerte(l, 'gut', { jetzt: t0 + 3 * TAG }); assert.equal(stufe(l), 'erklärt', 'drei Tage reichen nicht'); l = w.bewerte(l, 'gut', { jetzt: t0 + 12 * TAG }); assert.equal(stufe(l), 'sitzt');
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
