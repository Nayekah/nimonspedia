// Service Worker for Push Notifications
// Nimonspedia - Auction & Chat Notifications

const CACHE_NAME = 'nimonspedia-v1';
const urlsToCache = [
  '/',
  '/index.html',
  '/favicon.ico',
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('[SW] Installing service worker...');
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[SW] Caching app shell');
      return cache.addAll(urlsToCache);
    })
  );
  self.skipWaiting();
});

// Activate event - clean old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating service worker...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[SW] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  return self.clients.claim();
});

// Fetch event - serve from cache when offline (only for same-origin requests)
self.addEventListener('fetch', (event) => {
  if (event.request.url.startsWith(self.location.origin)) {
    event.respondWith(
      caches.match(event.request).then((response) => {
        return response || fetch(event.request);
      })
    );
  }
  // External requests are handled normally without caching
});

// Push event - handle incoming push notifications
self.addEventListener('push', (event) => {
  console.log('[SW] Push notification received:', event);

  let notification = {
    title: 'Nimonspedia',
    body: 'You have a new notification',
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    vibrate: [200, 100, 200],
    tag: 'nimonspedia-notification',
    requireInteraction: false,
  };

  if (event.data) {
    try {
      const data = event.data.json();
      notification = {
        ...notification,
        title: data.title || notification.title,
        body: data.body || notification.body,
        icon: data.icon || notification.icon,
        tag: data.tag || notification.tag,
        data: data.data || {},
      };

      // Add action buttons based on notification type
      if (data.type === 'auction') {
        notification.actions = [
          { action: 'view', title: 'Lihat Lelang', icon: '/favicon.ico' },
          { action: 'close', title: 'Tutup' },
        ];
      } else if (data.type === 'chat') {
        notification.actions = [
          { action: 'view', title: 'Buka Chat', icon: '/favicon.ico' },
          { action: 'close', title: 'Tutup' },
        ];
      } else if (data.type === 'order') {
        notification.actions = [
          { action: 'view', title: 'Lihat Order', icon: '/favicon.ico' },
          { action: 'close', title: 'Tutup' },
        ];
      }
    } catch (error) {
      console.error('[SW] Error parsing push data:', error);
    }
  }

  event.waitUntil(
    self.registration.showNotification(notification.title, notification)
  );
});

// Notification click event - handle user interaction
self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification clicked:', event.action, event.notification.tag);

  event.notification.close();

  if (event.action === 'close') {
    return;
  }

  // Handle "view" action or notification click
  const urlToOpen = getUrlFromNotification(event.notification);

  event.waitUntil(
    clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // Check if there's already a window open
        for (const client of clientList) {
          if (client.url === urlToOpen && 'focus' in client) {
            return client.focus();
          }
        }
        // Open new window if no matching window found
        if (clients.openWindow) {
          return clients.openWindow(urlToOpen);
        }
      })
  );
});

// Helper function to get URL from notification data
function getUrlFromNotification(notification) {
  const data = notification.data || {};
  const baseUrl = self.location.origin;

  if (data.type === 'auction' && data.auctionId) {
    return `${baseUrl}/auction/${data.auctionId}`;
  } else if (data.type === 'chat' && data.storeId) {
    return `${baseUrl}/chat?store_id=${data.storeId}`;
  } else if (data.type === 'order' && data.orderId) {
    return `${baseUrl}/order-history`;
  } else if (data.url) {
    return `${baseUrl}${data.url}`;
  }

  return baseUrl;
}

// Background sync for offline actions (optional enhancement)
self.addEventListener('sync', (event) => {
  console.log('[SW] Background sync:', event.tag);
  if (event.tag === 'sync-notifications') {
    event.waitUntil(syncNotifications());
  }
});

async function syncNotifications() {
  try {
    // Implement background sync logic if needed
    console.log('[SW] Syncing notifications...');
  } catch (error) {
    console.error('[SW] Error syncing notifications:', error);
  }
}
