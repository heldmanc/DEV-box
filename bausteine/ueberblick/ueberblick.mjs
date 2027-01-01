// Baustein „ueberblick“ (DEV-box/bausteine/ueberblick): gestufte Trefferliste. Erst wenige, dann mehr, dann alles.
// „verbreitung“ heißt absichtlich nicht Qualität: Zitationen messen Bekanntheit, und Bekanntes wird öfter zitiert.
const GRENZEN = [0, 4, 10, Infinity];
/** Wie viel das eigene Urteil mitredet: ab dem ersten, bei 10 rund 5, bei 86 rund 30 Prozent. Mehr nie, sonst entsteht eine Blase. */
export const einfluss = urteile => Math.min(0.3, urteile.length / (urteile.length + 200));
/** Nach der Liste fragen, wie sie war: die ersten fünf Mal immer, danach jedes dritte Mal, nie nach einem eigenen Urteil */
export const sollFragen = (bisher, schonGeurteilt) => !schonGeurteilt && (bisher < 5 || (bisher - 5) % 3 === 0);
// Vorliebe von -1 bis 1, aus Merkmalen und aus demselben Treffer im selben Thema. Wenige Urteile bleiben nahe null.
function vorliebe(f, urteile, thema) {
  const teil = l => l.length ? l.reduce((a, u) => a + (u.gut ? 1 : -1), 0) / (l.length + 5) : 0, hoch = v => v == null ? null : v >= 4 ? 'hoch' : v <= 2 ? 'tief' : 'mittel';
  return Math.max(-1, Math.min(1, (teil(urteile.filter(u => !!u.neu === !f.bekannt)) + teil(urteile.filter(u => hoch(u.verbreitung) === hoch(f.verbreitung)))) / 2 + teil(urteile.filter(u => u.id === f.id && u.thema === thema))));
}
/** funde: [{ id, passung 0–5, verbreitung 0–5 oder null, bekannt }] · filter: alle | neu | bekannt · gewicht: Anteil der Verbreitung, der Regler senkt ihn nur · urteile: [{ id, thema, gut, neu, verbreitung }] · regler: -3 (mehr Klassiker) bis 3 (mehr Neues) */
export function ueberblick(funde, { stufe = 1, filter = 'alle', gewicht = 0.25, mindestens = 2, urteile = [], thema, regler = 0 } = {}) {
  if (!Number.isInteger(stufe) || stufe < 1) throw new Error('Unbekannte Stufe.');
  const r = Math.max(-3, Math.min(3, regler)), g = Math.max(0.05, gewicht - Math.max(0, r) * 0.06), e = einfluss(urteile);
  const wert = f => f.passung * (1 - g) + (f.verbreitung ?? 3) * g + (f.bekannt ? 0 : r * 0.2) + (e ? e * 5 * vorliebe(f, urteile, thema) : 0);
  const l = funde.filter(f => filter === 'alle' || !!f.bekannt === (filter === 'bekannt')).map(f => ({ ...f, warum: 'passt zur Frage' })).map(f => [wert(f), f]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  // Zwei feste Plätze gegen die Blase: etwas Neues und etwas wenig Zitiertes, beides nur, wenn es zur Frage passt
  const holen = (platz, passt, warum) => { if (l.length <= 4 || l.slice(0, 4).some(passt)) return; const i = l.findIndex(f => passt(f) && f.passung >= mindestens); if (i > 3) l.splice(platz, 0, { ...l.splice(i, 1)[0], warum }); };
  if (filter === 'alle') holen(3, f => !f.bekannt, 'neu für dich');
  holen(2, f => f.verbreitung != null && f.verbreitung <= 2, 'wenig zitiert, passt aber');
  const [a, b] = [GRENZEN[Math.min(stufe, 4) - 1], GRENZEN[Math.min(stufe, 3)]], eintraege = stufe > 3 ? [] : l.slice(a, b), bekannt = eintraege.filter(f => f.bekannt).length;
  return { eintraege, bekannt, neu: eintraege.length - bekannt, mehr: stufe < 3 && b < l.length };
}
/** Zitationen aller Ausgaben und Übersetzungen → 1–5, grob in Zehnerschritten. Unter 10 null: Bücher und deutsche Titel sind oft lückenhaft erfasst. */
export function verbreitung(zitationen) { const n = zitationen.reduce((a, b) => a + b, 0); return n < 10 ? null : Math.min(5, Math.floor(Math.log10(n) * 2) - 1); }
