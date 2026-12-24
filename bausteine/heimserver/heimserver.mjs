// Baustein „heimserver“: Apps mit eigenem Server (Haushalt, Zettelkasten) nutzen damit die gemeinsamen Dienste des Heimservers:
// Sprache erkennen, Feedback und Fehler weiterleiten. Der interne Schlüssel liegt nur auf dem Mac und kann nichts anderes.
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export function createHeimserver({ app, url = 'http://127.0.0.1:8787', keyFile = join(homedir(), 'Heimserver', 'daten', 'intern.txt') }) {
  async function call(path, body, type, ms) {
    let r;
    try { r = await fetch(url + path, { method: 'POST', headers: { authorization: 'Bearer ' + readFileSync(keyFile, 'utf8').trim(), 'content-type': type }, body, signal: AbortSignal.timeout(ms) }); }
    catch { throw Object.assign(new Error('Der Heimserver läuft nicht oder ist zu alt.'), { status: 503 }); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'Der Heimserver antwortet nicht richtig.'), { status: r.status === 401 ? 503 : r.status });
    return j;
  }
  const json = (path, b) => call(path, JSON.stringify({ ...b, app }), 'application/json', 20000);
  return {
    /** 16-Bit-Ton, 16 kHz, mono → { text } */
    listen: buf => call('/api/ai/listen', buf, 'application/octet-stream', 180000),
    feedback: b => json('/api/feedback', b),
    /** Stand der Meldungen, die mit eigener Kennung (ref) geschickt wurden → { stand: { ref: 'neu' | 'konzept' | … } } */
    stand: () => json('/api/feedback/stand', {}),
    report: b => json('/api/report', b)
  };
}
