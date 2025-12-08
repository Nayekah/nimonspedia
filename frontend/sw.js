
console.log('[Service Worker] Loaded');

// Listen for push events
self.addEventListener('push', function(event) {
  console.log('[Service Worker] Push notification received', event);

  if (!event.data) {
    console.log('[Service Worker] Push event but no data');
    return;
  }

  try {
    const data = event.data.json();
    console.log('[Service Worker] Push notification data:', data);

    const options = {
      body: data.body,
      icon: data.icon || '/public/images/logo.png',
      badge: data.badge || '/public/images/badge.png',
      vibrate: [200, 100, 200],
      tag: data.data?.type || 'default',
      requireInteraction: false,
      data: {
        url: data.url || '/',
        ...data.data
      }
    };

    // Send message to all clients (open pages) to show in-page toast
    event.waitUntil(
      Promise.all([
        // Show browser notification
        self.registration.showNotification(data.title, options),
        // Send message to clients for in-page toast
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
          clients.forEach(client => {
            client.postMessage({
              type: 'PUSH_RECEIVED',
              notification: {
                title: data.title,
                body: data.body,
                icon: data.icon || '/public/images/logo.png',
                url: data.url || '/',
                data: data.data
              }
            });
          });
        })
      ])
    );
  } catch (error) {
    console.error('[Service Worker] Error showing notification:', error);
  }
});

// Listen for notification clicks
self.addEventListener('notificationclick', function(event) {
  console.log('[Service Worker] Notification clicked:', event.notification.tag);
  
  event.notification.close();

  const urlToOpen = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(function(clientList) {
        // Check if there's already a window open
        for (let i = 0; i < clientList.length; i++) {
          const client = clientList[i];
          if (client.url === new URL(urlToOpen, self.location.origin).href && 'focus' in client) {
            return client.focus();
          }
        }
        
        // If no window is open, open a new one
        if (clients.openWindow) {
          return clients.openWindow(urlToOpen);
        }
      })
  );
});

// Listen for notification close
self.addEventListener('notificationclose', function(event) {
  console.log('[Service Worker] Notification closed:', event.notification.tag);
});

self.addEventListener('install', function(event) {
  console.log('[Service Worker] Installing...');
  self.skipWaiting();
});

// Activate event
self.addEventListener('activate', function(event) {
  console.log('[Service Worker] Activating...');
  event.waitUntil(clients.claim());
});
