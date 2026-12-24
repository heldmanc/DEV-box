// Baustein „verlauf“ (DEV-box/bausteine/verlauf): Eintrag und Geschichte einer Karte, eines Tickets oder einer Entscheidung.
// Reine Funktionen für Browser und Server: Sie geben immer eine neue Karte zurück. Der Verlauf wird nur ergänzt.
export const ARTEN = ['ergänzt', 'widerspricht', 'wendet an', 'kommt vor in', 'begründet'];
export const NOTIZ_MAX = 280; // kurze Notiz statt ganzer Gespräche
const FEST = ['id', 'verlauf', 'links', 'lernen'];
const jetzt = o => o?.wann || new Date().toISOString();
const kurz = (t, was) => { const s = String(t ?? '').trim(); if (!s) throw new Error(was === 'grund' ? 'Ohne Grund wird nichts geändert.' : 'Die Notiz ist leer.'); return s; };
const dazu = (k, eintrag, neueFelder = {}) => ({ ...k, ...neueFelder, verlauf: [...(k.verlauf || []), eintrag] });

export const neu = (karte, { text = '', ...o } = {}) => ({ links: [], ...karte, verlauf: [{ wann: jetzt(o), art: 'erstellt', ...(text && { text }) }] });

/** Etwas kam auf, der Inhalt bleibt. art: notiz | gespräch */
export function merke(k, art, text, o) {
  if (!['notiz', 'gespräch'].includes(art)) throw new Error('Unbekannte Art der Notiz.');
  const s = kurz(text); if (s.length > NOTIZ_MAX) throw new Error(`Bitte kurz fassen, höchstens ${NOTIZ_MAX} Zeichen.`);
  return dazu(k, { wann: jetzt(o), art, text: s });
}
/** Inhalt ändern. felder: { titel, text, … }, undefined entfernt ein Feld */
export function aendere(k, felder, grund, o) { return wechsel(k, felder, kurz(grund, 'grund'), 'geändert', o); }
function wechsel(k, felder, grund, art, o) {
  const anders = Object.keys(felder).filter(f => !FEST.includes(f) && k[f] !== felder[f]); if (!anders.length) return k;
  const vorher = Object.fromEntries(anders.filter(f => k[f] !== undefined).map(f => [f, k[f]]));
  const n = dazu(k, { wann: jetzt(o), art, felder: anders, grund, vorher }, Object.fromEntries(anders.map(f => [f, felder[f]])));
  for (const f of anders) if (n[f] === undefined) delete n[f];
  return n;
}
/** Alle Fassungen, älteste zuerst, die letzte ist der aktuelle Stand */
export function fassungen(k) {
  const { verlauf = [], ...stand } = k, inhalt = Object.fromEntries(Object.entries(stand).filter(([f]) => !FEST.includes(f))), r = [inhalt];
  for (const v of [...verlauf].reverse()) if (v.vorher) { const f = { ...r[0] }; for (const x of v.felder) if (x in v.vorher) f[x] = v.vorher[x]; else delete f[x]; r.unshift(f); }
  return r;
}
export function zurueck(k, index, grund, o) {
  const alle = fassungen(k), ziel = alle[index]; if (!ziel) throw new Error('Diese Fassung gibt es nicht.');
  const weg = Object.fromEntries(Object.keys(alle.at(-1)).filter(f => !(f in ziel)).map(f => [f, undefined]));
  return wechsel(k, { ...weg, ...ziel }, kurz(grund, 'grund'), 'zurückgeholt', o);
}
/** Querverweis mit Art und Begründung */
export function verbinde(k, ziel, art, grund, o) {
  if (ziel === k.id) throw new Error('Eine Karte kann nicht auf sich selbst verweisen.'); if (!ARTEN.includes(art)) throw new Error('Unbekannte Art der Verbindung.');
  if ((k.links || []).some(l => l[0] === ziel && l[1] === art)) throw new Error('Diese Verbindung gibt es schon.');
  return dazu(k, { wann: jetzt(o), art: 'verbunden', ziel, text: art, grund: kurz(grund, 'grund') }, { links: [...(k.links || []), [ziel, art]] });
}
/** Entscheidung ersetzen: gibt [alte, neue] zurück, die alte bleibt lesbar */
export function ersetze(k, felder, grund, o) {
  if (k.status === 'ersetzt') throw new Error('Diese Entscheidung ist schon ersetzt.'); const g = kurz(grund, 'grund'), { verlauf, ersetztDurch, ...rest } = k;
  const n = { ...rest, status: 'gilt', ...felder, ersetzt: k.id, verlauf: [{ wann: jetzt(o), art: 'erstellt', text: `Ersetzt „${k.titel}“`, grund: g }] };
  return [dazu(k, { wann: jetzt(o), art: 'ersetzt', ziel: n.id, grund: g }, { status: 'ersetzt', ersetztDurch: n.id }), n];
}
export function daten(k) {
  const l = (...a) => (k.verlauf || []).filter(v => a.includes(v.art)).at(-1)?.wann || null;
  return { erstellt: k.verlauf?.[0]?.wann || null, geaendert: l('geändert', 'zurückgeholt'), gespraech: l('gespräch', 'notiz') };
}
