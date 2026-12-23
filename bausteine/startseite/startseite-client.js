// Baustein „startseite“, Teil Oberfläche: App-Liste mit Suche, Sortieren, Filtern und „Auf den Home-Bildschirm“.
// const s = AppStartseite({ element, speicher: localStorage }); s.zeige(apps)   apps: siehe apps.mjs, dazu optional note
(function (root) {
  const CSS = `:host{display:block}*{box-sizing:border-box;font:17px/1.4 system-ui,sans-serif}[hidden]{display:none!important}
.w{--bg:#fffdf8;--ink:#23302a;--soft:#5c6a62;--line:#d5d0c3;--neu:#1f6b4a;color:var(--ink)}
@media(prefers-color-scheme:dark){.w{--bg:#252a27;--ink:#e9ece6;--soft:#a3aea7;--line:#465049;--neu:#8fd3b1}}
input,select{width:100%;min-height:48px;padding:0 14px;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink)}
select{padding:0 6px 0 10px}.t{display:grid;gap:10px;grid-template-columns:1fr 1fr}.t input{grid-column:1/-1}label span{display:block;margin:0 0 3px;font-size:14px;color:var(--soft)}
ul{list-style:none;margin:14px 0 0;padding:0}li{display:flex;align-items:center;border-top:1px solid var(--line)}li:last-child{border-bottom:1px solid var(--line)}
a.a{flex:1;min-width:0;display:flex;gap:14px;align-items:center;min-height:68px;padding:8px 0;color:inherit;text-decoration:none}
.i{flex:none;width:44px;height:44px;display:grid;place-items:center;font-size:30px;line-height:1}.i img{width:44px;height:44px;border-radius:10px}
.n{display:block;font-weight:600;overflow-wrap:anywhere}.d{display:block;font-size:14.5px;color:var(--soft)}.x{margin-left:8px;font-size:14px;font-weight:600;color:var(--neu)}
button,.g{min-height:48px;padding:0 16px;border:1px solid var(--line);border-radius:12px;background:none;color:var(--ink);font-weight:600;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}
button.m{flex:none;width:48px;padding:0;border:0}:focus-visible{outline:3px solid #4a90d9;outline-offset:2px}p{margin:14px 0 0;color:var(--soft)}
dialog{width:min(480px,calc(100vw - 24px));padding:20px;border:0;border-radius:18px;background:var(--bg);color:var(--ink)}dialog::backdrop{background:#0008}
h2{margin:0 0 6px;font-size:21px;font-weight:700}ol{margin:12px 0;padding-left:22px}li.s{display:list-item;border:0;padding:4px 0}.r{display:grid;gap:10px}`;
  const PLUS = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>';
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
  const SORT = { zuletzt: 'Zuletzt benutzt', name: 'Name', neu: 'Neueste zuerst' };

  /** Reine Logik: Reihenfolge und Auswahl. benutzt: { id: Zeitpunkt } */
  function ordne(apps, { suche = '', sortierung = 'zuletzt', bereich = '', benutzt = {} } = {}) {
    const worte = norm(suche).split(/\s+/).filter(Boolean), name = (a, b) => a.name.localeCompare(b.name, 'de'), neu = (a, b) => (b.seit || '').localeCompare(a.seit || '') || name(a, b);
    return apps.filter(a => (!bereich || a.bereich === bereich) && worte.every(w => norm(`${a.name} ${a.beschreibung || ''} ${a.bereich || ''}`).includes(w)))
      .sort(sortierung === 'name' ? name : sortierung === 'neu' ? neu : (a, b) => (benutzt[b.id] || 0) - (benutzt[a.id] || 0) || neu(a, b));
  }

  root.AppStartseite = function ({ element, speicher, heute = () => Date.now(), standalone = root.navigator.standalone === true }) {
    const sh = element.attachShadow({ mode: 'open' }), $ = s => sh.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
    try { const css = new CSSStyleSheet(); css.replaceSync(CSS); sh.adoptedStyleSheets = [css]; } catch (e) { const st = document.createElement('style'); st.textContent = CSS; sh.append(st); }
    const box = el('div', 'w'); sh.append(box);
    box.innerHTML = `<div class="t"><input type="search" aria-label="Apps suchen" placeholder="App suchen" autocomplete="off">
      <label><span>Sortieren</span><select id="s">${Object.entries(SORT).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label><label><span>Bereich</span><select id="b"></select></label></div>
      <ul></ul><p role="status" hidden></p>
      <dialog aria-labelledby="h"><h2 id="h"></h2><ol></ol><div class="r"><a class="g" id="o"></a><button id="k">Adresse kopieren</button><button id="z">Schließen</button></div></dialog>`;
    let apps = [], merk = { sortierung: 'zuletzt', bereich: '', benutzt: {} };
    try { merk = { ...merk, ...JSON.parse(speicher.getItem('startseite')) }; } catch (e) { /* leer oder gesperrt */ }
    const sichere = () => { try { speicher.setItem('startseite', JSON.stringify(merk)); } catch (e) { /* gesperrt */ } };

    function homescreen(a) {
      const url = new URL(a.url, root.location.href).href, dlg = $('dialog');
      $('h2').textContent = `${a.name} auf den Home-Bildschirm`;
      $('ol').replaceChildren(...['In Safari öffnen', 'Unten auf „Teilen“ tippen', '„Zum Home-Bildschirm“ und dann „Hinzufügen“ wählen'].map(t => el('li', 's', t)));
      $('#o').textContent = 'In Safari öffnen'; $('#o').href = (standalone ? 'x-safari-' : '') + url;
      $('#k').textContent = 'Adresse kopieren';
      $('#k').onclick = async () => { try { await root.navigator.clipboard.writeText(url); $('#k').textContent = 'Kopiert, jetzt in Safari einfügen'; } catch (e) { $('#k').textContent = url; } };
      dlg.showModal();
    }
    function zeichne() {
      const liste = ordne(apps, { ...merk, suche: $('input').value });
      $('ul').replaceChildren(...liste.map(a => {
        const li = el('li'), link = el('a', 'a'), i = el('span', 'i'), t = el('span'), n = el('span', 'n', a.name), b = el('button', 'm');
        if (/^\//.test(a.icon)) { const img = el('img'); img.src = a.icon; img.alt = ''; i.append(img); } else i.textContent = a.icon;
        i.setAttribute('aria-hidden', 'true');
        if (!merk.benutzt[a.id] && heute() - Date.parse(a.seit) < 14 * 864e5) n.append(el('span', 'x', 'Neu'));
        t.append(n); if (a.note || a.beschreibung) t.append(el('span', 'd', a.note || a.beschreibung));
        link.href = a.url; link.append(i, t); link.addEventListener('click', () => { merk.benutzt[a.id] = heute(); sichere(); });
        b.innerHTML = PLUS; b.setAttribute('aria-label', `${a.name} auf den Home-Bildschirm legen`); b.onclick = () => homescreen(a);
        li.append(link, b); return li;
      }));
      $('p').hidden = liste.length > 0; $('p').textContent = apps.length ? 'Keine App gefunden. Suche oder Bereich ändern.' : 'Noch keine Apps auf dem Heimserver.';
    }
    $('input').addEventListener('input', zeichne);
    $('#s').addEventListener('change', e => { merk.sortierung = e.target.value; sichere(); zeichne(); });
    $('#b').addEventListener('change', e => { merk.bereich = e.target.value; sichere(); zeichne(); });
    $('#z').onclick = () => $('dialog').close();
    return {
      zeige(neu) {
        apps = neu; const bereiche = [...new Set(apps.map(a => a.bereich).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
        if (!bereiche.includes(merk.bereich)) merk.bereich = '';
        if (!SORT[merk.sortierung]) merk.sortierung = 'zuletzt';
        $('#b').replaceChildren(...['', ...bereiche].map(b => { const o = el('option', '', b || 'Alle'); o.value = b; return o; }));
        $('#b').value = merk.bereich; $('#s').value = merk.sortierung; zeichne();
      }
    };
  };
  root.AppStartseite.ordne = ordne;
})(typeof window === 'undefined' ? globalThis : window);
