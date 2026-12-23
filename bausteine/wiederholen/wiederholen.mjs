// Baustein „wiederholen“ (DEV-box/bausteine/wiederholen): verteilte Abfrage in kurzen Sitzungen.
// Abstände: FSRS aus ts-fsrs 5.4.2 (MIT, siehe vendor/LICENSE). Hier steht nur, was FSRS nicht regelt: Sitzung, Verständnisstufe, Selbsteinschätzung.
import { createEmptyCard, fsrs, generatorParameters, Rating } from './vendor/ts-fsrs.mjs';
const NOTE = { weg: Rating.Again, schwer: Rating.Hard, gut: Rating.Good, leicht: Rating.Easy }, TAG = 864e5;
const gewusst = e => e.note !== 'weg';

/** festgehalten → erklärt (einmal frei erklärt) → sitzt (nach mindestens sieben Tagen Abstand wieder frei erklärt). Vergessen stuft zurück. */
export function stufe(l) {
  const log = l?.log || []; if (!log.length || !gewusst(log.at(-1))) return 'festgehalten';
  const seit = log.slice(log.findLastIndex(e => !gewusst(e)) + 1);
  return seit.some((e, i) => i && Date.parse(e.wann) - Date.parse(seit[i - 1].wann) >= 7 * TAG) ? 'sitzt' : 'erklärt';
}
/** Wie oft stimmte „Ich bin sicher“? null, solange es weniger als 10 Antworten sind */
export function einschaetzung(karten) { const s = karten.flatMap(k => k.lernen?.log || []).filter(e => e.sicher === true); return s.length < 10 ? null : { sicher: s.length, gewusst: s.filter(gewusst).length }; }

/** behalten: Anteil, der beim nächsten Mal noch da sein soll · streuen: Termine leicht verteilen */
export function createWiederholen({ behalten = 0.9, streuen = true } = {}) {
  const f = fsrs(generatorParameters({ request_retention: behalten, enable_fuzz: streuen, enable_short_term: false }));
  const aus = s => ({ ...s, due: new Date(s.due), ...(s.last_review && { last_review: new Date(s.last_review) }) });
  const erinnerung = (l, jetzt = Date.now()) => l ? f.get_retrievability(aus(l.stand), new Date(jetzt), false) : 0;
  return {
    erinnerung,
    /** l: bisheriger Stand oder null · note: weg | schwer | gut | leicht · sicher: Einschätzung vor dem Aufdecken */
    bewerte(l, note, { jetzt = Date.now(), sicher } = {}) {
      if (!NOTE[note]) throw new Error('Unbekannte Bewertung.'); const wann = new Date(jetzt);
      const stand = f.next(l ? aus(l.stand) : createEmptyCard(wann), wann, NOTE[note]).card;
      return JSON.parse(JSON.stringify({ stand, faellig: stand.due, log: [...(l?.log || []), { wann, note, ...(typeof sicher === 'boolean' && { sicher }) }] }));
    },
    /** Fällige zuerst, die wackligsten vorn. Neue Karten nur, wenn nichts liegen bleibt. */
    sitzung(karten, { minuten = 15, sekunden = 90, neue = 5, jetzt = Date.now() } = {}) {
      const platz = Math.max(1, Math.floor(minuten * 60 / sekunden)), da = karten.filter(k => k.ueben);
      const alt = da.filter(k => k.lernen && Date.parse(k.lernen.faellig) <= jetzt).sort((a, b) => erinnerung(a.lernen, jetzt) - erinnerung(b.lernen, jetzt)), frisch = da.filter(k => !k.lernen);
      const wahl = [...alt.slice(0, platz), ...frisch.slice(0, Math.min(neue, Math.max(0, platz - alt.length)))];
      return { karten: wahl, spaeter: alt.length + frisch.length - wahl.length };
    }
  };
}
