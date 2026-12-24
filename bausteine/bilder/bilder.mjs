// Baustein „bilder“: Fotos einer App als Dateien auf dem Mac. Liegt neben daten/, damit nicht jede Sicherung vor einem Update alle Bilder kopiert.
import { mkdir, open, readFile, readdir, rename, unlink } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';

export const MAX_BILD = 8_000_000, MAX_ANZAHL = 1000;
const APP = /^[a-z][a-z0-9-]{0,30}$/, NAME = /^[a-z0-9][a-z0-9-]{3,60}$/;
const fail = (status, msg) => Object.assign(new Error(msg), { status });
/** Art am Inhalt erkennen, nie am Namen. SVG und HTML kommen so nicht durch */
export const art = b => b.length < 12 ? '' : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'image/jpeg' : b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ? 'image/png' : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : '';

export function createBilder(dir) {
  const ort = (app, name) => { if (!APP.test(app) || !NAME.test(name)) throw fail(400, 'Name ungültig'); return join(dir, app, name); };
  return {
    async speichere(app, name, inhalt) {
      const f = ort(app, name); if (!art(inhalt)) throw fail(415, 'Das ist kein Bild (JPEG, PNG oder WebP)');
      await mkdir(join(dir, app), { recursive: true, mode: 0o700 });
      const da = await readdir(join(dir, app)); if (!da.includes(name) && da.length >= MAX_ANZAHL) throw fail(507, 'Es sind schon zu viele Bilder gespeichert');
      const tmp = `${f}.${randomBytes(4).toString('hex')}.tmp`, h = await open(tmp, 'wx', 0o600);
      try { await h.writeFile(inhalt); await h.sync(); } catch (e) { await h.close(); await unlink(tmp).catch(() => {}); throw e; }
      await h.close(); await rename(tmp, f);
    },
    async lies(app, name) { const f = ort(app, name); try { const inhalt = await readFile(f); return { inhalt, typ: art(inhalt) }; } catch (e) { if (e.code === 'ENOENT') throw fail(404, 'Bild nicht gefunden'); throw e; } },
    async loesche(app, name) { await unlink(ort(app, name)).catch(e => { if (e.code !== 'ENOENT') throw e; }); }
  };
}
