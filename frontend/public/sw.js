const CACHE_NAME = 'nexus-cache-v4';
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json'
];

self.addEventListener('install', (event) => {
  self.skipWaiting(); // Force the waiting service worker to become the active service worker
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(urlsToCache))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName); // Delete old caches
          }
        })
      );
    }).then(() => self.clients.claim()) // Claim clients immediately
  );
});

self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);
  const isHttpRequest =
    requestUrl.protocol === 'http:' || requestUrl.protocol === 'https:';
  const isSameOrigin = requestUrl.origin === self.location.origin;
  const isApiRequest =
    isSameOrigin &&
    /^\/api(?:\/|$)/.test(requestUrl.pathname);

  if (
    event.request.method !== 'GET' ||
    !isHttpRequest ||
    !isSameOrigin ||
    isApiRequest
  ) {
    return;
  }

  event.respondWith((async () => {
    try {
      const response = await fetch(event.request);

      if (response.status === 200 && response.type === 'basic') {
        try {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(event.request, response.clone());
        } catch (cacheError) {
          console.warn('Service worker could not cache response:', cacheError);
        }
      }

      return response;
    } catch (networkError) {
      try {
        const cachedResponse = await caches.match(event.request);
        if (cachedResponse) {
          return cachedResponse;
        }
      } catch (cacheError) {
        console.error('Service worker cache lookup failed:', cacheError);
      }

      console.warn('Service worker request failed:', networkError);
      return new Response('Network unavailable and resource is not cached.', {
        status: 503,
        statusText: 'Service Unavailable',
      });
    }
  })());
});
