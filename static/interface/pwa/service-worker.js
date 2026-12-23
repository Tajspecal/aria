const CACHE_NAME = 'aria-static-v6'; // Bump when shipping changes to cached static assets.
const APP_SHELL_URL = '/app/';
const APP_CACHE_PREFIX = '/__aria_app_cache__/';
const APP_IDENTITY_KEY = '/__aria_app_identity__';
const APP_TABS = ['profile', 'lessons', 'games', 'dictionary', 'chats'];
const STATIC_PREFIX = '/static/interface/';
const FONT_ORIGINS = new Set([
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com',
]);
const PRECACHE_URLS = [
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
  if (event.data && event.data.type === 'SET_APP_USER') {
    event.waitUntil(setAppIdentityAndCacheTabs(String(event.data.userId || '')));
  }
});

async function setAppIdentityAndCacheTabs(userId) {
  if (!userId) return;
  const cache = await caches.open(CACHE_NAME);
  await cache.put(
    new Request(new URL(APP_IDENTITY_KEY, self.location.origin)),
    new Response(userId, { headers: { 'Content-Type': 'text/plain' } }),
  );
  await Promise.all(APP_TABS.map(async (tab) => {
    try {
      const url = tab === 'profile'
        ? `${APP_SHELL_URL}`
        : `${APP_SHELL_URL}?tab=${tab}`;
      const response = await fetch(new Request(new URL(url, self.location.origin), {
        credentials: 'same-origin',
      }));
      if (response.ok) {
        await cacheAppNavigationResponse(cache, userId, tab, response);
      }
    } catch (error) {
      console.warn('Aria could not cache app tab:', tab, error);
    }
  }));
}

function appTabFromUrl(url) {
  const tab = url.searchParams.get('tab');
  return APP_TABS.includes(tab) ? tab : 'profile';
}

function appCacheKey(userId, tab) {
  return new Request(
    new URL(`${APP_CACHE_PREFIX}${encodeURIComponent(userId)}/${tab}`, self.location.origin),
  );
}

async function currentAppIdentity(cache) {
  const identity = await cache.match(new Request(new URL(APP_IDENTITY_KEY, self.location.origin)));
  return identity ? (await identity.text()).trim() : '';
}

async function cacheAppNavigationResponse(cache, userId, tab, response) {
  if (!userId || !response.ok) return;
  await cache.put(appCacheKey(userId, tab), response.clone());
}

async function appShellResponse(request) {
  const url = new URL(request.url);
  const tab = appTabFromUrl(url);
  const cache = await caches.open(CACHE_NAME);
  const userId = await currentAppIdentity(cache);
  return userId ? cache.match(appCacheKey(userId, tab)) : null;
}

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
      const tab = appTabFromUrl(url);
      const userId = await currentAppIdentity(cache);
      try {
        const response = await fetch(request);
        if (response.ok) {
          await cacheAppNavigationResponse(cache, userId, tab, response);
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
