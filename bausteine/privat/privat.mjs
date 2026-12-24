// Baustein „privat“ (DEV-box/bausteine/privat): wer welche Karten sieht. Du alles, Gäste und Claude nur freigegebene Themen.
// Auf dem Server anwenden, bevor etwas ausgeliefert wird. Im Browser ausblenden reicht nicht.
// Grenze: steht Privates im Text einer freigegebenen Karte, erkennt das dieser Baustein nicht.
/** themen: [{ name, claude, gast }] · nur true gibt frei, alles andere bleibt privat */
export function nurFrei(themen, wer) {
  if (wer !== 'claude' && wer !== 'gast') throw new Error('Unbekannter Empfänger.');
  const frei = new Set(themen.filter(t => t[wer] === true).map(t => t.name)); return k => !!k.themen?.length && k.themen.every(t => frei.has(t));
}
/** Eine Brücke erbt die Themen beider Karten und ist damit privat, sobald eine Seite privat ist */
export const brueckenThemen = (a, b) => a.themen?.length && b.themen?.length ? [...new Set([...a.themen, ...b.themen])] : [];
/** wer: 'ich', 'gast' oder 'claude'. Entfernt auch Spuren privater Karten: Verweise, Begründungen, Verlauf, eigene Fragen. */
export function ansicht(karten, themen, wer) {
  if (wer === 'ich') return karten;
  const da = karten.filter(nurFrei(themen, wer)), ids = new Set(da.map(k => k.id));
  return da.map(({ id, titel, text, themen, werk, e, oben, links = [] }) => ({ id, titel, text, themen, werk, e, oben: ids.has(oben) ? oben : null, links: links.filter(l => ids.has(l[0])) }));
}
