// Baustein „anmeldung“: eigene Geräte ohne Code erkennen.
// „tailscale serve“ schreibt in jede Anfrage, welches Tailscale-Konto sie schickt, und entfernt gefälschte Angaben.
// Gilt nur, wenn der Server ausschließlich auf 127.0.0.1 hört. Der Code bleibt als zweiter Weg für alle anderen.

/** Konto des Macs aus „tailscale status --json“. Bei einem Gerät mit Tag gibt es keins → null */
export function besitzer(status) {
  const s = typeof status === 'string' ? JSON.parse(status) : status;
  if (s?.Self?.Tags?.length) return null;
  const login = s?.User?.[s?.Self?.UserID]?.LoginName;
  return login && login.includes('@') ? login.toLowerCase() : null;
}

const lokal = a => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';

/** eigentuemer: Konto mit vollem Zugang. gaeste: { 'sie@example.com': ['haushalt'] }, nur nach Christians Okay.
 *  → wer(req): { id, name, scope } oder null (dann gilt weiter Cookie, Schlüssel oder Code) */
export function createAnmeldung({ eigentuemer, gaeste = {} }) {
  const ich = eigentuemer?.toLowerCase(), erlaubt = new Map(Object.entries(gaeste).map(([k, v]) => [k.toLowerCase(), v]));
  return function wer(req) {
    const h = req.headers, host = String(h.host || '').toLowerCase();
    if (!lokal(req.socket.remoteAddress) || !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.ts\.net(:\d+)?$/.test(host) || h['tailscale-funnel-request']) return null;
    // Fremde Webseiten dürfen das Konto nicht mitbenutzen, auch keine freigegebenen: die brauchen ihren eigenen Schlüssel
    if (h.origin ? h.origin !== `https://${host}` : !['GET', 'HEAD'].includes(req.method)) return null;
    const login = String(h['tailscale-user-login'] || '').toLowerCase();
    if (!login) return null;
    const scope = login === ich ? ['*'] : erlaubt.get(login);
    return scope ? { id: 'ts:' + login, name: login, scope } : null;
  };
}
