// Baustein „wissen“ (DEV-box/bausteine/wissen): holt mit Claude ein dichtes Wissenspaket, aber nur nach einem Okay je Anfrage.
// Ablauf: vorschlagen() → Mensch sagt Ja → freigeben(). Danach arbeitet die App mit der KI auf dem Mac am Paket weiter, ohne neue Kosten.
// Das Paket ist eine Markdown-Datei und bleibt unverändert liegen. Die Karten entstehen daraus auf dem Mac und lassen sich jederzeit neu schneiden.
// freigeben() nur an eine Handlung des Menschen hängen, nie an die Ausgabe einer KI.
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FORMAT, zerlege } from '../karten/karten.mjs';

const fail = (status, msg) => Object.assign(new Error(msg), { status });
const line = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
// maxTokens enthält auch das Nachdenken des Modells
export const UMFANG = { klein: { karten: 5, maxTokens: 8000 }, mittel: { karten: 12, maxTokens: 16000 }, gross: { karten: 25, maxTokens: 32000 } };
const SYSTEM = `Du lieferst Wissen für einen Zettelkasten. Eine kleinere KI arbeitet später ohne dich damit weiter, erklärt daraus und macht Podcasts.
Schreibe Deutsch. Lieber wenige Karten mit vollem Kontext als viele knappe: Die kleine KI weiß nur, was auf der Karte steht. Jede Karte ist allein verständlich, jeder Satz trägt etwas bei.
Umschreibe Werke in eigenen Worten, keine längeren Zitate. Quelle nur, wenn du sicher bist. Erfinde keine Seitenzahlen.
Lass aus, was in der Liste der vorhandenen Karten steht.
${FORMAT}`;

/** Lohnt sich eine Recherche? Gibt einen Grund zum Vorschlagen zurück oder null. Schickt nichts ab.
 *  thema: { name, offen } · karten: [{ themen }] · offeneFragen: Fragen ohne passende Karte · zuletzt: Zeitpunkt des letzten Vorschlags zu diesem Thema */
export function lohntSich({ thema, karten, offeneFragen = 0, zuletzt = 0, jetzt = Date.now() }) {
  if (thema.offen !== true || jetzt - zuletzt < 7 * 864e5) return null;
  const n = karten.filter(k => k.themen?.includes(thema.name)).length;
  if (offeneFragen >= 2) return `Zu „${thema.name}“ blieben ${offeneFragen} Fragen ohne passende Karte.`;
  return n < 3 ? `Zu „${thema.name}“ hast du ${n === 0 ? 'noch keine Karte' : n === 1 ? 'nur eine Karte' : `nur ${n} Karten`}.` : null;
}

async function readStream(res) {
  const dec = new TextDecoder(), out = { text: '', stop: null, input: 0, output: 0 }; let buf = '';
  for await (const chunk of res.body) {
    buf += dec.decode(chunk, { stream: true }); const lines = buf.split('\n'); buf = lines.pop();
    for (const l of lines) {
      if (!l.startsWith('data:')) continue;
      const e = JSON.parse(l.slice(5));
      if (e.type === 'error') throw new Error('stream');
      if (e.type === 'message_start') out.input = e.message.usage.input_tokens;
      if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') out.text += e.delta.text;
      if (e.type === 'message_delta') { out.stop = e.delta.stop_reason; out.output = e.usage.output_tokens; }
    }
  }
  return out;
}

/** dir: Ordner für Pakete und Kosten · keyFile: Datei mit dem Claude-Schlüssel · preis in US-Dollar je Million Tokens
 *  kurs: Euro je Dollar. 1 rechnet bewusst einfach und ersetzt die Rechnung nicht.
 *  onMeldung({ stufe, text }): nach jedem vollen Schritt, ab warnAb als Warnung · limit: harte Sperre in Euro, nur wenn gewünscht */
