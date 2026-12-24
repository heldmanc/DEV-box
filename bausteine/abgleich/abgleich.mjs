// Baustein „abgleich“: kleine Daten einer App auf allen Geräten gleich halten, auch wenn der Mac gerade nicht erreichbar ist.
// const a = createAbgleich({ app: 'rezepte', speicher: localStorage }); a.setze('k', wert); a.alle('praefix:'); a.onChange = zeichne; await a.gleiche();
// Jeder Eintrag zählt einzeln, bei Gleichzeitigkeit gilt die letzte Änderung. Darum viele kleine Schlüssel statt eines großen.
export function createAbgleich({ app, speicher, holen = (u, o) => fetch(u, o), log = () => {} }) {
  const ort = app + '.abgleich'; let d = { rev: 0, werte: {}, offen: {} }, laeuft = null, nochmal = false;
  try { d = { ...d, ...JSON.parse(speicher.getItem(ort) || '{}') }; } catch (e) { log(e); }
  const merke = () => { try { speicher.setItem(ort, JSON.stringify(d)); } catch (e) { log(e); } };
  const a = { onChange() {}, stand: 'neu', fehler: '',
    alle: p => Object.fromEntries(Object.entries(d.werte).filter(([k]) => k.startsWith(p)).map(([k, v]) => [k.slice(p.length), v])),
    wert: k => d.werte[k], offen: () => Object.keys(d.offen).length,
    /** undefined löscht */
    setze(k, v) { if (v === undefined) delete d.werte[k]; else d.werte[k] = v; d.offen[k] = v === undefined ? { weg: true } : { wert: v }; merke(); a.gleiche(); },
    gleiche() { if (laeuft) { nochmal = true; return laeuft; } laeuft = lauf().finally(() => { laeuft = null; if (nochmal) { nochmal = false; a.gleiche(); } }); return laeuft; } };
  const ruf = async (pfad, o) => { const r = await holen(`/api/data/${app}${pfad}`, { signal: AbortSignal.timeout(8000), ...o }); if (!r.ok) throw Object.assign(new Error('Antwort ' + r.status), { status: r.status }); return r.json(); };
  async function lauf() {
    const vorher = JSON.stringify(d.werte), standVorher = a.stand;
    try {
      for (const [k, o] of Object.entries(d.offen)) {
        try { await ruf('/' + encodeURIComponent(k), o.weg ? { method: 'DELETE' } : { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ value: o.wert }) }); }
        catch (e) { if (e.status !== 400) throw e; log(e); }   // unbrauchbarer Eintrag darf die anderen nicht aufhalten
        if (d.offen[k] === o) delete d.offen[k]; merke();
      }
      let r = await ruf('?since=' + d.rev); if (r.rev < d.rev) { r = await ruf('?since=0'); d.werte = Object.fromEntries(Object.entries(d.werte).filter(([k]) => d.offen[k])); }   // Mac hat eine Sicherung eingespielt
      for (const e of r.entries) if (!d.offen[e.key]) { if (e.deleted) delete d.werte[e.key]; else d.werte[e.key] = e.value; }
      d.rev = r.rev; merke(); a.stand = 'aktuell'; a.fehler = '';
    } catch (e) { a.stand = e.status === 401 ? 'fremd' : 'getrennt'; a.fehler = e.message; if (e.status && e.status !== 401) log(e); }
    if (vorher !== JSON.stringify(d.werte) || standVorher !== a.stand) a.onChange();
  }
  return a;
}
