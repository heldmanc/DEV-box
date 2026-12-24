// Schräg fotografierte Bilder gerade ziehen: vier Ecken im Foto → Rechteck. Reine Rechenwege, ohne Browser testbar.
/** Ecken als [links oben, rechts oben, rechts unten, links unten], je { x, y }. Sinnvoll, wenn sie ein Viereck ohne Knick und ohne Überkreuzung bilden */
export function gueltig(e) {
  const k = e.map((p, i) => { const a = e[(i + 1) % 4], b = e[(i + 2) % 4]; return (a.x - p.x) * (b.y - a.y) - (a.y - p.y) * (b.x - a.x); });
  return k.every(v => v > 0) && e.reduce((s, p, i) => { const a = e[(i + 1) % 4]; return s + p.x * a.y - a.x * p.y; }, 0) / 2 > 400;
}
/** Größe des Ergebnisses: Kantenlängen im Foto, bei bekannten Maßen deren Verhältnis, wenn es ungefähr passt */
export function groesse(e, max = 2000, b, h) {
  const l = (p, q) => Math.hypot(p.x - q.x, p.y - q.y); let w = (l(e[0], e[1]) + l(e[3], e[2])) / 2, v = (l(e[0], e[3]) + l(e[1], e[2])) / 2;
  if (b > 0 && h > 0 && Math.abs(Math.log(b / h / (w / v))) < .3) v = w * h / b;
  const s = Math.min(1, max / Math.max(w, v)); return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(v * s)) };
}
/** Abbildung Ergebnis → Foto als 8 Zahlen */
export function abbildung(e, w, h) {
  const m = [[0, 0], [w, 0], [w, h], [0, h]].flatMap(([x, y], i) => [[x, y, 1, 0, 0, 0, -x * e[i].x, -y * e[i].x, e[i].x], [0, 0, 0, x, y, 1, -x * e[i].y, -y * e[i].y, e[i].y]]);
  for (let i = 0; i < 8; i++) {
    const p = m.slice(i).reduce((b, z, k) => Math.abs(z[i]) > Math.abs(m[b][i]) ? i + k : b, i); [m[i], m[p]] = [m[p], m[i]];
    for (let k = 0; k < 8; k++) if (k !== i) { const f = m[k][i] / m[i][i]; if (f) for (let j = i; j < 9; j++) m[k][j] -= f * m[i][j]; }
  }
  return m.map((z, i) => z[8] / z[i]);
}
/** RGBA-Punkte des Fotos → RGBA-Punkte des geraden Bilds, mit weichen Übergängen */
export function entzerre(q, qw, qh, e, w, h) {
  const [a, b, c, d, f, g, i, j] = abbildung(e, w, h), out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
    const X = x + .5, Y = y + .5, n = i * X + j * Y + 1, u = Math.max(0, Math.min(qw - 1.001, (a * X + b * Y + c) / n - .5)), v = Math.max(0, Math.min(qh - 1.001, (d * X + f * Y + g) / n - .5)), ux = u | 0, vy = v | 0, fx = u - ux, fy = v - vy, p = (vy * qw + ux) * 4, z = p + qw * 4;
    for (let k = 0; k < 3; k++) out[o + k] = (q[p + k] * (1 - fx) + q[p + 4 + k] * fx) * (1 - fy) + (q[z + k] * (1 - fx) + q[z + 4 + k] * fx) * fy;
    out[o + 3] = 255;
  }
  return out;
}