export function createWissen({ dir, keyFile, model = 'claude-opus-5-6', preis = { input: 4, output: 20 }, kurs = 1, schritt = 5, warnAb = 10, limit = Infinity, onMeldung = () => {}, fetch = globalThis.fetch, now = Date.now }) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const costFile = join(dir, 'wissen-kosten.json'), offen = new Map(); let reserviert = 0;
  const schreib = (f, t) => { writeFileSync(f + '.tmp', t, { mode: 0o600 }); renameSync(f + '.tmp', f); }, write = (f, v) => schreib(f, JSON.stringify(v));
  const lies = f => { try { return readFileSync(f, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
  const read = f => { const t = lies(f); return t === null ? null : JSON.parse(t); };
  const monat = () => new Date(now()).toISOString().slice(0, 7), kostet = (i, o) => (i * preis.input + o * preis.output) * kurs / 1e6;
  const verbraucht = () => (read(costFile) || {})[monat()] || 0;
  const euro = n => n.toFixed(2).replace('.', ',') + ' Euro';
  const buchen = n => {
    const vor = verbraucht(), nach = vor + n, stufe = Math.floor(nach / schritt + 1e-9); write(costFile, { ...read(costFile), [monat()]: nach });
    if (stufe <= Math.floor(vor / schritt + 1e-9)) return;
    const warnung = nach >= warnAb - 1e-9, text = `${warnung ? 'Achtung: ' : ''}Diesen Monat sind rund ${euro(nach)} für Claude verbraucht.`;
    try { onMeldung({ stufe: warnung ? 'warnung' : 'hinweis', text }); } catch { /* eine gescheiterte Meldung darf kein bezahltes Paket kosten */ }
  };

  const datei = (id, e) => join(dir, `paket-${id}.${e}`);
  // Aus der Markdown-Datei Entwürfe schneiden. Kostet nichts und geht beliebig oft.
  function schneide(m) {
    const z = zerlege(lies(datei(m.id, 'md'))), kid = i => `w-${m.id.slice(0, 8)}-${i + 1}`, erlaubt = new Set(m.themen);
    if (m.abgeschnitten) { const n = z.karten.length - 1; z.karten = z.karten.slice(0, n); z.karten.forEach(k => { k.siehe = k.siehe.filter(i => i < n); }); z.kapitel.forEach(k => { k.karten = k.karten.filter(i => i < n); }); }
    return { id: m.id, kosten: m.kosten, abgeschnitten: m.abgeschnitten, rest: z.rest, kapitel: z.kapitel.filter(k => k.karten.length).map(k => ({ titel: line(k.titel, 120), karten: k.karten.map(kid) })),
      karten: z.karten.map((k, i) => { const tags = k.themen.filter(t => erlaubt.has(t)), q = line(k.quelle, 200);
        return { id: kid(i), title: line(k.titel, 120), body: k.text + (k.beispiel ? `\n\nBeispiel: ${k.beispiel}` : ''), tags: tags.length ? tags : m.themen, links: k.siehe.map(kid), source: `${q ? q + ' · ' : ''}aus Claudes Wissen, nicht nachgeschlagen`, fragen: k.fragen.map(f => line(f, 300)), zuLang: k.zuLang,
          // Woher die Karte kommt: damit man später nachsehen und sie an einem Werk belegen kann
          herkunft: { art: 'claude', stand: 'zusammengefasst', datum: m.datum, frage: m.frage, anfrage: m.anfrage, modell: m.modell, paket: m.id, werk: q } }; }) };
  }

  return {
    /** themen: [{ name, offen }] · vorhanden: [{ titel, themen }]. Schickt nichts ab. */
    vorschlagen({ frage, themen = [], vorhanden = [], umfang = 'mittel' }) {
      const u = UMFANG[umfang], f = line(frage, 1000);
      if (!u || !f || !themen.length) throw fail(400, 'Frage, Thema oder Umfang fehlt.');
      if (!themen.every(t => t.offen === true)) throw fail(403, 'Mindestens ein Thema ist für Claude gesperrt.');
      const namen = themen.map(t => line(t.name, 80)), frei = new Set(themen.map(t => t.name));
      // Im Zweifel privat: nur Karten, deren Themen alle freigegeben sind
      const titel = vorhanden.filter(k => k.themen?.length && k.themen.every(t => frei.has(t))).slice(0, 200).map(k => '- ' + line(k.titel, 120));
      const gesendet = `Frage: ${f}\nThemen: ${namen.join(', ')}\nBis zu ${u.karten} Karten.${titel.length ? '\nVorhandene Karten:\n' + titel.join('\n') : ''}`;
      // Obergrenze: höchstens ein Token je Byte, dazu Reserve für das Antwortformat
      const hoechstens = kostet(Buffer.byteLength(SYSTEM + gesendet) + 2000, u.maxTokens), id = randomUUID();
      for (const [k, v] of offen) if (v.bis < now()) offen.delete(k);
      offen.set(id, { frage: f, gesendet, hoechstens, themen: namen, maxTokens: u.maxTokens, bis: now() + 30 * 60e3 });
      return { id, gesendet, hoechstens, karten: u.karten, verbraucht: verbraucht(), warnung: verbraucht() >= warnAb ? `Diesen Monat sind schon rund ${euro(verbraucht())} verbraucht.` : null };
    },
    ablehnen: id => { offen.delete(id); },
    /** Das Okay des Menschen: genau eine Anfrage, genau mit dem gezeigten Text */
    async freigeben(id) {
      const v = offen.get(id); offen.delete(id);
      if (!v || v.bis < now()) throw fail(404, 'Der Vorschlag ist abgelaufen. Bitte neu fragen.');
      if (verbraucht() + reserviert + v.hoechstens > limit) throw fail(402, 'Das Monatslimit für Claude ist erreicht.');
      let key; try { key = readFileSync(keyFile, 'utf8').trim(); } catch { throw fail(503, 'Der Claude-Schlüssel fehlt auf dem Mac.'); }
      reserviert += v.hoechstens; let kosten = 0;
      try {
        let res;
        try {
          res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15 * 60e3), headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21' },
            body: JSON.stringify({ model, max_tokens: v.maxTokens, stream: true, system: SYSTEM, messages: [{ role: 'user', content: v.gesendet }], output_config: { effort: 'medium' } }) });
        } catch { throw fail(503, 'Claude ist gerade nicht erreichbar.'); }
        if (!res.ok) throw fail(502, `Claude antwortet mit Fehler ${res.status}.`);
        kosten = v.hoechstens; // bis der echte Verbrauch bekannt ist
        let a; try { a = await readStream(res); } catch { throw fail(502, 'Die Verbindung zu Claude ist abgebrochen.'); }
        if (a.stop) kosten = kostet(a.input, a.output);
        if (a.stop === 'refusal') throw fail(422, 'Claude hat diese Anfrage abgelehnt.');
        // Bezahltes zuerst sichern, dann schneiden
        const meta = { id, datum: new Date(now()).toISOString(), frage: v.frage, anfrage: v.gesendet, modell: model, themen: v.themen, kosten, abgeschnitten: a.stop === 'max_tokens' };
        schreib(datei(id, 'md'), a.text); write(datei(id, 'json'), meta);
        if (!['end_turn', 'max_tokens'].includes(a.stop)) throw fail(502, 'Die Antwort von Claude ist unvollständig.');
        const p = schneide(meta); if (!p.karten.length) throw fail(502, 'Aus der Antwort wurden keine Karten. Der Text ist gespeichert.');
        return p;
      } finally { reserviert -= v.hoechstens; if (kosten) buchen(kosten); }
    },
    /** Schon bezahltes Paket neu schneiden, etwa nach einem Neustart oder mit besseren Regeln */
    paket(id) { const m = /^[0-9a-f-]{36}$/.test(id) && read(datei(id, 'json')); if (!m) throw fail(404, 'Paket nicht gefunden.'); return schneide(m); },
    /** Der unveränderte Text von Claude */
    markdown(id) { const t = /^[0-9a-f-]{36}$/.test(id) ? lies(datei(id, 'md')) : null; if (t === null) throw fail(404, 'Paket nicht gefunden.'); return t; },
    kosten: () => ({ monat: monat(), verbraucht: verbraucht(), warnung: verbraucht() >= warnAb, limit: Number.isFinite(limit) ? limit : null })
  };
}
