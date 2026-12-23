// Baustein „push“ für den Service Worker: importScripts('push-sw.js') in der sw.js der App.
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch (x) {}
  // iPhone verlangt, dass jede Nachricht sichtbar ist
  e.waitUntil(self.registration.showNotification(m.title || 'Neuigkeiten', { body: m.body || '', tag: m.tag, icon: m.icon || 'icons/icon-192.png', data: { url: m.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data || {}).url || './', self.registration.scope);
  if (url.origin !== location.origin) return;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const w = l.find(c => c.url.startsWith(self.registration.scope)); return w ? w.focus() : self.clients.openWindow(url.href); }));
});
