const CACHE_NAME = 'chatso-v20';
const GAMES_CACHE_NAME = 'chatso-games-v18';
const CONVEX_URL = 'https://accomplished-caiman-728.convex.cloud';
const STATIC_ASSETS = [
  '/manifest.webmanifest',
  '/favicon.png',
  '/favicon.ico',
  '/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/icons/launch-icon.png',
  '/icons/badge-96.png',
  '/icons/badge-72.png',
  '/games/shared/GameBridge.js',
  '/games/shared/SoundFX.js',
  '/games/shared/SnapshotRenderer.js',
  '/games/flagged/prompts.js',
];

// Install: pre-cache lightweight core shell assets and shared game modules (never all game HTMLs upfront)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Activate: clean up old caches and ensure '/' app shell is cached for offline PWA boot
self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      caches.keys().then((keys) => {
        return Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== GAMES_CACHE_NAME)
            .map((key) => caches.delete(key))
        );
      }),
      caches.open(CACHE_NAME).then((cache) => {
        return fetch(new Request('/', { cache: 'no-cache' }))
          .then((response) => {
            if (response && response.status === 200) {
              return cache.put('/', response);
            }
          })
          .catch(() => {
            // Offline during activation: keep existing flow non-fatal
          });
      }),
    ])
  );
  self.clients.claim();
});

// Helper: fetch a /games/ asset, store 200 responses in GAMES_CACHE_NAME, and fall back to ignoreSearch cache offline
function fetchAndCacheGame(request) {
  return fetch(request)
    .then((networkResponse) => {
      if (networkResponse && networkResponse.status === 200) {
        const clone = networkResponse.clone();
        caches.open(GAMES_CACHE_NAME).then((cache) => cache.put(request, clone));
        return networkResponse;
      }
      if (networkResponse && networkResponse.status >= 500) {
        return caches
          .match(request, { ignoreSearch: true })
          .then((fallback) => fallback || networkResponse);
      }
      return networkResponse;
    })
    .catch(() => caches.match(request, { ignoreSearch: true }));
}

// Fetch handler: lightweight offline-capable caching for shell, hashed bundles, and on-demand games
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Bypass caching for APIs, sockets, cloud uploads, and Convex
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/socket.io/') ||
    url.pathname.startsWith('/uploads/') ||
    url.hostname.includes('convex.cloud')
  ) {
    return;
  }

  // 0. HTML5 Games (/games/): On-demand offline caching with zero repeat data for versioned URLs
  if (url.pathname.startsWith('/games/')) {
    const hasVersionQuery = url.searchParams.has('v') || Boolean(url.search);
    event.respondWith(
      hasVersionQuery
        ? caches.match(event.request, { ignoreSearch: false }).then((exactCached) => {
            return exactCached || fetchAndCacheGame(event.request);
          })
        : fetchAndCacheGame(event.request)
    );
    return;
  }

  // 1. Navigation / HTML requests: NETWORK-FIRST
  // Guarantees user receives the latest bundle and never gets stuck on stale HTML with broken JS chunks
  if (event.request.mode === 'navigate' || event.request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            const isSameOriginHtml =
              url.origin === self.location.origin &&
              networkResponse.headers.get('content-type')?.includes('text/html');
            const rootClone = isSameOriginHtml ? networkResponse.clone() : null;
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
              if (rootClone) {
                cache.put('/', rootClone);
              }
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // Only if offline, fall back to cached page or root '/' app shell
          return caches.match(event.request).then((cached) => cached || caches.match('/'));
        })
    );
    return;
  }

  // 2. Static hashed assets (JS/CSS in /assets/): CACHE-FIRST
  // Vite asset filenames are content-hashed, so cached bundles use zero repeat mobile data
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // 3. Other static assets (icons, manifest)
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return cached || fetch(event.request).then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      });
    })
  );
});

