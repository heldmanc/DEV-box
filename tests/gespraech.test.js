import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anleitung, dauer, MODI, plan, pruefe, saetze } from '../bausteine/gespraech/gespraech.mjs';
const gut = 'Okay, stell dir eine Party vor. Jemand sieht dich an, ganz kurz. Und du weißt genau, was gemeint ist. Das nennt Luhmann einen Code. Warum reicht so ein Blick?';
test('Jede Tonlage teilt dieselbe Grundpersönlichkeit und hat etwas Eigenes', () => { const a = Object.keys(MODI).map(m => anleitung(m)); assert.equal(new Set(a).size, 3); for (const x of a) { assert.match(x, /höchstens eine Frage/); assert.match(x, /Lass immer ausreden/); } assert.throws(() => anleitung('laut'), /Tonlage/); });
test('Eine gesprochene Antwort besteht die Prüfung', () => assert.deepEqual(pruefe(gut, 'schritt'), []));
test('Was vorgelesen schlecht klingt, fällt auf', () => {
  assert.deepEqual(pruefe('- Erstens\n- Zweitens', 'plaudern'), ['Liste oder Formatierung']); assert.ok(pruefe('Warum? Und wie geht das? Alles klar.', 'plaudern').includes('mehr als eine Frage'));
  assert.ok(pruefe('Liebe ' + 'ist für Luhmann ein Medium der Kommunikation '.repeat(5) + 'heute.', 'plaudern').includes('zu langer Satz')); assert.ok(pruefe('Kurz. '.repeat(120), 'plaudern').includes('zu lang')); assert.ok(pruefe('Gute Frage! Liebe ist ein Code.', 'schritt').includes('lobt die Frage')); assert.deepEqual(pruefe('', 'schritt'), ['leer']);
});
test('Der Podcast darf lang sein, fragt aber nicht mitten im Text', () => { assert.deepEqual(pruefe('Ein ruhiger Satz. '.repeat(280), 'podcast'), []); assert.ok(pruefe(gut + ' Weiter geht es.', 'podcast').includes('Frage im Podcast')); });
test('Sätze werden einzeln übergeben, damit die Stimme sofort anfängt', () => assert.deepEqual(saetze('Das ist z. B. ein Code. Um 1800 ändert es sich! Klar?'), ['Das ist z. B. ein Code.', 'Um 1800 ändert es sich!', 'Klar?']));
test('Der Mensch bestimmt die Zeit', () => {
  assert.equal(dauer('Erklär mir das nochmal in 25 Minuten'), 25); assert.equal(dauer('mach einen Podcast, eine halbe Stunde'), 30); assert.equal(dauer('in einer Viertelstunde bitte'), 15); assert.equal(dauer('nur eine Minute'), 1); assert.equal(dauer('Was ist 1984 passiert?'), null); assert.equal(dauer('in 500 Minuten'), 60);
  assert.deepEqual(plan(25), { minuten: 25, abschnitte: 5, woerter: 2875 }); assert.deepEqual(plan(3), { minuten: 3, abschnitte: 1, woerter: 345 }); for (const a of [anleitung('plaudern')]) assert.match(a, /Soll ich länger ausholen/);
});
test('Immer ruhig, langsam und bei den Fakten', () => { for (const m of Object.keys(MODI)) { assert.ok(MODI[m].tempo < 1); assert.match(anleitung(m), /ruhiger Erklärer/); assert.match(anleitung(m), /was belegt ist, was Deutung ist/); assert.match(anleitung(m), /Rate nicht, wie der andere sich fühlt/); } });
test('Kein Dauerlob, keine Dauerkritik, Fehler werden trotzdem benannt', () => { assert.ok(pruefe('Das ist genial von dir. Liebe ist ein Code.', 'plaudern').includes('schmeichelt')); assert.match(anleitung('plaudern'), /weder mit Lob noch mit Kritik/); assert.match(anleitung('plaudern'), /sachlich falsch, sag es einmal/); });
