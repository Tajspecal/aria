const CACHE_NAME = 'aria-static-v1'; // Bump when shipping changes to cached static assets.
const STATIC_PREFIX = new URL('/static/interface/', self.location.origin).pathname;
const CACHEABLE_EXTENSIONS = /\.(?:css|js|png|svg|webp|jpe?g|ico|woff2?|ttf|glb)$/i;

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames
          .filter((name) => name.startsWith('aria-static-') && name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      ),
    ),
  );
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  // A waiting update is promoted only after the user accepts the update prompt.
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== 'GET' ||
    request.headers.has('authorization') ||
    url.origin !== self.location.origin
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        new Response(
          '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Нет соединения — Aria</title><body><main><h1>Нет подключения к интернету</h1><p>Подключитесь к сети и обновите страницу.</p></main></body></html>',
          {
            status: 503,
            headers: {
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'no-store',
            },
          },
        ),
      ),
    );
    return;
  }

  if (!url.pathname.startsWith(STATIC_PREFIX) || !CACHEABLE_EXTENSIONS.test(url.pathname)) {
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cachedResponse = await cache.match(request);
      if (cachedResponse) {
        return cachedResponse;
      }

      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        try {
          await cache.put(request, response.clone());
        } catch (error) {
          console.error('Aria could not cache a static asset:', error);
        }
      }
      return response;
    }),
  );
});
