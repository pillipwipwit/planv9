const CACHE_NAME = 'planificateur-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap'
];

// Install - cache assets
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// Activate - clean old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch - cache first, then network
self.addEventListener('fetch', event => {
  // Skip non-GET and cross-origin proxy/API requests
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.hostname.includes('allorigins') || url.hostname.includes('corsproxy')) return;
  if (url.hostname.includes('googleapis.com') || url.hostname.includes('accounts.google.com')) return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      const networkFetch = fetch(event.request).then(response => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => cached);
      return cached || networkFetch;
    })
  );
});

// Handle notification clicks
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const data = event.notification.data || {};

  if (event.action === 'whatsapp' && data.waUrl) {
    event.waitUntil(clients.openWindow(data.waUrl));
  } else if (event.action === 'done' && data.taskId) {
    // Send message to client to mark task done
    event.waitUntil(
      clients.matchAll({ type: 'window' }).then(windowClients => {
        windowClients.forEach(client => client.postMessage({ type: 'markDone', taskId: data.taskId }));
        if (windowClients.length > 0) windowClients[0].focus();
      })
    );
  } else {
    // Default: focus the app
    event.waitUntil(
      clients.matchAll({ type: 'window' }).then(windowClients => {
        if (windowClients.length > 0) return windowClients[0].focus();
        return clients.openWindow('./');
      })
    );
  }
});
