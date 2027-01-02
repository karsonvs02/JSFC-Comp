// Shows phone notifications, even when Tally is closed.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json().data ?? {}; } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'Tally',
    {body: d.body || '', icon: 'icon-192.png', tag: d.tag || 'tally'}));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true})
    .then(open => open[0] ? open[0].focus() : self.clients.openWindow(self.registration.scope)));
});
