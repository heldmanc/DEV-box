// Baustein „ueberblick“ (DEV-box/bausteine/ueberblick): gestufte Trefferliste. Erst wenige, dann mehr, dann alles.
// „verbreitung“ heißt absichtlich nicht Qualität: Zitationen messen Bekanntheit, und Bekanntes wird öfter zitiert.
const GRENZEN = [0, 4, 10, Infinity];
/** funde: [{ id, passung 0–5, verbreitung 0–5 oder null, bekannt }] · filter: alle | neu | bekannt · gewicht: Anteil der Verbreitung */
export function ueberblick(funde, { stufe = 1, filter = 'alle', gewicht = 0.25, mindestens = 2 } = {}) {
  if (!Number.isInteger(stufe) || stufe < 1) throw new Error('Unbekannte Stufe.');
  const wert = f => f.passung * (1 - gewicht) + (f.verbreitung ?? 3) * gewicht;
  const l = funde.filter(f => filter === 'alle' || !!f.bekannt === (filter === 'bekannt')).map(f => ({ ...f, warum: 'passt zur Frage' })).sort((a, b) => wert(b) - wert(a));
  // Zwei feste Plätze gegen die Blase: etwas Neues und etwas wenig Zitiertes, beides nur, wenn es zur Frage passt
  const holen = (platz, passt, warum) => { if (l.length <= 4 || l.slice(0, 4).some(passt)) return; const i = l.findIndex(f => passt(f) && f.passung >= mindestens); if (i > 3) l.splice(platz, 0, { ...l.splice(i, 1)[0], warum }); };
  if (filter === 'alle') holen(3, f => !f.bekannt, 'neu für dich');
  holen(2, f => f.verbreitung != null && f.verbreitung <= 2, 'wenig zitiert, passt aber');
  const [a, b] = [GRENZEN[Math.min(stufe, 4) - 1], GRENZEN[Math.min(stufe, 3)]], eintraege = stufe > 3 ? [] : l.slice(a, b), bekannt = eintraege.filter(f => f.bekannt).length;
  return { eintraege, bekannt, neu: eintraege.length - bekannt, mehr: stufe < 3 && b < l.length };
}
/** Zitationen aller Ausgaben und Übersetzungen → 1–5, grob in Zehnerschritten. Unter 10 null: Bücher und deutsche Titel sind oft lückenhaft erfasst. */
export function verbreitung(zitationen) { const n = zitationen.reduce((a, b) => a + b, 0); return n < 10 ? null : Math.min(5, Math.floor(Math.log10(n) * 2) - 1); }
