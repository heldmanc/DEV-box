// Baustein „startseite“, Teil Mac: Jeder Ordner mit app.json ist eine App und steht ohne weiteren Eintrag auf der Startseite.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const text = (v, max) => typeof v === 'string' && v.trim() && v.length <= max;
/** Fehler einer app.json als Liste, leer = in Ordnung */
export function pruefeAngaben(a) {
  return [
    !/^[a-z][a-z0-9-]{1,30}$/.test(a?.id || '') && 'id: kleine Buchstaben, Ziffern und Bindestrich',
    !text(a?.name, 30) && 'name: 1 bis 30 Zeichen',
    !text(a?.icon, 200) && 'icon: ein Emoji oder ein Pfad ab /',
    !text(a?.bereich, 30) && 'bereich fehlt (zum Filtern)',
    !/^\d{4}-\d{2}-\d{2}$/.test(a?.seit || '') && 'seit: Datum als 2026-12-24',
    a?.url !== undefined && !/^(\/(?!\/)|https:\/\/)/.test(a.url) && 'url: Pfad ab / oder https-Adresse',
    a?.beschreibung !== undefined && !text(a.beschreibung, 120) && 'beschreibung: höchstens 120 Zeichen'
  ].filter(Boolean);
}

/** Eine kaputte App darf die Startseite nicht lahmlegen: sie fehlt in der Liste und steht in fehler */
export function liesApps(dir) {
  const apps = [], fehler = [];
  for (const d of existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory()) : []) {
    const f = join(dir, d.name, 'app.json');
    if (!existsSync(f)) continue;
    try {
      const a = JSON.parse(readFileSync(f, 'utf8')), p = pruefeAngaben(a);
      if (a.id !== d.name) p.push('id muss wie der Ordner heißen');
      if (p.length) throw new Error(p.join('; '));
      apps.push({ url: `/${a.id}/`, ...a });
    } catch (e) { fehler.push(`${d.name}: ${e.message}`); }
  }
  return { apps, fehler };
}

/** Für die Tests jeder App: Lässt sie sich mit eigenem Namen und Symbol auf den Home-Bildschirm legen? */
export function pruefeHomescreen(ordner, id) {
  const p = [], html = existsSync(join(ordner, 'index.html')) ? readFileSync(join(ordner, 'index.html'), 'utf8') : '';
  const link = rel => new RegExp(`<link[^>]*rel="${rel}"[^>]*>`).exec(html)?.[0]?.match(/href="([^"]+)"/)?.[1];
  const datei = h => h && join(ordner, h.replace(`/${id}/`, '').replace(/^\.\//, '').split('?')[0]);
  const m = datei(link('manifest')), symbol = datei(link('apple-touch-icon'));
  if (!symbol || !/\.png$/.test(symbol) || !existsSync(symbol)) p.push('apple-touch-icon (PNG, 180 × 180) fehlt');
  if (!m || !existsSync(m)) return [...p, 'manifest fehlt'];
  const j = JSON.parse(readFileSync(m, 'utf8')), innen = v => new URL(v || './', `https://x/${id}/m`).pathname.startsWith(`/${id}/`);
  if (!j.name) p.push('manifest: name fehlt');
  if (j.display !== 'standalone') p.push('manifest: display muss standalone sein');
  if (!innen(j.start_url) || !innen(j.scope)) p.push(`manifest: start_url und scope müssen in /${id}/ liegen, sonst öffnet das Symbol die falsche App`);
  return p;
}
