// Baustein „routinen“ aus DEV-box (bausteine/routinen): Gewohnheiten und Challenges, rein und ohne Browser.
// Eine Karte je Routine oder Challenge; die Angaben stehen als Text im Kartenfeld `daten`:
//   {"routine":{"proWoche":7,"tage":["2026-12-24"]}}   {"challenge":{"dauer":30,"start":"2026-12-20","tage":[]}}
const DATUM = /^\d{4}-\d\d-\d\d$/;
const tagZahl = d => Math.round(Date.parse(d + 'T00:00:00Z') / 864e5);
const vorTagen = (d, n) => new Date((tagZahl(d) - n) * 864e5).toISOString().slice(0, 10);
const sortiert = l => [...new Set((l || []).filter(d => DATUM.test(d)))].sort();
const zahl = (v, max, sonst) => Number.isInteger(v) && v >= 1 && v <= max ? v : sonst;
const liste = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a.at(-1);

/** { art: 'routine', proWoche, tage } | { art: 'challenge', dauer, start, tage } | null */
export function lies(c) {
  try {
    const { routine: r, challenge: h } = JSON.parse(c.daten);
    if (r) return { art: 'routine', proWoche: zahl(r.proWoche, 7, 7), tage: sortiert(r.tage) };
    if (h && DATUM.test(h.start)) return { art: 'challenge', dauer: zahl(h.dauer, 3650, 30), start: h.start, tage: sortiert(h.tage) };
  } catch {}
  return null;
}
const schreib = ({ art, ...d }) => JSON.stringify({ [art]: d });
export const alle = (cards, art) => Object.keys(cards).filter(id => lies(cards[id])?.art === art).sort((a, b) => cards[a].title.localeCompare(cards[b].title, 'de'));

/** Neue Karte für eine Routine oder Challenge */
export function neu(art, name, { proWoche = 7, dauer = 30, start, text = '', tage = [], jetzt }) {
  const d = art === 'challenge' ? { art, dauer: zahl(dauer, 3650, 30), start, tage: sortiert(tage) } : { art: 'routine', proWoche: zahl(proWoche, 7, 7), tage: sortiert(tage) };
  const titel = String(name).trim().replace(/^./, x => x.toUpperCase());
  return { title: titel, text, topics: [], links: [], area: 'routinen', step: '', due: '', done: '', daten: schreib(d), created: jetzt, updated: jetzt };
}
export function haken(c, tag, an, jetzt) {
  const d = lies(c); d.tage = sortiert(an ? [...d.tage, tag] : d.tage.filter(x => x !== tag));
  return { ...c, daten: schreib(d), updated: jetzt };
}

/** Die letzten sieben Tage, der älteste zuerst */
export const woche = (d, heute) => Array.from({ length: 7 }, (_, i) => { const tag = vorTagen(heute, 6 - i); return { tag, an: d.tage.includes(tag) }; });
/** Wie oft in der laufenden Kalenderwoche (ab Montag) */
export function dieseWoche(d, heute) { const mo = vorTagen(heute, (new Date(heute + 'T00:00:00Z').getUTCDay() + 6) % 7); return d.tage.filter(t => t >= mo && t <= heute).length; }
export const heuteDran = (cards, heute) => alle(cards, 'routine').filter(id => { const d = lies(cards[id]); return !d.tage.includes(heute) && dieseWoche(d, heute) < d.proWoche; });
/** Fortschritt einer Challenge */
export function stand(d, heute) {
  const n = tagZahl(heute) - tagZahl(d.start) + 1, geschafft = d.tage.filter(t => { const i = tagZahl(t) - tagZahl(d.start); return i >= 0 && i < d.dauer; }).length;
  return { tag: Math.max(0, Math.min(n, d.dauer)), dauer: d.dauer, geschafft, vorbei: n > d.dauer, beginnt: n < 1 };
}
export function sageRoutinen(cards, heute) {
  if (!alle(cards, 'routine').length) return 'Du hast noch keine Routinen. Sag zum Beispiel: Neue Routine Meditieren.';
  const dran = heuteDran(cards, heute).map(id => cards[id].title);
  return dran.length ? `Heute dran: ${liste(dran)}.` : 'Heute ist alles erledigt.';
}
export function sageChallenges(cards, heute) {
  const out = alle(cards, 'challenge').flatMap(id => { const d = lies(cards[id]), s = stand(d, heute); return s.vorbei ? [] : [s.beginnt ? `${cards[id].title} beginnt noch.` : `${cards[id].title}: Tag ${s.tag} von ${s.dauer}, ${s.geschafft} geschafft, heute ${d.tage.includes(heute) ? 'erledigt' : 'noch offen'}.`]; });
  return out.join(' ') || 'Gerade läuft keine Challenge. Sag zum Beispiel: Neue Challenge ohne Zucker, 30 Tage.';
}

// ---------- Übernahme aus der Sicherung des Journals (AES-GCM, Schlüssel per PBKDF2) ----------
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
/** Entschlüsselt nur im Gerät und gibt ausschließlich Routinen und Challenges zurück */
export async function ausSicherung(text, passwort, subtle = globalThis.crypto.subtle) {
  let b; try { b = JSON.parse(text); } catch {}
  if (b?.format !== 'bullet-journal-backup' || !b.state) throw new Error('Das ist keine Sicherung aus dem Journal.');
  const roh = await subtle.importKey('raw', new TextEncoder().encode(passwort), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits({ name: 'PBKDF2', salt: bytes(b.salt), iterations: b.iter || 400000, hash: 'SHA-256' }, roh, 256);
  const key = await subtle.importKey('raw', bits, { name: 'AES-GCM' }, false, ['decrypt']);
  let s; try { s = JSON.parse(new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv: bytes(b.state.iv) }, key, bytes(b.state.ct)))); } catch { throw new Error('Das Passwort passt nicht zu dieser Sicherung.'); }
  const tage = o => sortiert(Object.keys(o || {}).filter(k => o[k]));
  return {
    routinen: (s.routines || []).map(r => ({ id: String(r.id), name: String(r.name || ''), proWoche: Number(r.target), tage: tage(s.checks?.[r.id]) })),
    challenges: (s.challenges || []).map(c => ({ id: String(c.id), name: String(c.name || ''), dauer: Number(c.days), start: c.start, text: String(c.why || ''), tage: tage(c.done) }))
  };
}
/** { id: Karte } nur für Neues oder Ergänztes. Vorhandene Karten behalten ihren Namen, Häkchen kommen dazu. */
export function uebernehmen(cards, funde, jetzt) {
  const out = {};
  for (const [art, l] of [['routine', funde.routinen], ['challenge', funde.challenges]]) for (const f of l) {
    const id = 'journal-' + f.id.replace(/[^\w-]/g, '').slice(0, 50), alt = cards[id];
    if (!alt) { if (f.name.trim() && (art === 'routine' || DATUM.test(f.start))) out[id] = neu(art, f.name, { ...f, jetzt }); continue; }
    const d = lies(alt); if (!d) continue;
    const zusammen = sortiert([...d.tage, ...f.tage]);
    if (zusammen.length > d.tage.length) out[id] = { ...alt, daten: schreib({ ...d, tage: zusammen }), updated: jetzt };
  }
  return out;
}
