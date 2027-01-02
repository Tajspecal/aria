const CACHE_NAME = 'aria-static-v17'; // Preserve existing offline data across worker updates.
const APP_SHELL_URL = '/app/';
const APP_CACHE_PREFIX = '/__aria_app_cache__/';
const APP_IDENTITY_KEY = '/__aria_app_identity__';
const APP_TABS = ['profile', 'lessons', 'games', 'dictionary', 'chats'];
const APP_CHAT_LIST_URLS = [`${APP_SHELL_URL}?tab=chats&folder=channels`];
const STATIC_PREFIX = '/static/interface/';
const LESSON_STATIC_PREFIX = '/static/lessons/';
const LESSON_DOCUMENT_URL = '/static/interface/lessons-shughni.html';
const FONT_ORIGINS = new Set([
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com',
]);
const MAX_CACHED_CHAT_ROUTES = 20;
const MAX_CACHED_CHAT_APIS = 20;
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
  LESSON_DOCUMENT_URL,
  '/static/lessons/lessons-shughni.css',
  '/static/lessons/lessons-shughni.js',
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
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const legacyChatKeys = (await cache.keys()).filter((key) => {
      const keyUrl = new URL(key.url);
      return keyUrl.origin === self.location.origin
        && isChatApiCacheKey(keyUrl);
    });
    await Promise.all(legacyChatKeys.map((key) => cache.delete(key)));
  })());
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
  let chatListResponse = null;
  let chatListResponseIsFresh = false;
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
      if (tab === 'chats') chatListResponse = cachedTab.clone();
      return;
    }

    try {
      const response = await fetch(new Request(new URL(url, self.location.origin), {
        credentials: 'same-origin',
      }));
      if (response.ok) {
        await cacheAppNavigationResponse(cache, userId, tab, response, url);
        if (tab === 'chats') {
          chatListResponse = response.clone();
          chatListResponseIsFresh = true;
        }
      }
    } catch (error) {
      console.warn('Aria could not cache app tab:', tab, error);
    }
  }));
  await prefetchRecentChats(
    cache,
    userId,
    chatListResponse,
    chatListResponseIsFresh,
  );
  await Promise.all(APP_CHAT_LIST_URLS.map(async (route) => {
    const url = new URL(route, self.location.origin);
    try {
      const response = await fetch(new Request(url, {
        credentials: 'same-origin',
      }));
      if (response.ok) {
        await cacheAppNavigationResponse(cache, userId, 'chats', response, url);
        await prefetchRecentChats(
          cache,
          userId,
          response.clone(),
          true,
          url,
        );
      } else {
        console.warn(
          'Aria could not cache a chat folder:',
          route,
          response.status,
        );
      }
    } catch (error) {
      console.warn('Aria could not cache a chat folder:', route, error);
    }
  }));
}