async function callConvexMutation(path, args) {
  const res = await fetch(`${CONVEX_URL}/api/mutation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, args, format: 'json' }),
  });
  if (!res.ok) {
    throw new Error(`Convex mutation ${path} failed: ${res.status}`);
  }
  return res.json();
}

async function closeNotificationsForChat(senderId, tag) {
  if (!self.registration || typeof self.registration.getNotifications !== 'function') {
    return;
  }
  try {
    const notifications = await self.registration.getNotifications();
    for (const n of notifications) {
      if ((tag && n.tag === tag) || (senderId && n.data && n.data.senderId === senderId)) {
        n.close();
      }
    }
  } catch {
    // Ignore notification cleanup errors
  }
}

async function openOrFocusChatWindow(data) {
  const isCall = data.type === 'CALL';
  const targetUrl = data.url || (isCall ? '/#calls' : (data.senderId ? `/#chat=${data.senderId}` : '/'));
  const clientList = await clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clientList) {
    if (client.url.includes(self.location.origin) && 'focus' in client) {
      if (isCall && 'postMessage' in client) {
        client.postMessage({
          type: 'CALL_NOTIFICATION_CLICK',
          callId: data.callId,
          callerId: data.callerId,
        });
      } else if (data.senderId && 'postMessage' in client) {
        client.postMessage({
          type: 'NOTIFICATION_CLICK',
          senderId: data.senderId,
        });
      }
      return client.focus();
    }
  }
  if (clients.openWindow) {
    return clients.openWindow(targetUrl);
  }
}

// 4. Background Web Push Handler: wakes up the Service Worker even when the app/browser is completely closed
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (err) {
    data = { title: 'Chat.SO', body: event.data ? event.data.text() : 'New notification' };
  }

  const title = data.title || 'Chat.SO';
  const isCall = data.type === 'CALL';

  const options = {
    body: data.body || (isCall ? 'Incoming call...' : 'New message received'),
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    tag: data.tag || (isCall ? 'chatso-incoming-call' : `chat-${data.senderId || 'general'}`),
    renotify: true,
    requireInteraction: isCall,
    vibrate: isCall ? [500, 250, 500, 250, 500, 250, 500] : (data.silent ? undefined : [200, 100, 200]),
    actions: isCall
      ? [
          { action: 'answer', title: 'Answer' },
          { action: 'decline', title: 'Decline' },
        ]
      : [
          {
            action: 'reply',
            type: 'text',
            title: 'Reply',
            placeholder: 'Type a reply...',
          },
          {
            action: 'mark_read',
            title: 'Mark as read',
          },
        ],
    data: {
      ...data,
      url: data.url || (isCall ? '/#calls' : (data.senderId ? `/#chat=${data.senderId}` : '/')),
    },
  };

  event.waitUntil(
    self.registration.showNotification(title, options).catch(() => {
      const { actions: _actions, ...fallbackOptions } = options;
      return self.registration.showNotification(title, fallbackOptions);
    })
  );
});

// 5. Notification click handler: opens or focuses the Chat.SO window, or handles inline Reply / Mark as Read
self.addEventListener('notificationclick', (event) => {
  const data = event.notification.data || {};
  const tag = event.notification.tag;
  event.notification.close();

  if (event.action === 'decline') {
    event.waitUntil(closeNotificationsForChat(data.senderId, tag));
    return;
  }

  if (event.action === 'mark_read') {
    event.waitUntil(
      (async () => {
        await closeNotificationsForChat(data.senderId, tag);
        try {
          if (data.conversationId && data.targetUserId) {
            await callConvexMutation('messages:markAsRead', {
              conversationId: data.conversationId,
              currentUserId: data.targetUserId,
            });
          } else if (data.senderId && data.targetUserId) {
            await callConvexMutation('messages:markConversationAsRead', {
              currentUserId: data.targetUserId,
              peerId: data.senderId,
            });
          }
        } catch (err) {
          console.warn('[sw.js] mark_read mutation failed:', err);
        }
      })()
    );
    return;
  }

  if (event.action === 'reply') {
    const replyText = (event.reply || '').trim();
    if (replyText && data.conversationId && data.targetUserId) {
      event.waitUntil(
        (async () => {
          await closeNotificationsForChat(data.senderId, tag);
          try {
            const clientMessageId =
              typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                ? crypto.randomUUID()
                : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

            await callConvexMutation('messages:sendMessage', {
              conversationId: data.conversationId,
              senderId: data.targetUserId,
              clientMessageId,
              content: replyText,
              ...(data.messageId ? { replyToId: data.messageId } : {}),
            });
            await callConvexMutation('messages:markAsRead', {
              conversationId: data.conversationId,
              currentUserId: data.targetUserId,
            });
            await closeNotificationsForChat(data.senderId, tag);
          } catch (err) {
            console.warn('[sw.js] Inline reply failed, opening chat window:', err);
            await openOrFocusChatWindow(data);
          }
        })()
      );
      return;
    }
  }

  event.waitUntil(
    Promise.all([
      closeNotificationsForChat(data.senderId, tag),
      openOrFocusChatWindow(data),
    ])
  );
});

self.addEventListener('notificationclose', (event) => {
  // Notification dismissed by user or OS
});
