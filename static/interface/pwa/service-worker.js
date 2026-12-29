const CACHE_NAME = 'aria-static-v17'; // Bump when shipping changes to cached static assets.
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
  '/static/interface/css/games.css',
  '/static/interface/css/lessons.css',
  '/static/interface/css/app-course-picker.css',
  '/static/interface/js/app-navigation.js',
  '/static/interface/js/profile.js',
  '/static/interface/js/chats.js',
  '/static/interface/js/dictionary.js',
  '/static/interface/js/games.js',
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
    const url = new URL(
      tab === 'profile' ? APP_SHELL_URL : `${APP_SHELL_URL}?tab=${tab}`,
      self.location.origin,
    );
    const cachedTab = await cache.match(appCacheKey(userId, tab));
    if (cachedTab) {
      await cache.put(appRouteCacheKey(userId, url), cachedTab);
      return;
    }

    try {
      const response = await fetch(new Request(new URL(url, self.location.origin), {
        credentials: 'same-origin',
      }));
      if (response.ok) {
        await cacheAppNavigationResponse(cache, userId, tab, response, url);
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

function appRouteCacheKey(userId, url) {
  return new Request(
    new URL(
      `${APP_CACHE_PREFIX}${encodeURIComponent(userId)}/route/${encodeURIComponent(url.pathname + url.search)}`,
      self.location.origin,
    ),
  );
}

function isCacheableAppRoute(url) {
  if (url.pathname !== '/app/') return false;
  const params = [...url.searchParams.entries()];
  if (params.length === 0) return true;
  if (
    params.length === 1
    && params[0][0] === 'tab'
    && APP_TABS.includes(params[0][1])
  ) {
    return true;
  }
  return params.length === 1
    && params[0][0] === 'view'
    && params[0][1] === 'settings';
}

async function currentAppIdentity(cache) {
  const identity = await cache.match(new Request(new URL(APP_IDENTITY_KEY, self.location.origin)));
  return identity ? (await identity.text()).trim() : '';
}

async function cacheAppNavigationResponse(cache, userId, tab, response, url) {
  if (!userId || !response.ok) return;
  if (!url.searchParams.has('view')) {
    await cache.put(appCacheKey(userId, tab), response.clone());
  }
  if (isCacheableAppRoute(url)) {
    await cache.put(appRouteCacheKey(userId, url), response.clone());
  }
}

async function appShellResponse(request) {
  const url = new URL(request.url);
  const tab = appTabFromUrl(url);
  const cache = await caches.open(CACHE_NAME);
  const userId = await currentAppIdentity(cache);
  if (userId) {
    if (isCacheableAppRoute(url)) {
      const exactRouteResponse = await cache.match(appRouteCacheKey(userId, url));
      if (exactRouteResponse) return exactRouteResponse;
    }
    const exactUserResponse = await cache.match(appCacheKey(userId, tab));
    if (exactUserResponse) return exactUserResponse;

    const userPrefix = `${APP_CACHE_PREFIX}${encodeURIComponent(userId)}/`;
    const userAppKeys = (await cache.keys()).filter((key) => {
      const keyUrl = new URL(key.url);
      return keyUrl.origin === self.location.origin
        && keyUrl.pathname.startsWith(userPrefix);
    });
    for (const key of userAppKeys) {
      const cached = await cache.match(key);
      if (cached) return cached;
    }
  }

  const exactAppResponse = await cache.match(request);
  if (exactAppResponse) return exactAppResponse;

  const appShellResponse = await cache.match(APP_SHELL_URL, { ignoreSearch: true });
  if (appShellResponse) return appShellResponse;

  const appKeys = (await cache.keys()).filter((key) => {
    const keyUrl = new URL(key.url);
    return keyUrl.origin === self.location.origin && keyUrl.pathname === '/app/';
  });
  for (const key of appKeys) {
    const cached = await cache.match(key);
    if (cached) return cached;
  }
  return null;
}

function offlineFallbackResponse() {
  return new Response(`<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Aria — нет подключения</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #f5f6fb; color: #20253a; font: 600 16px/1.5 system-ui, sans-serif; }
    main { max-width: 420px; width: 100%; padding: 28px; text-align: center; border-radius: 18px; background: #fff; box-shadow: 0 12px 36px #20253a1f; }
    h1 { margin: 0 0 8px; font-size: 22px; }
    p { margin: 0 0 20px; color: #686d80; }
    button { border: 0; border-radius: 10px; padding: 11px 16px; background: #5865f2; color: #fff; font: 700 14px system-ui, sans-serif; cursor: pointer; }
  </style>
</head>
<body>
  <main role="status" aria-live="polite">
    <h1>Нет подключения к интернету</h1>
    <p>Эта страница ещё не сохранена для офлайн-режима.</p>
    <button type="button" onclick="location.reload()">Повторить</button>
  </main>
</body>
</html>`, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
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

  if (
    request.method === 'GET'
    && url.origin === self.location.origin
    && request.headers.get('X-Requested-With') === 'XMLHttpRequest'
    && isCacheableAppRoute(url)
  ) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const userId = await currentAppIdentity(cache);
      const cachedResponse = userId
        ? await cache.match(appRouteCacheKey(userId, url))
        : null;
      const refresh = fetch(request).then(async (response) => {
        if (response.ok) {
          await cacheAppNavigationResponse(
            cache,
            userId,
            appTabFromUrl(url),
            response,
            url,
          );
        }
        return response;
      });

      if (cachedResponse) {
        event.waitUntil(refresh.catch((error) => {
          console.warn('Aria could not refresh a cached app route:', error);
        }));
        return cachedResponse;
      }

      return refresh;
    })());
    return;
  }

  if (request.mode === 'navigate' && isAppNavigation(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const tab = appTabFromUrl(url);
      const userId = await currentAppIdentity(cache);
      const cachedResponse = await appShellResponse(request);
      const refresh = fetch(request).then(async (response) => {
        if (response.ok) {
          await cacheAppNavigationResponse(cache, userId, tab, response, url);
        }
        return response;
      });

      if (cachedResponse) {
        event.waitUntil(refresh.catch(() => {}));
        return cachedResponse;
      }

      try {
        const response = await refresh;
        if (response.ok) return response;
        return offlineFallbackResponse();
      } catch (error) {
        return offlineFallbackResponse();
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
