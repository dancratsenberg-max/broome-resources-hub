// Hub Alerts service worker: shows a pushed alert as a notification and opens the Hub when tapped.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Hub Alert', { body: d.body || '', data: { url: d.url || '/alerts/' }, tag: 'hub-alert-' + Date.now(), requireInteraction: !!d.urgent }));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.openWindow(e.notification.data.url)); });
