// Kurz sprechen statt tippen: aufnehmen, auf dem Mac in Text umwandeln. Der Ton wird nirgends gespeichert.
import { to16k } from './sprechen.js';
/** Knopf und Textfeld verbinden. melde(text) zeigt den Stand */
export function diktat(knopf, feld, melde) {
  let rec = null, busy = false; const name = knopf.textContent;
  async function schreibe(blob) {
    const C = window.AudioContext || window.webkitAudioContext, c = new C(); let a; try { a = await c.decodeAudioData(await blob.arrayBuffer()); } finally { c.close(); }
    let r; try { r = await fetch('/api/ai/listen', { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: to16k([a.getChannelData(0)], a.sampleRate), signal: AbortSignal.timeout(180000) }); } catch { throw new Error('Der Mac ist gerade nicht erreichbar. Du kannst auch schreiben.'); }
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Das hat nicht geklappt.'); return j.text;
  }
  knopf.onclick = async () => {
    if (rec) return rec.stop(); if (busy) return; busy = true; let s;
    try { s = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { busy = false; return melde('Das Mikrofon ist nicht freigegeben. Du kannst auch schreiben.'); }
    if (!knopf.isConnected) { busy = false; return s.getTracks().forEach(t => t.stop()); }
    const teile = [], r = rec = new MediaRecorder(s), ende = setTimeout(() => r.state === 'recording' && r.stop(), 180000), weg = setInterval(() => { if (!knopf.isConnected || !knopf.closest('dialog')?.open) { r.verwerfen = true; r.stop(); } }, 400);
    r.ondataavailable = e => teile.push(e.data);
    r.onstop = async () => {
      clearTimeout(ende); clearInterval(weg); s.getTracks().forEach(t => t.stop()); rec = null; knopf.textContent = name; knopf.classList.remove('an'); if (r.verwerfen) { busy = false; return; }
      knopf.disabled = true; melde('Dein Mac schreibt mit …');
      try { const t = await schreibe(new Blob(teile, { type: r.mimeType })); if (t) { feld.value = (feld.value.trim() + ' ' + t).trim(); feld.dispatchEvent(new Event('input', { bubbles: true })); } melde(t ? 'Stimmt das so? Du kannst es noch ändern.' : 'Ich habe nichts gehört. Versuch es noch einmal.'); } catch (e) { melde(e.message); }
      busy = false; knopf.disabled = false;
    };
    r.start(); knopf.textContent = 'Fertig gesprochen'; knopf.classList.add('an'); melde('Ich höre zu.');
  };
}
