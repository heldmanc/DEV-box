// Baustein „uebung“: Übe-Journal als Kreis – planen, abwechselnd üben, drei Fragen, am nächsten Tag kalt testen.
// Reine Logik ohne Oberfläche. Gedacht für „Gitarre üben“ im Zettelkasten, passt auf jedes Instrument.
// einheit: { stueck, ziel, d: '2026-12-24', dauer?, tempo?, gut?, schlecht?, naechstes? }   dauer in Minuten
// test:    { stueck, ziel, d, ergebnis: 'sitzt' | 'wackelt' | 'weg' }
export const ABSTAENDE = [1, 3, 7, 21];   // Tage bis zum nächsten kalten Test, änderbar
export const ERGEBNISSE = ['sitzt', 'wackelt', 'weg'];
export const FRAGEN = { dauer: 'Wie lange hast du geübt?', gut: 'Was ging gut?', schlecht: 'Was ging nicht?', naechstes: 'Was machst du nächstes Mal anders?' };

const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
export const schluessel = x => `${norm(x.stueck)}|${norm(x.ziel)}`;
const tag = d => { const t = Date.parse(d + 'T00:00:00Z'); if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '') || Number.isNaN(t)) throw new Error('Datum ungültig: ' + d); return t / 864e5; };
const plus = (d, n) => new Date((tag(d) + n) * 864e5).toISOString().slice(0, 10);

/** Nächste offene Frage nach dem Üben, sonst null. Was schon gesagt wurde, wird nicht noch einmal gefragt. */
export function naechsteFrage(einheit) {
  const f = Object.keys(FRAGEN).find(k => einheit[k] === undefined || einheit[k] === '');
  return f ? { feld: f, text: FRAGEN[f] } : null;
}

/** Stand je Stück und Ziel: wann ist es wieder dran, wie sicher sitzt es */
export function stand(einheiten, tests, abstaende = ABSTAENDE) {
  const alle = new Map();
  for (const e of [...einheiten].sort((a, b) => tag(a.d) - tag(b.d))) {
    const k = schluessel(e), s = alle.get(k);
    if (s) s.geuebt = e.d; else alle.set(k, { stueck: e.stueck, ziel: e.ziel, geuebt: e.d, stufe: 0, faellig: plus(e.d, abstaende[0]), ergebnis: null });
  }
  for (const t of [...tests].sort((a, b) => tag(a.d) - tag(b.d))) {
    if (!ERGEBNISSE.includes(t.ergebnis)) throw new Error('Ergebnis ungültig: ' + t.ergebnis);
    const s = alle.get(schluessel(t)); if (!s) continue;
    // „sitzt“ rückt nur weiter, wenn der Test auch dran war: zweimal am selben Tag zählt nicht doppelt
    if (t.ergebnis === 'sitzt') { if (tag(t.d) >= tag(s.faellig)) s.stufe = Math.min(s.stufe + 1, abstaende.length - 1); else continue; }
    else s.stufe = 0;
    s.ergebnis = t.ergebnis; s.faellig = plus(t.d, abstaende[s.stufe]);
  }
  return [...alle.values()];
}

/** Vorschlag für heute: erst kalt testen, dann zwei bis drei Stellen im Wechsel, je etwa drei Minuten */
export function plan(einheiten, tests, heute, abstaende = ABSTAENDE) {
  const s = stand(einheiten, tests, abstaende), rang = { weg: 0, wackelt: 1, null: 2, sitzt: 3 };
  const faellig = s.filter(x => tag(x.faellig) <= tag(heute)).sort((a, b) => tag(a.faellig) - tag(b.faellig) || rang[a.ergebnis] - rang[b.ergebnis]);
  const unsicher = s.filter(x => x.ergebnis !== 'sitzt').sort((a, b) => rang[a.ergebnis] - rang[b.ergebnis] || tag(b.geuebt) - tag(a.geuebt));
  const letzte = [...einheiten].sort((a, b) => tag(b.d) - tag(a.d)).find(e => e.naechstes);
  return { kalt: faellig.slice(0, 3), wechsel: unsicher.slice(0, 3), minutenJeStelle: 3, vorsatz: letzte ? letzte.naechstes : null };
}

/** Rückblick auf sieben Tage bis einschließlich heute, mit den sieben Tagen davor */
export function woche(einheiten, tests, heute) {
  const teil = von => {
    const in7 = x => tag(x.d) > tag(heute) - von - 7 && tag(x.d) <= tag(heute) - von, e = einheiten.filter(in7);
    return { tage: new Set(e.map(x => x.d)).size, minuten: e.reduce((n, x) => n + (Number(x.dauer) || 0), 0), sitzt: tests.filter(t => in7(t) && t.ergebnis === 'sitzt').length };
  };
  const tempo = {};
  for (const e of [...einheiten].filter(e => Number(e.tempo) > 0 && tag(e.d) <= tag(heute)).sort((a, b) => tag(a.d) - tag(b.d))) { const t = tempo[schluessel(e)] ||= { stueck: e.stueck, ziel: e.ziel, von: Number(e.tempo) }; t.bis = Number(e.tempo); }
  return { jetzt: teil(0), davor: teil(7), tempo: Object.values(tempo).filter(t => t.bis !== t.von) };
}
