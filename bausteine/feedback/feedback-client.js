// Baustein „feedback“ (DEV-box/bausteine/feedback): Blase unten rechts, über die man per Sprache oder Text etwas melden kann.
// AppFeedback({ app: 'haushalt', send: 'api/feedback', listen: 'api/feedback/listen', logs: () => diagText(), person: () => name, view: () => 'heute', bottom: 20 })
// Der Text läuft beim Sprechen mit, wenn die App vom Heimserver kommt (listen ohne Angabe). Apps mit eigenem Server erkennen am Ende alles auf einmal:
// mitschreiben braucht /sprache-teile.js, /gespraech/mic.js und <listen>/start unter derselben Adresse. Ohne Verbindung bleibt die Aufnahme im Speicher der Seite, bis sie erkannt oder verworfen ist.
// → { show(true|false), open() }. Eigenes Schatten-DOM, damit es in jeder App gleich aussieht und nichts stört.
(function (root) {
  const CSS = `:host{all:initial}*{box-sizing:border-box;font:17px/1.45 system-ui,sans-serif}[hidden]{display:none!important}
.w{--bg:#fffdf8;--ink:#23302a;--soft:#5c6a62;--line:#d5d0c3;--acc:#23302a;--on:#fff;--rec:#c0392b;color:var(--ink)}
@media(prefers-color-scheme:dark){.w{--bg:#252a27;--ink:#e9ece6;--soft:#a3aea7;--line:#465049;--acc:#e9ece6;--on:#1b1e1c;--rec:#ff8a7a}}
button{min-height:48px;padding:0 18px;border:0;border-radius:12px;background:var(--acc);color:var(--on);font-weight:600;cursor:pointer}
button:disabled{opacity:.5}button.g{background:none;color:var(--ink);border:1px solid var(--line)}:focus-visible{outline:3px solid #4a90d9;outline-offset:2px}
.b{position:fixed;right:calc(14px + env(safe-area-inset-right));z-index:8;width:48px;height:48px;padding:0;border-radius:50%;display:grid;place-items:center;box-shadow:0 2px 8px #0004;opacity:.92}
.o{position:fixed;inset:0;z-index:60;background:#0008;display:flex;align-items:flex-end;justify-content:center}
.s{width:100%;max-width:520px;max-height:92vh;overflow:auto;background:var(--bg);border-radius:20px 20px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom))}
@media(min-width:600px){.o{align-items:center}.s{border-radius:20px}}
.r{display:flex;gap:10px;align-items:center;margin-top:12px}.r>*{flex:1}.h{margin:0}.r>.x{flex:none}h2{font-size:21px;font-weight:700;margin:0;flex:1}
.k[aria-pressed=true]{background:var(--acc);color:var(--on)}.rec{width:100%;margin-top:14px;min-height:60px}.rec.on{background:var(--rec);color:#fff}
textarea{width:100%;min-height:110px;margin-top:12px;padding:12px;border:1px solid var(--line);border-radius:12px;background:none;color:var(--ink);resize:vertical}
p{margin:10px 0 0;color:var(--soft);font-size:14.5px}p.m{color:var(--ink);font-size:16px}`;
  const ICON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8 9h8M8 12h5" stroke-linecap="round"/></svg>';

  const NICHTS = 'Ich habe nichts gehört. Versuch es noch einmal.';
  /** Aufnahme → 16 kHz, mono, 16 Bit: das Format, das der Mac versteht */
  async function toPcm(blob) {
    const Ctx = root.AudioContext || root.webkitAudioContext, c = new Ctx();
    let a; try { a = await c.decodeAudioData(await blob.arrayBuffer()); } catch (e) { throw new Error(NICHTS); /* zu kurz: leer oder nicht lesbar */ } finally { c.close(); }
    const o = new OfflineAudioContext(1, Math.max(1, Math.ceil(a.duration * 16000)), 16000), s = o.createBufferSource(); s.buffer = a; s.connect(o.destination); s.start();
    const f = (await o.startRendering()).getChannelData(0), out = new Int16Array(f.length);
    for (let i = 0; i < f.length; i++) out[i] = Math.max(-1, Math.min(1, f[i])) * 32767;
    return out;
  }

  root.AppFeedback = function ({ app, send = '/api/feedback', listen = '/api/ai/listen', logs = () => '', person = () => '', view = () => '', bottom = 20, maxSeconds = 180, mitschreiben = listen === '/api/ai/listen' }) {
    const host = document.createElement('div'), sh = host.attachShadow({ mode: 'open' }), $ = s => sh.querySelector(s);
    try { const css = new CSSStyleSheet(); css.replaceSync(CSS); sh.adoptedStyleSheets = [css]; } catch (e) { const st = document.createElement('style'); st.textContent = CSS; sh.append(st); }
    const box = document.createElement('div'); box.className = 'w'; box.hidden = true;
    box.innerHTML = `<button class="b" aria-label="Feedback geben">${ICON}</button><div class="o" hidden><div class="s" role="dialog" aria-modal="true" aria-labelledby="t">
      <div class="r h"><h2 id="t">Was möchtest du melden?</h2><button class="g x">Schließen</button></div>
      <div class="r"><button class="g k" data-k="idee" aria-pressed="true">Idee</button><button class="g k" data-k="problem" aria-pressed="false">Problem</button></div>
      <button class="rec">Tippen und sprechen</button>
      <div class="r weg" hidden><button class="g">Aufnahme verwerfen</button></div>
      <textarea aria-label="Deine Meldung" placeholder="Oder hier schreiben"></textarea>
      <p class="m" role="status"></p><p>App, Ansicht und technische Protokolle gehen automatisch mit.</p>
      <div class="r"><button class="go">Absenden</button></div></div></div>`;
    sh.append(box); document.body.append(host);
    $('.b').style.bottom = `calc(${bottom}px + env(safe-area-inset-bottom))`;
    const text = $('textarea'), say = m => { $('.m').textContent = m || ''; };
    let kind = 'idee', rec = null, offen = null, busy = false, back = null, modul = null;   // rec: läuft gerade · offen: aufgenommen, aber noch nicht ganz erkannt

    const paint = () => { sh.querySelectorAll('.k').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === kind)); $('.rec').classList.toggle('on', !!rec); $('.rec').textContent = rec ? 'Fertig gesprochen' : offen ? 'Noch einmal versuchen' : 'Tippen und sprechen'; $('.weg').hidden = !offen; $('.rec').disabled = busy; $('.go').disabled = busy || !!rec; };
    async function post(url, body, type, signal) {
      let r; try { r = await root.fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': type }, body, signal: signal || AbortSignal.timeout(180000) }); } catch (e) { throw new Error('Der Mac ist gerade nicht erreichbar. Dein Text bleibt hier stehen.'); }
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Das hat nicht geklappt.'); return j;
    }
    const TON = 'application/octet-stream', WEG = 'Der Mac ist gerade nicht erreichbar. ', frist = (p, ms) => Promise.race([p, new Promise((ok, nein) => setTimeout(() => nein(new Error('dauert zu lange')), ms))]);
    const lade = () => modul ||= import('/sprache-teile.js').then(m => m.createMitschrift || Promise.reject(new Error('fehlt'))).catch(() => modul = null);
    /** Erkannten Text zeigen. Jeder Aufruf bekommt den ganzen Text der Aufnahme. Was inzwischen von Hand geändert wurde, bleibt, dann kommt nur das Neue dahinter */
    function anzeige() {
      let davor = text.value.trim(), stand = text.value, bisher = '', ab = '';
      return t => {
        if (text.value !== stand) { davor = text.value.trim(); ab = bisher; }
        let i = 0; while (i < ab.length && ab[i] === t[i]) i++; if (i < ab.length) i = t.lastIndexOf(' ', i) + 1;
        bisher = t; text.value = stand = (davor + ' ' + t.slice(i).trim()).trim(); text.scrollTop = text.scrollHeight;
      };
    }
    /** Mitschreiben: Der Ton geht schon beim Sprechen stückweise zum Mac */
    async function laufend(stream, ctx, zeige) {
      const [neu] = await frist(Promise.all([lade(), ctx.resume(), ctx.audioWorklet.addModule('/gespraech/mic.js')]), 3000); if (!neu) throw new Error('Mitschreiben fehlt');
      const m = neu({ rate: ctx.sampleRate, onText: zeige, hoere: async (ton, signal) => {
        const ab = new AbortController(), uhr = setTimeout(() => ab.abort(), 60000); signal.addEventListener('abort', () => ab.abort());
        try { const t = String((await post(listen, ton, TON, ab.signal)).text || ''); if (rec) say('Ich höre zu.'); return t; }
        catch (e) { if (rec) say(WEG + 'Sprich ruhig weiter, nichts geht verloren.'); throw e; } finally { clearTimeout(uhr); }
      } });
      const node = new AudioWorkletNode(ctx, 'mic', { numberOfOutputs: 0 }); node.port.onmessage = e => m.push(e.data); ctx.createMediaStreamSource(stream).connect(node);
      post(listen + '/start', null, TON).catch(() => {});   // das Modell lädt, während gesprochen wird
      return { async stop() { node.port.onmessage = null; node.disconnect(); ctx.close().catch(() => {}); }, text: () => m.fertig(), verwirf: () => m.verwirf() };
    }
    /** Erst am Ende erkennen: für Apps mit eigenem Server und wenn das Mitschreiben nicht geht */
    function amStueck(stream) {
      const parts = [], r = new MediaRecorder(stream), aus = new Promise(ok => { r.onstop = ok; }); let ton = null; r.ondataavailable = e => parts.push(e.data); r.start();
      return { async stop() { if (r.state !== 'inactive') r.stop(); await aus; }, async text() { ton ||= await toPcm(new Blob(parts, { type: r.mimeType })); return (await post(listen, ton, TON)).text; }, verwirf() {} };
    }
    async function record() {
      if (rec) return fertig();
      if (busy) return; if (offen) return erkenne(offen); busy = true; paint(); say('');
      const Ctx = root.AudioContext || root.webkitAudioContext; let ctx = null, stream; if (mitschreiben) try { ctx = new Ctx(); ctx.resume().catch(() => {}); } catch (e) { ctx = null; }   // noch im Tippen, sonst bleibt der Ton auf dem iPhone aus
      const zu = () => { if (ctx) ctx.close().catch(() => {}); ctx = null; };
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { zu(); busy = false; paint(); return say('Das Mikrofon ist nicht freigegeben. Du kannst auch schreiben.'); }
      const zeige = anzeige(); let a = null; if (ctx && !$('.o').hidden) a = await laufend(stream, ctx, zeige).catch(() => null);
      if (!a) zu(); busy = false;
      if ($('.o').hidden) { if (a) { a.verwirf(); a.stop(); } stream.getTracks().forEach(t => t.stop()); return paint(); }
      try { a ||= amStueck(stream); } catch (e) { stream.getTracks().forEach(t => t.stop()); paint(); return say('Die Aufnahme lässt sich nicht starten. Du kannst auch schreiben.'); }
      rec = Object.assign(a, { stream, zeige, uhr: setTimeout(() => rec === a && fertig(), maxSeconds * 1000) });
      stream.getTracks().forEach(t => { t.onended = () => rec === a && fertig(); });   // Anruf oder Mikrofon weg: was da ist, wird erkannt
      say('Ich höre zu.'); paint();
    }
    async function halt(a) { clearTimeout(a.uhr); rec = null; await a.stop(); a.stream.getTracks().forEach(t => t.stop()); }
    async function fertig() { const a = rec; busy = true; const h = halt(a); paint(); await h; await erkenne(a); }
    async function erkenne(a) {
      offen = null; busy = true; paint(); say('Dein Mac schreibt mit …');
      try { const t = await a.text(); if (t) a.zeige(t); say(t ? 'Stimmt das so? Du kannst es noch ändern.' : NICHTS); }
      catch (e) { if (e.message === NICHTS) say(NICHTS); else { offen = a; say((/erreichbar/.test(e.message) ? WEG : e.message + ' ') + 'Deine Aufnahme ist noch da. Du kannst auch schreiben.'); } }
      busy = false; paint();
    }
    function verwirf() { if (offen) offen.verwirf(); offen = null; say(''); paint(); }
    async function submit() {
      const t = text.value.trim(); if (busy || rec) return; if (!t) return say('Sprich oder schreib kurz, worum es geht.');
      busy = true; paint(); say('Wird gesendet …');
      const safe = f => { try { return String(f() || ''); } catch (e) { return ''; } };
      try { await post(send, JSON.stringify({ app, kind, text: t, person: safe(person), view: safe(view), logs: safe(logs) }), 'application/json'); verwirf(); text.value = ''; say('Danke! Deine Meldung ist angekommen.'); setTimeout(() => { if (!text.value && !rec) close(); }, 1800); }
      catch (e) { say(e.message); }
      busy = false; paint();
    }
    function open() { back = document.activeElement; $('.o').hidden = false; if (mitschreiben) lade(); say(offen ? 'Deine Aufnahme ist noch da. Du kannst auch schreiben.' : ''); paint(); $('.rec').focus(); }
    function close() { if (rec) { rec.verwirf(); halt(rec); } $('.o').hidden = true; if (back && back.focus) back.focus(); }
    sh.addEventListener('click', e => {
      e.stopPropagation(); const b = e.target.closest('button');
      if (e.target.classList.contains('o') || (b && b.classList.contains('x'))) return close();
      if (!b) return;
      if (b.classList.contains('b')) open(); else if (b.dataset.k) { kind = b.dataset.k; paint(); } else if (b.classList.contains('rec')) record(); else if (b.classList.contains('go')) submit(); else if (b.closest('.weg')) verwirf();
    });
    sh.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); });
    return { open, close, show(on) { box.hidden = !on; if (!on) close(); } };
  };
})(typeof self !== 'undefined' ? self : globalThis);
