import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ABSCHNITTE, FORMAT, abschnitte, korrektur, portionen, pruefeKarte, schneideauftrag, stand, zerlege } from '../bausteine/karten/karten.mjs';
export const MD = `# Luhmann über Liebe
## Einstieg
### Liebe als Medium
Liebe ist für Luhmann kein Gefühl, sondern ein Code.
Er macht Unwahrscheinliches wahrscheinlich.
Beispiel: Ein Blick auf einer Party.
Quelle: Luhmann, Liebe als Passion
Themen: Systemtheorie, Erfunden
Siehe: Doppelte Kontingenz; Liebe als Medium; Gibt es nicht
Frage: Wozu ein Code?

### Doppelte Kontingenz
Beide warten aufeinander.
## Vertiefung
### Passion
Um 1800 ändert sich der Code.
`;
test('Aus Markdown werden Karten und Kapitel, ganz ohne KI', () => {
  const { karten: k, kapitel } = zerlege(MD); assert.deepEqual(k.map(x => x.titel), ['Liebe als Medium', 'Doppelte Kontingenz', 'Passion']);
  assert.match(k[0].text, /kein Gefühl[^]*wahrscheinlich\.$/); assert.equal(k[0].beispiel, 'Ein Blick auf einer Party.'); assert.equal(k[0].quelle, 'Luhmann, Liebe als Passion');
  assert.deepEqual(k[0].fragen, ['Wozu ein Code?']); assert.deepEqual(k[0].siehe, [1], 'nur echte Karten, nicht sich selbst'); assert.deepEqual(kapitel, [{ titel: 'Einstieg', karten: [0, 1] }, { titel: 'Vertiefung', karten: [2] }]);
});
test('Unerwarteter Text geht nicht still verloren', () => {
  const r = zerlege('Vorwort ohne Karte.\r\n### A\r\nText.\r\n### Leer\r\n### A\r\nZweiter.'); assert.deepEqual(r.karten.map(k => k.titel), ['A', 'A (2)']); assert.deepEqual(r.rest, ['Vorwort ohne Karte.', 'Leer']);
  assert.deepEqual(zerlege('').karten, []); assert.equal(zerlege('```markdown\n### A\nText.\n```').karten[0].text, 'Text.');
});
test('Zu volle Karten werden markiert, damit die lokale KI eine Teilung vorschlägt', () => assert.equal(zerlege('### A\n' + 'Wort '.repeat(660)).karten[0].zuLang, true));
test('Aus Korrekturen werden Beispiele für die lokale KI', () => {
  const vor = { titel: 'Code', text: 'Lang und trocken.' }; assert.equal(korrektur(vor, { ...vor }).art, 'übernommen'); assert.equal(korrektur(vor, null).art, 'verworfen');
  const k = korrektur(vor, { titel: 'Code der Liebe', text: 'Kurz.' }); assert.equal(k.art, 'geändert');
  const a = schneideauftrag('Neuer Abschnitt', [k, korrektur(vor, { ...vor })]); assert.match(a, /Vorschlag: Code\. Lang und trocken\.\nSo wollte ich es: Code der Liebe\. Kurz\./); assert.match(a, /Neuer Abschnitt$/); assert.equal(a.match(/So wollte/g).length, 1);
  assert.equal(schneideauftrag('x', Array(20).fill(k)).match(/So wollte/g).length, 4);
});
test('Der Stand zeigt, ob das Schneiden besser wird', () => {
  const l = [...Array(10).fill({ art: 'geändert' }), ...Array(10).fill({ art: 'übernommen' })]; assert.deepEqual(stand(l), { anzahl: 20, vorher: 0, zuletzt: 1 }); assert.equal(stand(l.slice(0, 5)), null, 'zu wenig für eine Aussage');
});
// Früher 700 Zeichen für Karten aus zwei bis vier Sätzen. Der Kartenstandard mit Kontext (24.12.2026) braucht mehr Beschreibung.
test('Das Format ist knapp beschrieben und nennt jeden Abschnitt', () => { assert.ok(FORMAT.length < 1300, String(FORMAT.length)); for (const a of ABSCHNITTE) assert.match(FORMAT, new RegExp(`^${a}:`, 'm')); });
const satz = n => 'Das ist ein ganzer Satz mit genau zehn Wörtern darin hier. '.repeat(n).trim();
export const VOLL = `${satz(3)}\n\nHintergrund: ${satz(6)}\n\nErklärung: ${satz(9)}\n\nBeispiel: ${satz(5)}\n\nEinwände: ${satz(5)}\n\nZusammenhang: ${satz(3)}\n\nMerke: ${satz(1)}\n\nFrage: Warum ist das so?`;
test('Eine ausführliche Karte behält beim Schneiden die Reihenfolge ihrer Abschnitte', () => {
  const k = zerlege('### A\n' + VOLL + '\nQuelle: Buch').karten[0]; assert.equal(k.beispiel, ''); assert.deepEqual(abschnitte(k.text).map(a => a.name), ['Kern', 'Hintergrund', 'Erklärung', 'Beispiel', 'Einwände', 'Zusammenhang', 'Merke']); assert.deepEqual(k.fragen, ['Warum ist das so?']); assert.equal(k.quelle, 'Buch');
});
test('Ausführliche Karten werden in drei Portionen erzählt, ohne die Frage; kurze bleiben ganz', () => {
  const p = portionen(VOLL); assert.deepEqual(p.map(x => x.was), ['Kern und Hintergrund', 'Erklärung und Beispiel', 'Einwände und Zusammenhang und Merke']); assert.doesNotMatch(p.map(x => x.text).join(), /Warum ist das so/);
  assert.deepEqual(portionen('Kurz.\n\nBeispiel: Auch kurz.'), [{ was: '', text: 'Kurz.\n\nBeispiel: Auch kurz.' }]);
});
test('Der Kartenstandard wird geprüft', () => {
  const gut = { title: 'A', text: VOLL, source: 'Buch, nachgeschlagen 24.12.2026', links: ['b'], warum: { b: 'gleicher Grund' } }; assert.deepEqual(pruefeKarte(gut), []);
  assert.match(pruefeKarte({ ...gut, text: 'Zwei Sätze. Mehr nicht.' }).join(), /Hintergrund.*zu kurz/); assert.match(pruefeKarte({ ...gut, warum: {} }).join(), /ohne Warum: b/); assert.match(pruefeKarte({ ...gut, source: 'Buch' }).join(), /ohne Datum.*verlässlich/);
  assert.match(pruefeKarte({ ...gut, text: VOLL + ' Etwa 5 %.' }).join(), /vorgelesen/); assert.match(pruefeKarte({ ...gut, text: VOLL.replace('Erklärung: ', 'Erklärung:\n- ') }).join(), /Aufzählung/);
  assert.deepEqual(pruefeKarte({ ...gut, text: 'Aufgabe: Rechne.\n\nLösung: Zwei.\n\nRechenweg: Eins plus eins.' }), []); assert.match(pruefeKarte({ ...gut, text: 'Aufgabe: Rechne.' }).join(), /Lösung.*Rechenweg/); assert.deepEqual(pruefeKarte({ ...gut, text: 'Übersicht: Alles.\n- Eins' }), []);
});
