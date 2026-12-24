// Baustein „geraete“: Jedes mit Code angemeldete Gerät bekommt einen eigenen Schlüssel und lässt sich einzeln sperren.
// Gespeichert werden nur Prüfsummen der Schlüssel. Dazu: Bremse und Warnung bei falschen Codes.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, openSync, readFileSync, renameSync, writeSync } from 'node:fs';

const TAG = 864e5, hash = s => createHash('sha256').update(String(s)).digest('hex');
const gleich = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Verständlicher Name aus der Browser-Kennung */
export function geraeteName(ua = '') {
  const art = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android-Handy' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows-PC' : 'Gerät';
  return art;
}

/** datei: Ort der Liste (0600). uebergang: so viele Tage gelten alte, gemeinsame Anmeldungen noch weiter */
export function createGeraete({ datei, uebergang = 30, now = Date.now }) {
  let s = existsSync(datei) ? JSON.parse(readFileSync(datei, 'utf8')) : null;
  function sichere(neu) {
    const tmp = datei + '.neu', f = openSync(tmp, 'w', 0o600);
    try { writeSync(f, JSON.stringify(neu)); fsyncSync(f); } finally { closeSync(f); }
    renameSync(tmp, datei); s = neu;
  }
  if (!s) sichere({ altBis: now() + uebergang * TAG, geraete: [] });
  const zeige = ({ hash: _, push: __, ...g }) => g;
  return {
    /** → { schluessel, geraet }; der Schlüssel gehört in ein HttpOnly-Cookie und wird sonst nirgends gezeigt */
    neu(ua) {
      const schluessel = randomBytes(32).toString('base64url'), g = { id: randomBytes(4).toString('hex'), name: geraeteName(ua), seit: now(), zuletzt: now(), hash: hash(schluessel) };
      sichere({ ...s, geraete: [...s.geraete, g] });
      return { schluessel, geraet: zeige(g) };
    },
    finde(schluessel) {
      if (!/^[\w-]{43}$/.test(schluessel || '')) return null;
      const h = hash(schluessel), g = s.geraete.find(x => gleich(x.hash, h));
      if (!g) return null;
      if (now() - g.zuletzt > 36e5) sichere({ ...s, geraete: s.geraete.map(x => x === g ? { ...x, zuletzt: now() } : x) });
      return zeige(g);
    },
    liste: () => s.geraete.map(zeige).sort((a, b) => b.zuletzt - a.zuletzt),
    /** Sperrt ein Gerät und beendet den Übergang. Antwort: Adresse seiner Benachrichtigungen oder '', bei unbekannter id null */
    sperre(id) {
      const g = s.geraete.find(x => x.id === id);
      if (!g) return null;
      sichere({ altBis: 0, geraete: s.geraete.filter(x => x !== g) });
      return g.push || '';
    },
    /** Das Gerät meldet sich selbst ab: nur sein Schlüssel fällt weg, alle anderen bleiben angemeldet */
    abmelden(id) { if (s.geraete.some(x => x.id === id)) sichere({ ...s, geraete: s.geraete.filter(x => x.id !== id) }); },
    merkePush(id, push) { if (s.geraete.some(x => x.id === id && x.push !== push)) sichere({ ...s, geraete: s.geraete.map(x => x.id === id ? { ...x, push } : x) }); },
    altGilt: () => now() < s.altBis
  };
}

/** Höchstens max falsche Codes je Fenster; ab warnAb einmal je Stunde warne(anzahl) */
export function createVersuche({ max = 10, warnAb = 5, minuten = 10, warne = () => {}, now = Date.now } = {}) {
  let zeiten = [], gewarnt = -Infinity;
  const frisch = () => (zeiten = zeiten.filter(t => now() - t < minuten * 6e4));
  return {
    gesperrt: () => frisch().length >= max,
    falsch() { frisch().push(now()); if (zeiten.length >= warnAb && now() - gewarnt > 36e5) { gewarnt = now(); warne(zeiten.length); } }
  };
}
