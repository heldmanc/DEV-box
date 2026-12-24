// Aussprache für die Stimme: Abkürzungen, Jahreszahlen und Fremdwörter so schreiben, dass sie auf Deutsch richtig klingen.
const KURZ = [[/\bz\. ?B\./g, 'zum Beispiel'], [/\bd\. ?h\./g, 'das heißt'], [/\bu\. ?a\./g, 'unter anderem'], [/\bbzw\./g, 'beziehungsweise'], [/\bca\./g, 'etwa'], [/\busw\./g, 'und so weiter'], [/\bvgl\./gi, 'vergleiche'], [/\bJh\./g, 'Jahrhundert'], [/\bNr\. ?(?=\d)/g, 'Nummer '], [/\bS\. ?(?=\d)/g, 'Seite '], [/(\d) ?%/g, '$1 Prozent'], [/(\d) ?€/g, '$1 Euro'], [/ & /g, ' und ']];
// Klingt auf Deutsch gelesen falsch. Schlüssel klein geschrieben, Mehrzahl-s wird angehängt.
export const FREMD = { jazz: 'Dschäss', bebop: 'Bihbopp', voicing: 'Woissing', tone: 'Tohn', change: 'Tschäindsch', groove: 'Gruhw', sound: 'Saund', timing: 'Taiming', podcast: 'Pottkahst', backdoor: 'Bäckdohr', turnaround: 'Törneraund', comping: 'Kompping', coltrane: 'Koltrejn', charlie: 'Tscharlie', miles: 'Mails', davis: 'Dejwis', product: 'Proddakt', owner: 'Ohner', management: 'Mänätschment', cash: 'Käsch', etf: 'E T F', app: 'Äpp', autopoiesis: 'Autopeu-ehsis', autopoietisch: 'autopeu-ehtisch' };
export function lesbar(text) {
  let t = String(text).normalize('NFC').replace(/\[\d+(?:\s*,\s*\d+)*\]/g, '').replace(/[*_#`|]+/g, ' '); for (const [a, b] of KURZ) t = t.replace(a, b);
  t = t.replace(/\b1([1-9])(\d\d)(?=er\b|\b)(?!\d|[.,]\d| ?(?:Euro|Karten|Seiten|Wörter|Stück|Prozent|Meter|Gramm))/g, (_, h, r) => `1${h} hundert${r === '00' ? '' : ' ' + Number(r)}`);
  return t.replace(/\p{L}+/gu, w => { const k = w.toLowerCase(); return FREMD[k] || (/s$/.test(k) && FREMD[k.slice(0, -1)] && FREMD[k.slice(0, -1)] + 's') || w; }).replace(/\s+/g, ' ').trim();
}
const ZEICHEN = /(\s*[;:,.!?…—–"“”„()]+\s*|\s+-\s+)/;
/** Text → Lautschrift. sprecher(teile) übersetzt mehrere Textstücke auf einmal (espeak-ng, Deutsch). */
export async function laute(text, sprecher) {
  const teile = lesbar(text).split(ZEICHEN), worte = teile.filter((t, i) => i % 2 === 0 && /[\p{L}\d]/u.test(t)); if (!worte.length) return '';
  let roh = await sprecher(worte.map(w => w.trim())); if (roh.length !== worte.length) { roh = []; for (const w of worte) roh.push((await sprecher([w.trim()])).join(' ')); } // manchmal teilt espeak ein Stück selbst auf
  if (roh.some(r => !r)) throw new Error('Aussprache unvollständig');
  let i = 0; return teile.map((t, j) => {
    if (j % 2) return /[()"“”„]/.test(t) ? (/[.!?;:,]/.exec(t)?.[0] || ',') + ' ' : t.replace(/[–-]/g, '—');
    if (!/[\p{L}\d]/u.test(t)) return ''; let l = roh[i++].trim().replace(/\([a-z-]+\)/g, '').replaceAll('??', 'ʊɐ');
    if (/\bcodes?\b/i.test(t)) l = l.replace(/kˈoːt(s?)(?=\s|$)/g, 'kˈoːd$1'); return l; // sonst klingt „Code“ wie ein ganz anderes Wort
  }).join('').replace(/\s+/g, ' ').trim();
}
