const CACHE_NAME = 'aria-static-v5'; // Bump when shipping changes to cached static assets.
const APP_SHELL_URL = '/app/';
const STATIC_PREFIX = '/static/interface/';
const FONT_ORIGINS = new Set([
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com',
]);
const PRECACHE_URLS = [
  APP_SHELL_URL,
  '/static/interface/css/profile.css',
  '/static/interface/css/chats.css',
  '/static/interface/css/dictionary.css',
  '/static/interface/css/lessons.css',
  '/static/interface/css/app-course-picker.css',
  '/static/interface/globe/globe.css',
  '/static/interface/js/app-navigation.js',
  '/static/interface/js/profile.js',
  '/static/interface/js/chats.js',
  '/static/interface/js/dictionary.js',
  '/static/interface/js/lessons.js',
  '/static/interface/js/presence.js',
  '/static/interface/js/unread.js',
  '/static/interface/pwa/register.js',
  '/static/interface/pwa/manifest.webmanifest',
  '/static/interface/img/aria-logo.svg',
  '/static/interface/pwa/icons/icon-192.png',
  '/static/interface/pwa/icons/icon-512.png',
];
const CACHEABLE_EXTENSIONS = /\.(?:css|js|json|png|svg|webp|jpe?g|ico|woff2?|ttf|glb)$/i;
const MAX_CACHEABLE_ASSET_BYTES = 3 * 1024 * 1024;
const MAX_CACHE_BYTES = 16 * 1024 * 1024;
const MAX_CACHED_ASSETS = 80;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(PRECACHE_URLS.map(async (url) => {
        try {
          await cache.add(url);
        } catch (error) {
          console.warn('Aria could not precache resource:', url, error);
        }
      }));
    }),
  );
});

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

function isAppNavigation(pathname) {
  return pathname === '/app' || pathname.startsWith('/app/');
}

function getStaticCacheKey(url) {
  return new Request(`${url.origin}${url.pathname}`);
}

async function trimStaticCache(cache) {
  const keys = await cache.keys();
  let totalBytes = 0;
  const entries = [];
  for (const key of keys) {
    const response = await cache.match(key);
    const size = Number(response.headers.get('Content-Length') || 0);
    totalBytes += size;
    entries.push({ key, size });
  }

  while (
    entries.length > MAX_CACHED_ASSETS
    || totalBytes > MAX_CACHE_BYTES
  ) {
    const oldest = entries.shift();
    totalBytes -= oldest.size;
    await cache.delete(oldest.key);
  }
}

async function cacheStaticAsset(request, cache, cacheKey) {
  const response = await fetch(request);
  const contentLength = Number(response.headers.get('Content-Length') || 0);
  if (response.ok && response.type === 'basic') {
    try {
      if (contentLength > MAX_CACHEABLE_ASSET_BYTES) {
        await cache.delete(cacheKey);
        return response;
      }
      await cache.put(cacheKey, response.clone());
      await trimStaticCache(cache);
    } catch (error) {
      console.error('Aria could not cache a static asset:', error);
    }
  }
  return response;
}

async function appShellResponse(request) {
  const cache = await caches.open(CACHE_NAME);
  return (
    await cache.match(APP_SHELL_URL)
    || await cache.match(request, { ignoreSearch: true })
  );
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== 'GET'
    || request.headers.has('authorization')
    || (url.origin !== self.location.origin && !FONT_ORIGINS.has(url.origin))
  ) {
    return;
  }

  if (request.mode === 'navigate' && isAppNavigation(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) {
          await cache.put(APP_SHELL_URL, response.clone());
          return response;
        }
        return (await appShellResponse(request)) || new Response('Интерфейс Aria ещё не сохранён для офлайн-режима.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      } catch (error) {
        return (await appShellResponse(request)) || new Response('Интерфейс Aria ещё не сохранён для офлайн-режима.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }
    })());
    return;
  }

  if (request.method === 'GET' && FONT_ORIGINS.has(url.origin)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cacheKey = getStaticCacheKey(url);
        const cachedResponse = await cache.match(cacheKey);
        const refresh = fetch(request).then(async (response) => {
          if (response.ok || response.type === 'opaque') {
            await cache.put(cacheKey, response.clone());
          }
          return response;
        }).catch((error) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          throw error;
        });

        if (cachedResponse) {
          event.waitUntil(refresh.catch(() => {}));
          return cachedResponse;
        }
        return refresh;
      }),
    );
    return;
  }

  if (
    request.method === 'GET'
    && url.origin === self.location.origin
    && (url.pathname.includes('/api/') || url.pathname.includes('/dictionary/entries/'))
  ) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) {
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        const cached = await cache.match(request);
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }

  if (
    request.method === 'GET'
    && !request.headers.has('range')
    && url.pathname.startsWith(STATIC_PREFIX)
    && CACHEABLE_EXTENSIONS.test(url.pathname)
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cacheKey = getStaticCacheKey(url);
        const cachedResponse = await cache.match(cacheKey);
        const refresh = cacheStaticAsset(request, cache, cacheKey);

        if (cachedResponse) {
          event.waitUntil(
            refresh.catch((error) => {
              console.warn('Aria could not refresh a cached static asset:', error);
            }),
          );
          return cachedResponse;
        }

        return refresh;
      }),
    );
  }
});
