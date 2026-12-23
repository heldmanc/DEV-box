// Baustein „wissen“ (DEV-box/bausteine/wissen): holt mit Claude ein dichtes Wissenspaket, aber nur nach einem Okay je Anfrage.
// Ablauf: vorschlagen() → Mensch sagt Ja → freigeben(). Danach arbeitet die App mit der KI auf dem Mac am Paket weiter, ohne neue Kosten.
// freigeben() nur an eine Handlung des Menschen hängen, nie an die Ausgabe einer KI.
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const fail = (status, msg) => Object.assign(new Error(msg), { status });
const line = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
// maxTokens enthält auch das Nachdenken des Modells
export const UMFANG = { klein: { karten: 10, maxTokens: 8000 }, mittel: { karten: 25, maxTokens: 16000 }, gross: { karten: 50, maxTokens: 32000 } };
const SYSTEM = `Du lieferst Wissen für einen Zettelkasten. Eine kleinere KI arbeitet später ohne dich damit weiter, erklärt daraus und macht Podcasts.
Schreibe Deutsch, maximal dicht: ein Gedanke pro Karte, Definition, Begründung und Abgrenzung in zwei bis vier Sätzen, keine Einleitungen, keine Wiederholungen.
Umschreibe Werke in eigenen Worten, keine längeren Zitate. quelle: Autor und Werk, nur wenn du sicher bist, sonst leer. Erfinde keine Seitenzahlen.
links: Nummern verwandter Karten dieses Pakets. fragen: höchstens zwei Verständnisfragen je Karte.
kapitel: Reihenfolge, in der man das Thema Schritt für Schritt erklärt, mit den Kartennummern.
Lass aus, was in der Liste der vorhandenen Karten steht.`;
const str = { type: 'string' }, arr = items => ({ type: 'array', items }), obj = properties => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const SCHEMA = obj({
  karten: arr(obj({ nr: { type: 'integer' }, titel: str, aussage: str, beispiel: str, themen: arr(str), links: arr({ type: 'integer' }), quelle: str, fragen: arr(str) })),
  kapitel: arr(obj({ titel: str, karten: arr({ type: 'integer' }) }))
});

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

/** dir: Ordner für Pakete und Kosten · keyFile: Datei mit dem Claude-Schlüssel · limit und preis in US-Dollar, preis je Million Tokens */
export function createWissen({ dir, keyFile, model = 'claude-opus-5-6', preis = { input: 4, output: 20 }, limit = 5, fetch = globalThis.fetch, now = Date.now }) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const costFile = join(dir, 'wissen-kosten.json'), offen = new Map(); let reserviert = 0;
  const write = (f, v) => { writeFileSync(f + '.tmp', JSON.stringify(v), { mode: 0o600 }); renameSync(f + '.tmp', f); };
  const read = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
  const monat = () => new Date(now()).toISOString().slice(0, 7), usd = (i, o) => (i * preis.input + o * preis.output) / 1e6;
  const verbraucht = () => (read(costFile) || {})[monat()] || 0;
  const buchen = n => write(costFile, { ...read(costFile), [monat()]: verbraucht() + n });

  function karten(raw, v, id) {
    const { themen } = v, datum = new Date(now()).toISOString();
    const erlaubt = new Set(themen), nr = new Map(raw.karten.map((k, i) => [k.nr, `w-${id.slice(0, 8)}-${i + 1}`]));
    const ids = (list, self) => [...new Set(list.map(n => nr.get(n)).filter(x => x && x !== self))];
    return {
      karten: raw.karten.map((k, i) => {
        const kid = `w-${id.slice(0, 8)}-${i + 1}`, tags = k.themen.filter(t => erlaubt.has(t)), q = line(k.quelle, 200);
        return { id: kid, title: line(k.titel, 120), body: k.aussage.trim() + (k.beispiel.trim() ? `\n\nBeispiel: ${k.beispiel.trim()}` : ''), tags: tags.length ? tags : themen, links: ids(k.links, kid), source: `${q ? q + ' · ' : ''}aus Claudes Wissen, nicht nachgeschlagen`, fragen: k.fragen.map(f => line(f, 300)),
          // Woher die Karte kommt: damit man später nachsehen und sie an einem Werk belegen kann
          herkunft: { art: 'claude', stand: 'zusammengefasst', datum, frage: v.frage, anfrage: v.gesendet, modell: model, paket: id, werk: q } };
      }),
      kapitel: raw.kapitel.map(k => ({ titel: line(k.titel, 120), karten: ids(k.karten) }))
    };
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
      const hoechstens = usd(Buffer.byteLength(SYSTEM + gesendet + JSON.stringify(SCHEMA)) + 2000, u.maxTokens), id = randomUUID();
      for (const [k, v] of offen) if (v.bis < now()) offen.delete(k);
      offen.set(id, { frage: f, gesendet, hoechstens, themen: namen, maxTokens: u.maxTokens, bis: now() + 30 * 60e3 });
      return { id, gesendet, hoechstens, karten: u.karten, uebrig: Math.max(0, limit - verbraucht() - reserviert) };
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
            body: JSON.stringify({ model, max_tokens: v.maxTokens, stream: true, system: SYSTEM, messages: [{ role: 'user', content: v.gesendet }], output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } } }) });
        } catch { throw fail(503, 'Claude ist gerade nicht erreichbar.'); }
        if (!res.ok) throw fail(502, `Claude antwortet mit Fehler ${res.status}.`);
        kosten = v.hoechstens; // bis der echte Verbrauch bekannt ist
        let a; try { a = await readStream(res); } catch { throw fail(502, 'Die Verbindung zu Claude ist abgebrochen.'); }
        if (a.stop) kosten = usd(a.input, a.output);
        if (a.stop === 'refusal') throw fail(422, 'Claude hat diese Anfrage abgelehnt.');
        if (a.stop !== 'end_turn') throw fail(502, 'Die Antwort von Claude ist unvollständig.');
        let p; try { p = karten(JSON.parse(a.text), v, id); } catch { throw fail(502, 'Die Antwort von Claude ist nicht lesbar.'); }
        const paket = { id, ...p, kosten }; write(join(dir, `paket-${id}.json`), paket);
        return paket;
      } finally { reserviert -= v.hoechstens; if (kosten) buchen(kosten); }
    },
    /** Schon bezahltes Paket erneut lesen, etwa nach einem Neustart */
    paket(id) { const p = /^[0-9a-f-]{36}$/.test(id) && read(join(dir, `paket-${id}.json`)); if (!p) throw fail(404, 'Paket nicht gefunden.'); return p; },
    kosten: () => ({ monat: monat(), verbraucht: verbraucht(), limit })
  };
}
