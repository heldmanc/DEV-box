// Baustein „karten“ (DEV-box/bausteine/karten): macht aus einer Markdown-Datei Kartenentwürfe und lernt aus den Korrekturen.
// Das Schneiden folgt festen Regeln. Die KI auf dem Mac hilft nur bei zu vollen Karten und macht Vorschläge, der Mensch entscheidet.
// „Lernen“ heißt hier: letzte Korrekturen als Beispiele mitgeben. Das Modell selbst wird nicht verändert.
// Eine Karte erklärt ein Thema mit vollem Kontext, damit eine kleine KI daraus lange erzählen kann, ohne etwas zu erfinden.
export const ABSCHNITTE = ['Hintergrund', 'Erklärung', 'Beispiel', 'Einwände', 'Zusammenhang', 'Merke', 'Frage'];
export const FORMAT = `Antworte nur mit Markdown in genau dieser Form:
# Thema
## Kapitel, in der Reihenfolge, in der man es erklärt
### Titel der Karte, jeder nur einmal
Der Kern in zwei bis vier Sätzen, ohne Vorwissen verständlich.

Hintergrund: Wer, wann, welches Problem dahinter. Neue Begriffe sofort erklären.

Erklärung: Schritt für Schritt, wie es funktioniert und warum es gilt.

Beispiel: Ein konkreter Fall, möglichst mit Zahlen.

Einwände: Stärkster Einwand, Grenzen, was offen ist.

Zusammenhang: Womit es zusammenhängt und warum.

Merke: Ein Satz zum Behalten.

Quelle: Autor, Werk, Jahr
Themen: aus der Liste der Themen
Siehe: Titel verwandter Karten, mit Semikolon getrennt
Frage: Verständnisfrage
250 bis 450 Wörter je Karte, ganze Sätze zum Vorlesen: keine Aufzählungen, keine Abkürzungen, kein Fettdruck. Gibt das Material zu einem Abschnitt nichts her, lass ihn weg. Keine Einleitung, kein Schluss.`;
const FELD = /^(Beispiel|Quelle|Themen|Siehe|Frage):\s*(.*)$/, liste = (s, t) => (s || '').split(t).map(x => x.trim()).filter(Boolean);
/** @returns {{ karten, kapitel, rest }} rest: alles, was in keine Karte passte */
export function zerlege(md) {
  const karten = [], kapitel = [], rest = [], titel = new Map(); let k = null;
  const zu = () => { if (!k) return; const text = k.zeilen.join('\n').trim(); if (!text) rest.push(k.titel); else {
    const n = (titel.get(k.titel) || 0) + 1; titel.set(k.titel, n); const f = k.felder;
    karten.push({ titel: n > 1 ? `${k.titel} (${n})` : k.titel, text, beispiel: f.Beispiel?.[0] || '', quelle: f.Quelle?.[0] || '', themen: liste(f.Themen?.[0], ','), siehe: liste(f.Siehe?.join(';'), ';'), fragen: (f.Frage || []).slice(0, 2), zuLang: text.split(/\s+/).length > 650 });
    kapitel.at(-1)?.karten.push(karten.length - 1); } k = null; };
  for (const z of String(md).split(/\r?\n/)) {
    const h = z.match(/^(#{1,3})\s+(.+?)\s*$/), f = z.match(FELD);
    if (/^```/.test(z)) continue;
    if (h) { zu(); if (h[1].length === 2) kapitel.push({ titel: h[2], karten: [] }); if (h[1].length === 3) k = { titel: h[2], zeilen: [], felder: {} }; }
    else if (k && f && !(f[1] === 'Beispiel' && k.zeilen.some(x => /^(Hintergrund|Erklärung):/.test(x)))) { if (f[2].trim()) (k.felder[f[1]] ||= []).push(f[2].trim()); } else if (k) k.zeilen.push(z.trimEnd()); else if (z.trim()) rest.push(z.trim());
  }
  zu(); const nr = new Map(karten.map((x, i) => [x.titel.toLowerCase(), i]));
  karten.forEach((x, i) => { x.siehe = [...new Set(x.siehe.map(s => nr.get(s.toLowerCase())).filter(n => n !== undefined && n !== i))]; });
  return { karten, kapitel: kapitel.filter(x => x.karten.length), rest };
}
/** Text einer Karte in benannte Abschnitte teilen. Der erste heißt immer „Kern“. */
export function abschnitte(text) {
  const l = [{ name: 'Kern', text: '' }];
  for (const z of String(text).split('\n')) { const m = z.match(/^(\p{L}+):\s*(.*)$/u); if (m && ABSCHNITTE.includes(m[1])) l.push({ name: m[1], text: m[2] }); else l.at(-1).text += '\n' + z; }
  return l.map(a => ({ ...a, text: a.text.trim() })).filter(a => a.text);
}
const TEILE = [['Kern', 'Hintergrund'], ['Erklärung', 'Beispiel'], ['Einwände', 'Zusammenhang', 'Merke']];
/** Eine ausführliche Karte in bis zu drei Portionen zum Erzählen, eine kurze bleibt ganz. Fragen werden nicht erzählt. */
export function portionen(text) {
  const a = abschnitte(text); if (!a.some(x => x.name === 'Erklärung')) return [{ was: '', text: String(text).trim() }];
  return TEILE.map(n => a.filter(x => n.includes(x.name))).filter(t => t.length).map(t => ({ was: t.map(x => x.name).join(' und '), text: t.map(x => x.name === 'Kern' ? x.text : `${x.name}: ${x.text}`).join('\n\n') }));
}
/** Hält eine Karte den Standard ein? Leere Liste heißt ja. Übungen, Übersichten und Ideen haben eine eigene Form. */
export function pruefeKarte({ title = '', text = '', source = '', links = [], warum = {} }) {
  const g = [], w = t => t.split(/\s+/).filter(Boolean).length, a = abschnitte(text), hat = n => a.some(x => x.name === n), art = /^Aufgabe:/.test(text) ? 'uebung' : /^Übersicht:/.test(text) ? 'uebersicht' : /^Vermutung:/.test(text) ? 'idee' : 'wissen';
  if (!title.trim()) g.push('Titel fehlt');
  if (art === 'wissen') {
    for (const n of ABSCHNITTE) if (!hat(n)) g.push(`Abschnitt „${n}“ fehlt`);
    const kern = a.find(x => x.name === 'Kern'); if (!kern || w(kern.text) < 15) g.push('Kern fehlt oder ist zu kurz'); else if (w(kern.text) > 110) g.push('Kern ist zu lang');
    if (w(text) < 220) g.push(`zu kurz: ${w(text)} Wörter`); if (w(text) > 650) g.push(`zu lang: ${w(text)} Wörter`);
    for (const p of portionen(text)) if (p.text.length > 2400) g.push(`Portion „${p.was}“ ist zu lang zum Erzählen`);
  }
  if (art === 'uebung') for (const n of ['Lösung', 'Rechenweg']) if (!new RegExp(`^${n}:`, 'm').test(text)) g.push(`„${n}“ fehlt`);
  if (art !== 'uebersicht' && /^\s*([-*•]|\d+[.)])\s/m.test(text)) g.push('Aufzählung statt ganzer Sätze');
  if (/\b(z|d|u)\.\s?(B|h|a)\.|\b(bzw|ca|evtl|ggf|usw|inkl)\.|[%€$]|\*\*/.test(text)) g.push('Abkürzung oder Zeichen, das schlecht vorgelesen wird');
  if (!/\d{1,2}\.\d{1,2}\.\d{4}|\d{4}-\d\d-\d\d/.test(source)) g.push('Quelle ohne Datum');
  if (!/nachgeschlagen|geprüft|Fachwissen|Vermutung|Einordnung/i.test(source)) g.push('Quelle sagt nicht, wie verlässlich sie ist');
  if (!links.length) g.push('kein Querverweis'); const ohne = links.filter(l => !warum[l]); if (ohne.length) g.push('Querverweis ohne Warum: ' + ohne.join(', '));
  return g;
}
/** Was der Mensch aus einem Entwurf gemacht hat. nach: null heißt verworfen */
export const korrektur = (vor, nach) => ({ art: !nach ? 'verworfen' : vor.titel === nach.titel && vor.text === nach.text ? 'übernommen' : 'geändert', vor: { titel: vor.titel, text: vor.text }, nach: nach && { titel: nach.titel, text: nach.text } });
/** Auftrag an die KI auf dem Mac. Nur dort verwenden: die Beispiele können Privates enthalten. */
export function schneideauftrag(abschnitt, korrekturen = []) {
  const b = korrekturen.filter(k => k.art === 'geändert').slice(-4).map(k => `Vorschlag: ${k.vor.titel}. ${k.vor.text}\nSo wollte ich es: ${k.nach.titel}. ${k.nach.text}`);
  return `Teile den Abschnitt in Karten. Ein Thema pro Karte. Füge nichts hinzu, was nicht im Abschnitt steht.\n${FORMAT}\n${b.length ? '\nSo habe ich frühere Vorschläge geändert, halte dich daran:\n' + b.join('\n\n') + '\n' : ''}\nAbschnitt:\n${abschnitt}`;
}
/** Anteil unverändert übernommener Entwürfe: die zehn neuesten gegen die zehn davor */
export function stand(korrekturen) { const q = l => l.filter(k => k.art === 'übernommen').length / l.length; return korrekturen.length < 20 ? null : { anzahl: korrekturen.length, vorher: q(korrekturen.slice(-20, -10)), zuletzt: q(korrekturen.slice(-10)) }; }
