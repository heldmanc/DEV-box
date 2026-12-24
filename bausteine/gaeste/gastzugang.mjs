// Baustein „gaeste“: eigener Zugang für Gäste, getrennt vom eigenen. Jede Person bekommt einen Code, jedes Gerät einen Schlüssel.
// Gespeichert werden nur Prüfsummen. Was ein Gast sehen darf, entscheidet die App (siehe dort „Sicht“).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createGeraete } from '../geraete/geraete.mjs';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', TAGE = 7;
const norm = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const hash = s => crypto.createHash('sha256').update(s).digest('hex');

export function createGaeste({ dir, now = Date.now }) {
  const datei = path.join(dir, 'gaeste.json'), geraete = createGeraete({ datei: path.join(dir, 'gaeste-geraete.json'), uebergang: 0, now });
  let s = fs.existsSync(datei) ? JSON.parse(fs.readFileSync(datei, 'utf8')) : { codes: {}, geraete: {} };   // codes: Person → { hash, bis }, geraete: Gerät → Person
  const sichere = neu => { const tmp = datei + '.neu'; fs.writeFileSync(tmp, JSON.stringify(neu), { mode: 0o600 }); fs.renameSync(tmp, datei); s = neu; };
  const beenden = person => {
    Object.keys(s.geraete).filter(id => s.geraete[id] === person).forEach(id => geraete.abmelden(id));
    const { [person]: _, ...codes } = s.codes; sichere({ codes, geraete: Object.fromEntries(Object.entries(s.geraete).filter(([, p]) => p !== person)) });
  };
  return {
    /** Neuer Code, nur hier einmal lesbar. Der alte gilt nicht mehr, angemeldete Geräte bleiben */
    code(person) { const c = Array.from({ length: 12 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join(''); sichere({ ...s, codes: { ...s.codes, [person]: { hash: hash(c), bis: now() + TAGE * 864e5 } } }); return c.replace(/(.{4})(?=.)/g, '$1-'); },
    /** → Schlüssel fürs Cookie oder null */
    anmelden(code, ua) {
      const h = hash(norm(code)), person = Object.keys(s.codes).find(p => s.codes[p].hash === h && now() < s.codes[p].bis); if (!person) return null;
      const g = geraete.neu(ua); sichere({ ...s, geraete: { ...s.geraete, [g.geraet.id]: person } }); return g.schluessel;
    },
    finde(schluessel) { const g = geraete.finde(schluessel), person = g && s.geraete[g.id]; return person ? { id: g.id, person } : null; },
    abmelden(id) { geraete.abmelden(id); const { [id]: _, ...rest } = s.geraete; sichere({ ...s, geraete: rest }); },
    beenden,
    /** Wer nicht mehr unter Personen steht, verliert den Zugang endgültig */
    abgleich(personen) { [...new Set([...Object.keys(s.codes), ...Object.values(s.geraete)])].filter(p => !personen.includes(p)).forEach(beenden); },
    stand: person => ({ codeBis: s.codes[person]?.bis > now() ? s.codes[person].bis : null, geraete: geraete.liste().filter(g => s.geraete[g.id] === person).map(({ name, zuletzt }) => ({ name, zuletzt })) })
  };
}
