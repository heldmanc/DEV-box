// Monatsraster für Kalenderansichten, rein und ohne Browser. Monat als „JJJJ-MM“, Tage als „JJJJ-MM-TT“, Montag zuerst.
const pad = n => String(n).padStart(2, '0');
const teile = m => m.split('-').map(Number);

export function monat(m) {
  const [j, mo] = teile(m), erster = new Date(j, mo - 1, 1), tage = new Date(j, mo, 0).getDate();
  const felder = [...Array((erster.getDay() + 6) % 7).fill(null), ...Array.from({ length: tage }, (_, i) => `${m}-${pad(i + 1)}`)];
  while (felder.length % 7) felder.push(null);
  return { titel: erster.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }), wochen: Array.from({ length: felder.length / 7 }, (_, i) => felder.slice(i * 7, i * 7 + 7)) };
}
/** Monat um n weiter oder zurück */
export function schiebe(m, n) { const [j, mo] = teile(m), d = new Date(j, mo - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
