self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

const CONTROL_ACTIONS = new Set(['prev', 'toggle', 'next', 'stop', 'toggle-radio']);

self.addEventListener('notificationclick', (event) => {
  const action = event.action || '';
  const data = event.notification.data || {};
  const source = data.source === 'audio' ? 'audio' : 'radio';
  const rawUrl =
    typeof data.url === 'string' && data.url.trim()
      ? data.url.trim()
      : source === 'audio'
        ? './?route=audio'
        : './?route=live-fm';
  const normalizedRelative = rawUrl.startsWith('/') ? `.${rawUrl}` : rawUrl;
  const scopeBase = self.registration?.scope || `${self.location.origin}/`;
  const targetUrl = new URL(normalizedRelative, scopeBase).href;

  // Handle playback control actions inline without forcing tab reload or dismissing pinned bar
  if (CONTROL_ACTIONS.has(action)) {
    if (action === 'stop') {
      event.notification.close();
    }
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
        if (windowClients.length > 0) {
          for (const client of windowClients) {
            client.postMessage({
              type: 'UC_MEDIA_ACTION',
              source,
              action,
            });
          }
          return undefined;
        }
        if (action !== 'stop' && self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
    );
    return;
  }

  // Body tap or "Open" button focuses/opens the corresponding player route
  if (!data.pinned) {
    event.notification.close();
  }
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          client.postMessage({
            type: 'UC_MEDIA_ACTION',
            source,
            action: 'open',
          });
          if ('navigate' in client && client.url !== targetUrl) {
            client.navigate(targetUrl).catch(() => {});
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
