// Baustein „verbindungen“ (DEV-box/bausteine/verbindungen): Querverweise über die Wörter in ihrem Warum finden.
// Reine Wortsuche mit gemeinsamen Wortanfängen. Bedeutungssuche (andere Wörter, gleicher Sinn) gehört in die App.
import { ARTEN } from '../verlauf/verlauf.mjs';
const STOPP = new Set('aber alle alles als also andere auch auf aus bei beide beiden beim bin bis dann das dass dem den denen der des die dies diese dinge doch durch ein eine einem einen einer eines etwas für ganz gibt gleiche haben hat hier ich ihr ihre immer ist kann karte karten man mehr mein meine mit nach nicht noch nur oder schon sein sich sie sind suche such suchen finde über und uns verbindung verbindungen verbunden vom von war warum was welche welcher welches wenn wer wie wird wo zeig zum zur zusammen'.split(' '));
export const woerter = t => [...new Set((String(t).toLowerCase().match(/[a-zäöüß]{3,}/g) || []).filter(w => !STOPP.has(w)))];
// „wahrscheinlicher“, „Wahrscheinlichkeit“ und „wahrscheinlich“ treffen sich, „Team“ und „teamfähig“ auch
const gleich = (a, b) => { const n = Math.min(a.length, b.length); if (n < 4) return a === b; let i = 0; while (i < n && a[i] === b[i]) i++; return i >= Math.max(4, Math.ceil(n * 0.75)); };
const treffer = (q, text) => { const t = woerter(text); return q.filter(w => t.some(x => gleich(w, x))); };

export function alleVerbindungen(karten) {
  const nach = new Map(karten.map(k => [k.id, k]));
  return karten.flatMap(k => (k.links || []).filter(l => nach.has(l[0])).map(([z, art, grund]) => { const v = (k.verlauf || []).find(x => x.art === 'verbunden' && x.ziel === z && x.text === art); return { von: k.id, nach: z, art, grund: v?.grund || grund || '', wann: v?.wann || null, vonTitel: k.titel, nachTitel: nach.get(z).titel }; }));
}
/** frage: Stichwörter oder ganzer Satz · art: nur diese Art · sichtbar: beide Karten müssen erlaubt sein */
export function sucheVerbindungen(karten, frage, { art, sichtbar = () => true } = {}) {
  const alle = woerter(frage), stamm = a => a.split(' ')[0], genannt = art || ARTEN.find(a => alle.some(w => w === stamm(a) && a !== 'kommt vor in' && a !== 'wendet an')), q = alle.filter(w => !genannt || w !== stamm(genannt));
  if (!q.length && !genannt) return [];
  return alleVerbindungen(karten.filter(sichtbar)).filter(v => !genannt || v.art === genannt).map(v => { const g = treffer(q, v.grund), t = treffer(q, v.vonTitel + ' ' + v.nachTitel); return { ...v, woerter: [...new Set([...g, ...t])], punkte: g.length * 3 + t.length }; })
    .filter(v => !q.length || v.punkte).sort((a, b) => b.punkte - a.punkte || String(b.wann).localeCompare(String(a.wann)));
}
