// Baustein „wiederholen“ (DEV-box/bausteine/wiederholen): verteilte Abfrage in kurzen Sitzungen.
// Abstände: FSRS aus ts-fsrs 5.4.2 (MIT, siehe vendor/LICENSE). Hier steht nur, was FSRS nicht regelt: Sitzung, Verständnisstufe, Selbsteinschätzung.
import { createEmptyCard, fsrs, generatorParameters, Rating } from './vendor/ts-fsrs.mjs';
const NOTE = { weg: Rating.Again, schwer: Rating.Hard, gut: Rating.Good, leicht: Rating.Easy }, TAG = 864e5;
const gewusst = e => e.note !== 'weg';

/** festgehalten → erklärt (einmal frei erklärt) → sitzt (danach zweimal mit mindestens sieben Tagen Abstand gewusst). Vergessen stuft zurück. */
export function stufe(l) {
  const log = l?.log || []; if (!log.length || !gewusst(log.at(-1))) return 'festgehalten';
  const seit = log.slice(log.findLastIndex(e => !gewusst(e)) + 1);
  return seit.filter((e, i) => i && Date.parse(e.wann) - Date.parse(seit[i - 1].wann) >= 7 * TAG).length > 1 ? 'sitzt' : 'erklärt';
}
/** Wie oft stimmte „Ich bin sicher“? null, solange es weniger als 10 Antworten sind */
export function einschaetzung(karten) { const s = karten.flatMap(k => k.lernen?.log || []).filter(e => e.sicher === true); return s.length < 10 ? null : { sicher: s.length, gewusst: s.filter(gewusst).length }; }

/** Vorsatz je Thema. behalten: Anteil, der beim nächsten Mal noch da sein soll. hoechstens: Tage bis zur nächsten Abfrage, sonst wächst der Abstand auf Jahre. „sammeln“ fragt nie von selbst. Die Werte sind unsere Festlegung. */
export const ZIELE = { sammeln: { name: 'erstmal kennenlernen', behalten: 0.85, hoechstens: 365 }, erklaeren: { name: 'erklären können', behalten: 0.85, hoechstens: 365 }, sitzen: { name: 'soll sitzen', behalten: 0.9, hoechstens: 365 } };
/** Alle Karten unter einem Thema, über das Feld oben */
export function imThema(karten, id) { const drin = new Set([id]); for (let n = 0; n !== drin.size;) { n = drin.size; for (const k of karten) if (k.oben && drin.has(k.oben)) drin.add(k.id); } return karten.filter(k => k.id !== id && drin.has(k.id)); }
/** Art der Abfrage. Eine Frage kommt nur, wenn die Karte etwas zum Vergleichen hat. */
export const FRAGEN = { erklaeren: 'Erklär es in deinen Worten, ohne nachzusehen.', beispiel: 'Nenn ein eigenes Beispiel dafür.', einwand: 'Was spricht dagegen?', verbinden: 'Womit hängt das zusammen, und warum?' };
export function frageNach(k, wunsch = 'wechselnd') {
  const geht = { erklaeren: true, beispiel: true, einwand: !!k.einwand, verbinden: !!k.links?.length }, n = k.lernen?.log.length || 0, runde = ['beispiel', 'einwand', 'verbinden', 'erklaeren'];
  const art = wunsch !== 'wechselnd' ? (geht[wunsch] ? wunsch : 'erklaeren') : stufe(k.lernen) === 'festgehalten' ? 'erklaeren' : geht[runde[(n - 1) % 4]] ? runde[(n - 1) % 4] : 'erklaeren';
  return { art, text: FRAGEN[art] };
}

/** streuen: Termine leicht verteilen */
export function createWiederholen({ streuen = true } = {}) {
  const plaene = new Map(), plan = (behalten, maxTage) => { const s = behalten + '/' + maxTage; if (!plaene.has(s)) plaene.set(s, fsrs(generatorParameters({ request_retention: behalten, maximum_interval: maxTage, enable_fuzz: streuen, enable_short_term: false }))); return plaene.get(s); };
  const f = plan(0.9, 36500);
  const aus = s => ({ ...s, due: new Date(s.due), ...(s.last_review && { last_review: new Date(s.last_review) }) });
  const erinnerung = (l, jetzt = Date.now()) => l ? f.get_retrievability(aus(l.stand), new Date(jetzt), false) : 0;
  return {
    erinnerung,
    /** l: bisheriger Stand oder null · note: weg | schwer | gut | leicht · sicher: Einschätzung vor dem Aufdecken · ziel: Vorsatz · maxTage: spätestens nach so vielen Tagen */
    bewerte(l, note, { jetzt = Date.now(), sicher, ziel = 'sitzen', maxTage, art } = {}) {
      if (!ZIELE[ziel]) throw new Error('Unbekannter Vorsatz.'); const grenze = maxTage ?? ZIELE[ziel].hoechstens; if (!(grenze >= 1)) throw new Error('Unbekannter Zeitraum.');
      if (!NOTE[note]) throw new Error('Unbekannte Bewertung.'); const wann = new Date(jetzt);
      const stand = plan(ZIELE[ziel].behalten, grenze).next(l ? aus(l.stand) : createEmptyCard(wann), wann, NOTE[note]).card;
      if (stand.due - wann > grenze * TAG) stand.due = new Date(+wann + grenze * TAG); // FSRS rundet knapp über die Grenze
      return JSON.parse(JSON.stringify({ stand, faellig: stand.due, log: [...(l?.log || []), { wann, note, ...(typeof sicher === 'boolean' && { sicher }), ...(art && { art }) }] }));
    },
    /** Fällige zuerst, die wackligsten vorn. Neue Karten nur, wenn nichts liegen bleibt. ziel: Vorsatz je Karte. aufWunsch: fragt alle übergebenen Karten, auch vor der Zeit. */
    sitzung(karten, { minuten = 15, sekunden = 90, neue = 5, jetzt = Date.now(), ziel = () => 'sitzen', aufWunsch = false } = {}) {
      const platz = Math.max(1, Math.floor(minuten * 60 / sekunden)), da = aufWunsch ? karten : karten.filter(k => k.ueben && ziel(k) !== 'sammeln');
      const alt = da.filter(k => k.lernen && Date.parse(k.lernen.faellig) <= jetzt).sort((a, b) => erinnerung(a.lernen, jetzt) - erinnerung(b.lernen, jetzt)), frisch = da.filter(k => !k.lernen);
      const wahl = [...alt.slice(0, platz), ...frisch.slice(0, Math.min(neue, Math.max(0, platz - alt.length)))], offen = alt.length + frisch.length - wahl.length;
      if (aufWunsch) wahl.push(...da.filter(k => k.lernen && !alt.includes(k)).sort((a, b) => erinnerung(a.lernen, jetzt) - erinnerung(b.lernen, jetzt)).slice(0, platz - wahl.length));
      return { karten: wahl, spaeter: offen };
    }
  };
}
