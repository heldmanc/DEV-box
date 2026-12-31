// Baustein „karten-client“ (DEV-box/bausteine/kartenspeicher): hält die Karten einer App mit dem gemeinsamen Kartenspeicher gleich.
// Die App arbeitet weiter mit ihrem eigenen Speicher und geht auch ohne Mac. Abgeglichen wird, sobald er erreichbar ist.
//   const k = KartenAbgleich({ app: 'jazz', lesen: () => ({ id: { title, text, daten } }), schreiben: (id, wert | null) => {}, neueId: () => '…', log: m => {} });
//   Karten, mit denen die App nichts anfangen kann, lässt schreiben() einfach weg: Sie bleiben im Speicher unberührt.
//   k.bald() nach jeder Änderung. Haben Gerät und Speicher dieselbe Karte geändert, bleiben beide Fassungen.
(function (g) {
  const ordne = v => Array.isArray(v) ? v.map(ordne) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => [k, ordne(v[k])])) : v;
  const form = w => JSON.stringify(ordne(JSON.parse(JSON.stringify({ title: w.title, text: w.text || '', daten: w.daten || {} }))));
  g.KartenAbgleich = function ({ app, lesen, schreiben, neueId, log = () => {}, speicher = g.localStorage, fetch = (...a) => g.fetch(...a), warte = 1500 }) {
    const KEY = 'karten:' + app, leer = () => ({ rev: 0, karten: {} });
    let st = leer(), laeuft = null, nochmal = false, timer = null;
    try { const s = JSON.parse(speicher.getItem(KEY)); if (s && s.karten) st = s; } catch (e) {}
    const merke = () => { try { speicher.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
    async function ruf(method, weg, body) {
      const r = await fetch('/api/karten/' + app + weg, { method, credentials: 'same-origin', headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok && r.status !== 409) throw Object.assign(new Error('Karten ' + r.status), { status: r.status });
      return { status: r.status, ...j };
    }
    function hole(e) {
      const b = st.karten[e.key], hier = lesen()[e.key], f = hier && form(hier);
      if (b && b.rev === e.rev) return;                                  // eigene Änderung, kommt nur zurück
      if (e.deleted) { if (!hier || !b || f === b.f) { if (hier && b) schreiben(e.key, null); delete st.karten[e.key]; } else st.karten[e.key] = { rev: e.rev, f: null }; return; }   // hier geändert, dort gelöscht: Karte bleibt
      const neu = form(e.value);
      if (hier && f !== neu && (!b || f !== b.f)) { const id = neueId(); schreiben(id, { ...hier, title: hier.title + ' (andere Fassung)' }); }
      if (!hier && b && b.f !== null && b.f === neu) return;             // hier gelöscht, dort inhaltlich gleich: Löschen folgt unten
      if (f !== neu) schreiben(e.key, e.value);
      const da = lesen()[e.key];
      if (da) st.karten[e.key] = { rev: e.rev, f: form(da) }; else delete st.karten[e.key];   // von der App nicht angenommen: nicht merken, sonst gälte sie unten als hier gelöscht
    }
    async function lauf() {
      // Hat der Browser den Speicher der App geleert, darf das nicht als Löschen gelten: alles neu holen
      if (!Object.keys(lesen()).length && Object.keys(st.karten).length > 1) st = leer();
      const d = await ruf('GET', st.rev ? '?since=' + st.rev : '');
      d.entries.forEach(hole); st.rev = d.rev; merke();
      for (const [id, w] of Object.entries(lesen())) {
        const b = st.karten[id], f = form(w); if (b && b.f === f) continue;
        try {
          const r = await ruf('PUT', '/' + id, { value: w, baseRev: b ? b.rev : 0 });
          if (r.status === 409) { nochmal = true; if (r.entry) { hole(r.entry); merke(); } continue; }
          st.karten[id] = { rev: r.rev, f }; merke();
        } catch (e) { if (e.status !== 400) throw e; log(e.message); st.karten[id] = { rev: b ? b.rev : 0, f }; merke(); }   // zu groß: nicht endlos wiederholen, die anderen gehen weiter
      }
      for (const id of Object.keys(st.karten)) if (!lesen()[id]) {
        const r = await ruf('DELETE', '/' + id + '?baseRev=' + st.karten[id].rev);
        if (r.status === 409) { delete st.karten[id]; if (r.entry) hole(r.entry); } else delete st.karten[id];   // dort inzwischen geändert: Karte kommt zurück
        merke();
      }
    }
    /** @returns {Promise<boolean>} true, wenn abgeglichen */
    function jetzt() {
      if (laeuft) { nochmal = true; return laeuft; }                      // Änderung mitten im Abgleich: noch eine Runde
      return laeuft = (async () => {
        try { for (let i = 0; i < 3; i++) { nochmal = false; await lauf(); if (!nochmal) break; } return true; }
        catch (e) { if (e.status && ![401, 403, 404, 502, 503].includes(e.status)) log(e.message); return false; }   // Mac schläft oder Speicher ist aus: später noch einmal
        finally { laeuft = null; }
      })();
    }
    const bald = () => { clearTimeout(timer); timer = setTimeout(jetzt, warte); };
    if (g.document) { g.addEventListener('online', bald); g.document.addEventListener('visibilitychange', () => { if (!g.document.hidden) bald(); }); }
    return { jetzt, bald };
  };
})(typeof window === 'undefined' ? globalThis : window);
