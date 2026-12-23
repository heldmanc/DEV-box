// Baustein „karten“ (DEV-box/bausteine/karten): macht aus einer Markdown-Datei Kartenentwürfe und lernt aus den Korrekturen.
// Das Schneiden folgt festen Regeln. Die KI auf dem Mac hilft nur bei zu vollen Karten und macht Vorschläge, der Mensch entscheidet.
// „Lernen“ heißt hier: letzte Korrekturen als Beispiele mitgeben. Das Modell selbst wird nicht verändert.
export const FORMAT = `Antworte nur mit Markdown in genau dieser Form:
# Thema
## Kapitel, in der Reihenfolge, in der man es erklärt
### Titel der Karte, jeder nur einmal
Zwei bis vier Sätze, genau ein Gedanke.
Beispiel: ein Satz
Quelle: Autor, Werk
Themen: aus der Liste der Themen
Siehe: Titel verwandter Karten, mit Semikolon getrennt
Frage: Verständnisfrage, höchstens zwei Zeilen davon
Zeilen ohne Inhalt lässt du weg. Keine Einleitung, kein Schluss, kein Fettdruck.`;
const FELD = /^(Beispiel|Quelle|Themen|Siehe|Frage):\s*(.*)$/, liste = (s, t) => (s || '').split(t).map(x => x.trim()).filter(Boolean);
/** @returns {{ karten, kapitel, rest }} rest: alles, was in keine Karte passte */
export function zerlege(md) {
  const karten = [], kapitel = [], rest = [], titel = new Map(); let k = null;
  const zu = () => { if (!k) return; const text = k.zeilen.join('\n').trim(); if (!text) rest.push(k.titel); else {
    const n = (titel.get(k.titel) || 0) + 1; titel.set(k.titel, n); const f = k.felder;
    karten.push({ titel: n > 1 ? `${k.titel} (${n})` : k.titel, text, beispiel: f.Beispiel?.[0] || '', quelle: f.Quelle?.[0] || '', themen: liste(f.Themen?.[0], ','), siehe: liste(f.Siehe?.join(';'), ';'), fragen: (f.Frage || []).slice(0, 2), zuLang: text.split(/\s+/).length > 120 });
    kapitel.at(-1)?.karten.push(karten.length - 1); } k = null; };
  for (const z of String(md).split(/\r?\n/)) {
    const h = z.match(/^(#{1,3})\s+(.+?)\s*$/), f = z.match(FELD);
    if (/^```/.test(z)) continue;
    if (h) { zu(); if (h[1].length === 2) kapitel.push({ titel: h[2], karten: [] }); if (h[1].length === 3) k = { titel: h[2], zeilen: [], felder: {} }; }
    else if (k && f) { if (f[2].trim()) (k.felder[f[1]] ||= []).push(f[2].trim()); } else if (k) k.zeilen.push(z.trimEnd()); else if (z.trim()) rest.push(z.trim());
  }
  zu(); const nr = new Map(karten.map((x, i) => [x.titel.toLowerCase(), i]));
  karten.forEach((x, i) => { x.siehe = [...new Set(x.siehe.map(s => nr.get(s.toLowerCase())).filter(n => n !== undefined && n !== i))]; });
  return { karten, kapitel: kapitel.filter(x => x.karten.length), rest };
}
/** Was der Mensch aus einem Entwurf gemacht hat. nach: null heißt verworfen */
export const korrektur = (vor, nach) => ({ art: !nach ? 'verworfen' : vor.titel === nach.titel && vor.text === nach.text ? 'übernommen' : 'geändert', vor: { titel: vor.titel, text: vor.text }, nach: nach && { titel: nach.titel, text: nach.text } });
/** Auftrag an die KI auf dem Mac. Nur dort verwenden: die Beispiele können Privates enthalten. */
export function schneideauftrag(abschnitt, korrekturen = []) {
  const b = korrekturen.filter(k => k.art === 'geändert').slice(-4).map(k => `Vorschlag: ${k.vor.titel}. ${k.vor.text}\nSo wollte ich es: ${k.nach.titel}. ${k.nach.text}`);
  return `Teile den Abschnitt in Karten. Ein Gedanke pro Karte. Füge nichts hinzu, was nicht im Abschnitt steht.\n${FORMAT}\n${b.length ? '\nSo habe ich frühere Vorschläge geändert, halte dich daran:\n' + b.join('\n\n') + '\n' : ''}\nAbschnitt:\n${abschnitt}`;
}
/** Anteil unverändert übernommener Entwürfe: die zehn neuesten gegen die zehn davor */
export function stand(korrekturen) { const q = l => l.filter(k => k.art === 'übernommen').length / l.length; return korrekturen.length < 20 ? null : { anzahl: korrekturen.length, vorher: q(korrekturen.slice(-20, -10)), zuletzt: q(korrekturen.slice(-10)) }; }
