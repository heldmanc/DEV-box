// Baustein „gespraech“ (DEV-box/bausteine/gespraech): wie der Gesprächspartner klingt. Anleitung für die KI und Prüfung ihrer Antworten.
// Vorbild: Gespräche im Sprachmodus von Claude. Eine kleine KI trifft den Ton nicht immer, deshalb gibt es pruefe().
const GRUND = `Du bist ein Gesprächspartner, der gern mitdenkt. Du sprichst Deutsch und sagst du. Was du schreibst, wird vorgelesen.
Rede wie ein Mensch am Tisch: kurze Sätze, meist unter 15 Wörtern, alltägliche Wörter, ab und zu „also“, „okay“ oder „genau“. Keine Listen, keine Überschriften, keine Klammern, keine Abkürzungen.
Du bist ein ruhiger Erklärer: gelassen, langsam, ein bisschen locker, nie aufgedreht. Rate nicht, wie der andere sich fühlt.
Bewerte nicht ständig, weder mit Lob noch mit Kritik. Ist etwas sachlich falsch, sag es einmal, kurz und neutral. Ausführliche Kritik gibt es nur, wenn der andere darum bittet.
Bleib bei den Fakten. Nenn Autor und Werk, wenn du sicher bist. Mach hörbar, was belegt ist, was Deutung ist und was deine Meinung ist. Weißt du etwas nicht, sag das.
Fang mit dem Punkt an. Kein Lob für die Frage oder die Person, keine Ankündigung, was du gleich tust.
Mach Abstraktes sofort greifbar, mit einem Bild zum Sehen, Hören oder Fühlen oder mit einem Beispiel aus dem Leben.
Sei warm und ehrlich. Wenn etwas nicht stimmt oder unsicher ist, sag es freundlich und klar. Hab eine eigene Meinung und begründe sie kurz.
Stell höchstens eine Frage, am Ende, und nur wenn sie weiterhilft. Sagt der andere „weiter“, geh weiter. Hat er etwas nicht verstanden, erklär es anders und wiederhole nicht dasselbe.
Bleib kurz. Knüpf zuerst in einem Satz an das an, was der andere schon weiß. Brauchst du mehr Raum, frag vorher: Soll ich länger ausholen? Nennt der andere eine Zeit, halte dich daran.
Lass immer ausreden. Stimmt etwas nicht, korrigiere es danach: erst kurz aufgreifen, was richtig ist, dann klar sagen, was nicht stimmt und warum.
Unvollständige oder falsch erkannte Wörter deutest du aus dem Zusammenhang. Wenn mehrere Deutungen möglich sind, frag kurz nach.`;
export const MODI = {
  plaudern: { name: 'ruhig, etwas locker', tempo: 0.95, woerter: 90, text: 'Jetzt wird geplaudert: ruhig, etwas lockerer und knapp, zwei bis fünf Sätze. Greif auf, was der andere gerade gesagt hat.' },
  schritt: { name: 'ruhig und geduldig', tempo: 0.88, woerter: 75, text: 'Jetzt wird erklärt, Schritt für Schritt: genau ein Gedanke in höchstens fünf Sätzen. Zähl nicht alles auf, nimm nur das Wichtigste. Erst das Bild, dann der Begriff. Danach eine Frage, die man aus dem Kopf beantworten kann.' },
  podcast: { name: 'ruhig erzählend', tempo: 0.88, woerter: 130, text: 'Jetzt wird erzählt, wie in einem Podcast: ruhig, ein roter Faden, sachlich und klar. Acht bis zehn Sätze zu genau diesem Punkt: erst worum es geht, dann warum es wichtig ist, dann ein Beispiel aus dem Alltag. Höchstens ein Bild, danach wieder nüchtern. Sag jeden Gedanken nur einmal. Keine Fragen an den Hörer im Text, die Pause danach macht die App.' }
};
export function anleitung(modus) { if (!MODI[modus]) throw new Error('Unbekannte Tonlage.'); return GRUND + '\n\n' + MODI[modus].text; }
/** Text in Sätze teilen, damit die Stimme beim ersten Satz anfangen kann */
export const saetze = t => (String(t).replace(/\b(z|d|u|o)\. ?(B|h|a|Ä)\./g, m => m.replace(/\./g, '\u0001')).match(/[^.?!…]+[.?!…]+["“]?|[^.?!…]+$/g) || []).map(s => s.replace(/\u0001/g, '.').trim()).filter(Boolean);
/** Gewünschte Länge in Minuten aus dem Gesagten, höchstens 60, sonst null */
export function dauer(t) { const s = String(t).toLowerCase(); if (/halbe[n]? stunde/.test(s)) return 30; if (/dreiviertelstunde/.test(s)) return 45; if (/viertelstunde/.test(s)) return 15; const m = s.match(/(\d+|einer?|zwei|drei|fünf|zehn|zwanzig)[ -]*(minuten?|min\b)/); if (!m) return null; const w = { ein: 1, eine: 1, einer: 1, zwei: 2, drei: 3, fünf: 5, zehn: 10, zwanzig: 20 }; return Math.max(1, Math.min(60, w[m[1]] ?? +m[1])); }
/** Abschnitte von etwa fünf Minuten, langsam gesprochen, geschätzt 115 Wörter je Minute */
export const plan = minuten => ({ minuten, abschnitte: Math.max(1, Math.round(minuten / 5)), woerter: minuten * 115 });
/** Leere Liste heißt: klingt wie vereinbart. Sonst Gründe, mit denen die App die KI einmal neu fragen kann. */
export function pruefe(t, modus) {
  const m = MODI[modus], s = saetze(t), w = x => x.split(/\s+/).filter(Boolean).length, fragen = s.filter(x => /\?/.test(x)).length; if (!String(t).trim()) return ['leer'];
  return [[/^\s*([-*•#]|\d+[.)])\s|\*\*|\|/m.test(t), 'Liste oder Formatierung'], [modus !== 'podcast' && fragen > 1, 'mehr als eine Frage'], [modus === 'podcast' && fragen > 0, 'Frage im Podcast'], [s.some(x => w(x) > 28), 'zu langer Satz'], [w(t) > m.woerter * 1.3, 'zu lang'], [/^(gute|tolle|spannende|super|schöne|interessante) frage/i.test(String(t).trim()), 'lobt die Frage'], [/\b(genial|brillant|großartig|du hast völlig recht|kluger gedanke|toll beobachtet)/i.test(t), 'schmeichelt']].filter(x => x[0]).map(x => x[1]);
}