async function prefetchRecentChats(
  cache,
  userId,
  initialResponse,
  responseIsFresh,
  listUrl = new URL(`${APP_SHELL_URL}?tab=chats`, self.location.origin),
) {
  let chatListResponse = initialResponse;
  let chatListIsFresh = responseIsFresh;
  if (!chatListIsFresh) {
    try {
      const response = await fetch(new Request(listUrl, {
        credentials: 'same-origin',
      }));
      if (response.ok) {
        await cacheAppNavigationResponse(
          cache,
          userId,
          'chats',
          response,
          listUrl,
        );
        chatListResponse = response;
        chatListIsFresh = true;
      } else {
        console.warn(
          'Aria could not refresh the chat list for offline use:',
          response.status,
        );
      }
    } catch (error) {
      console.warn('Aria could not refresh the chat list for offline use:', error);
    }
  }

  if (!chatListResponse) {
    chatListResponse = await cache.match(appRouteCacheKey(userId, listUrl))
      || await cache.match(appCacheKey(userId, 'chats'));
  }
  if (!chatListResponse) return;

  const html = await chatListResponse.text();
  const marker = '<script id="offline-chat-prefetch" type="application/json">';
  const dataStart = html.indexOf(marker);
  if (dataStart === -1) return;
  const jsonStart = dataStart + marker.length;
  const jsonEnd = html.indexOf('</script>', jsonStart);
  if (jsonEnd === -1) {
    console.error('Aria could not read offline chat routes from the chat page.');
    return;
  }

  let chatRoutes;
  try {
    chatRoutes = JSON.parse(html.slice(jsonStart, jsonEnd));
  } catch (error) {
    console.error('Aria could not parse offline chat routes:', error);
    return;
  }
  if (!Array.isArray(chatRoutes)) {
    console.error('Aria received invalid offline chat routes.');
    return;
  }

  const routes = chatRoutes.slice(0, 10).map((route) =>
    new URL(route, self.location.origin),
  ).filter((url) =>
    url.origin === self.location.origin
    && isCacheableChatRoute(url)
    && url.searchParams.has('chat'),
  );
  for (let index = 0; index < routes.length; index += 3) {
    await Promise.all(routes.slice(index, index + 3).map(async (url) => {
      const routeKey = appRouteCacheKey(userId, url);
      if (!chatListIsFresh && await cache.match(routeKey)) return;
      if (!chatListIsFresh) return;

      try {
        const response = await fetch(new Request(url, {
          credentials: 'same-origin',
          headers: { 'X-Aria-Offline-Prefetch': '1' },
        }));
        if (response.ok) {
          await cacheAppNavigationResponse(
            cache,
            userId,
            'chats',
            response,
            url,
          );
        } else {
          console.warn(
            'Aria could not pre-cache a recent chat:',
            url.href,
            response.status,
          );
        }
      } catch (error) {
        console.warn('Aria could not pre-cache a recent chat:', url.href, error);
      }
    }));
  }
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
  if (isCacheableChatRoute(url)) return true;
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

function isAppTabShellRoute(url) {
  if (url.pathname !== '/app/') return false;
  const params = [...url.searchParams.entries()];
  return params.length === 0
    || (
      params.length === 1
      && params[0][0] === 'tab'
      && APP_TABS.includes(params[0][1])
    );
}

function isCacheableChatRoute(url) {
  if (url.pathname !== '/app/') return false;
  const entries = [...url.searchParams.entries()];
  const params = new Map(entries);
  if (
    params.size !== entries.length
    || params.get('tab') !== 'chats'
    || !['primary', 'channels'].includes(params.get('folder') || 'primary')
    || !['all', 'unread', 'online'].includes(params.get('filter') || 'all')
  ) {
    return false;
  }

  const allowedParams = new Set([
    'tab',
    'folder',
    'filter',
    'chat',
    'info',
    'comments',
  ]);
  if (entries.some(([key]) => !allowedParams.has(key))) return false;

  const chatId = params.get('chat');
  const info = params.get('info');
  const comments = params.get('comments');
  if (chatId && !/^[A-Za-z0-9_-]{1,80}$/.test(chatId)) return false;
  if (info && info !== '1') return false;
  if (comments && !/^[A-Za-z0-9_-]{1,80}$/.test(comments)) return false;
  return (!info && !comments) || Boolean(chatId);
}

async function trimCachedChatRoutes(cache, userId, currentKey) {
  const routePrefix = `${APP_CACHE_PREFIX}${encodeURIComponent(userId)}/route/`;
  const chatRoutes = [];
  for (const key of await cache.keys()) {
    const keyUrl = new URL(key.url);
    if (
      keyUrl.origin !== self.location.origin
      || !keyUrl.pathname.startsWith(routePrefix)
    ) {
      continue;
    }
    const routeUrl = new URL(
      decodeURIComponent(keyUrl.pathname.slice(routePrefix.length)),
      self.location.origin,
    );
    if (isCacheableChatRoute(routeUrl)) chatRoutes.push(key);
  }

  while (chatRoutes.length > MAX_CACHED_CHAT_ROUTES) {
    const oldestIndex = chatRoutes.findIndex(
      (key) => key.url !== currentKey.url,
    );
    if (oldestIndex === -1) return;
    await cache.delete(chatRoutes[oldestIndex]);
    chatRoutes.splice(oldestIndex, 1);
  }
}

async function currentAppIdentity(cache) {
  const identity = await cache.match(new Request(new URL(APP_IDENTITY_KEY, self.location.origin)));
  return identity ? (await identity.text()).trim() : '';
}

async function cacheAppNavigationResponse(cache, userId, tab, response, url) {
  if (!userId || !response.ok) return;
  if (isAppTabShellRoute(url)) {
    await cache.put(appCacheKey(userId, tab), response.clone());
  }
  if (isCacheableAppRoute(url)) {
    const routeKey = appRouteCacheKey(userId, url);
    await cache.put(routeKey, response.clone());
    if (isCacheableChatRoute(url)) {
      await trimCachedChatRoutes(cache, userId, routeKey);
    }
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
    if (isCacheableChatRoute(url) && url.searchParams.has('chat')) {
      return null;
    }
    const exactUserResponse = await cache.match(appCacheKey(userId, tab));
    if (exactUserResponse) return exactUserResponse;
    if (url.pathname === '/app/' && url.searchParams.has('tab')) return null;

    const userPrefix = `${APP_CACHE_PREFIX}${encodeURIComponent(userId)}/`;
    const userAppKeys = (await cache.keys()).filter((key) => {
      const keyUrl = new URL(key.url);
      return keyUrl.origin === self.location.origin
        && keyUrl.pathname.startsWith(userPrefix)
        && !keyUrl.pathname.startsWith(`${userPrefix}api/`);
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
  const cacheUrl = new URL(`${url.origin}${url.pathname}`);
  const version = url.searchParams.get('v');
  if (version !== null) cacheUrl.searchParams.set('v', version);
  return new Request(cacheUrl);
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

function isCacheableStaticAsset(url) {
  if (url.pathname === LESSON_DOCUMENT_URL) return true;
  return (
    (
      url.pathname.startsWith(STATIC_PREFIX)
      || url.pathname.startsWith(LESSON_STATIC_PREFIX)
    )
    && CACHEABLE_EXTENSIONS.test(url.pathname)
  );
}

function isChatMessagesApi(url) {
  return /^\/chats\/api\/(?:conversations|groups)\/[^/]+\/messages\/$/.test(
    url.pathname,
  );
}

function isChatApiCacheKey(url) {
  if (isChatMessagesApi(url)) return true;
  if (!url.pathname.startsWith(APP_CACHE_PREFIX)) return false;
  const apiMarker = '/api/';
  const apiIndex = url.pathname.indexOf(apiMarker);
  if (apiIndex === -1) return false;
  const apiUrl = new URL(
    decodeURIComponent(url.pathname.slice(apiIndex + apiMarker.length)),
    self.location.origin,
  );
  return isChatMessagesApi(apiUrl);
}

function chatApiCacheKey(userId, request) {
  const url = new URL(request.url);
  return new Request(
    new URL(
      `${APP_CACHE_PREFIX}${encodeURIComponent(userId)}/api/${encodeURIComponent(url.pathname + url.search)}`,
      self.location.origin,
    ),
  );
}

async function trimCachedChatApis(cache, userId, currentKey) {
  const apiPrefix = `${APP_CACHE_PREFIX}${encodeURIComponent(userId)}/api/`;
  const chatRequests = [];
  for (const key of await cache.keys()) {
    const keyUrl = new URL(key.url);
    if (
      keyUrl.origin === self.location.origin
      && keyUrl.pathname.startsWith(apiPrefix)
      && isChatMessagesApi(new URL(
        decodeURIComponent(keyUrl.pathname.slice(apiPrefix.length)),
        self.location.origin,
      ))
    ) {
      chatRequests.push(key);
    }
  }

  while (chatRequests.length > MAX_CACHED_CHAT_APIS) {
    const oldestIndex = chatRequests.findIndex(
      (key) => key.url !== currentKey.url,
    );
    if (oldestIndex === -1) return;
    await cache.delete(chatRequests[oldestIndex]);
    chatRequests.splice(oldestIndex, 1);
  }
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
    url.origin === self.location.origin
    && /^\/lessons\/api\/comments\/\d+\/$/.test(url.pathname)
  ) {
    event.respondWith(fetch(request));
    return;
  }

  if (
    request.method === 'GET'
    && url.origin === self.location.origin
    && isChatMessagesApi(url)
  ) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const userId = await currentAppIdentity(cache);
      const cacheKey = userId ? chatApiCacheKey(userId, request) : null;
      const cachedResponse = cacheKey ? await cache.match(cacheKey) : null;
      const refresh = fetch(request).then(async (response) => {
        if (response.ok && cacheKey && userId) {
          await cache.put(cacheKey, response.clone());
          await trimCachedChatApis(cache, userId, cacheKey);
        }
        return response;
      });

      if (cachedResponse) {
        event.waitUntil(refresh.catch((error) => {
          console.warn('Aria could not refresh cached chat messages:', error);
        }));
        return cachedResponse;
      }

      return refresh;
    })());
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
        ? (
            await cache.match(appRouteCacheKey(userId, url))
            || (
              isAppTabShellRoute(url)
                ? await cache.match(appCacheKey(userId, appTabFromUrl(url)))
                : null
            )
          )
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
    && isCacheableStaticAsset(url)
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
