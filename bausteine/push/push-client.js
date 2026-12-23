// Baustein „push“ für die Oberfläche. Als <script> laden → self.AppPush, oder import './push-client.js'.
// const push = AppPush({ api: 'api/push' });  await push.state();  await push.on({ person, erledigt: true });  await push.off();
(function (root) {
  root.AppPush = function ({ api = 'api/push', fetch = (...a) => root.fetch(...a) } = {}) {
    const nav = root.navigator, ios = /iPhone|iPad/.test(nav.userAgent), installed = nav.standalone === true || root.matchMedia('(display-mode: standalone)').matches;
    const call = async (method, body, path = '') => {
      const r = await fetch(api + path, { method, credentials: 'same-origin', ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'HTTP ' + r.status);
      return r.json();
    };
    const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const reg = async () => nav.serviceWorker.ready;
    const current = async () => (await reg()).pushManager.getSubscription();
    const supported = () => 'serviceWorker' in nav && 'PushManager' in root && 'Notification' in root;
    return {
      /** 'geht-nicht' | 'erst-installieren' (iPhone im Safari-Tab) | 'gesperrt' | 'aus' | 'an' */
      async state() {
        if (!supported()) return ios && !installed ? 'erst-installieren' : 'geht-nicht';
        if (Notification.permission === 'denied') return 'gesperrt';
        if (!await nav.serviceWorker.getRegistration()) return 'geht-nicht';
        return Notification.permission === 'granted' && await current() ? 'an' : 'aus';
      },
      /** Direkt aus einem Tippen heraus aufrufen, sonst fragt das iPhone nicht */
      async on(info) {
        if (await Notification.requestPermission() !== 'granted') throw new Error('Benachrichtigungen sind nicht erlaubt. Du kannst sie in den Handy-Einstellungen bei dieser App einschalten.');
        const { key } = await call('GET'), pm = (await reg()).pushManager;
        let s = await pm.getSubscription();
        if (s && b64(s.options.applicationServerKey) !== key) { await s.unsubscribe(); s = null; } // Server wurde neu aufgesetzt
        s = s || await pm.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
        await call('POST', { subscription: s.toJSON(), info });
      },
      async off() { const s = await current(); if (!s) return; await call('DELETE', { endpoint: s.endpoint }); await s.unsubscribe(); },
      async test() { const s = await current(); return (await call('POST', { endpoint: s.endpoint }, '/test')).sent; }
    };
  };
})(typeof self !== 'undefined' ? self : globalThis);
