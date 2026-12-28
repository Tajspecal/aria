(() => {
  const QUEUE_KEY = 'aria_offline_action_queue_v1';
  let nextQueueId = 0;
  const MUTATION_DEDUPE_MS = 1000;
  const recentMutations = new Map();
  const buttonLocks = new WeakMap();
  const formLocks = new WeakMap();

  const mutationBody = (init) => {
    if (!init || init.body == null) return '';
    if (typeof init.body === 'string') return init.body;
    if (init.body instanceof URLSearchParams) return init.body.toString();
    return '';
  };

  const mutationKey = (url, method, init) =>
    `${method.toUpperCase()} ${url.href} ${mutationBody(init)}`;

  document.addEventListener('click', (event) => {
    const button = event.target.closest(
      'button, [role="button"], input[type="button"], input[type="submit"]',
    );
    if (!button || button.disabled) return;
    const now = Date.now();
    const unlockedAt = buttonLocks.get(button) || 0;
    if (unlockedAt > now) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    buttonLocks.set(button, now + MUTATION_DEDUPE_MS);
  }, true);

  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    const now = Date.now();
    const unlockedAt = formLocks.get(form) || 0;
    if (unlockedAt > now) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    formLocks.set(form, now + MUTATION_DEDUPE_MS);
  }, true);

  const readQueue = () => {
    try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); }
    catch (error) { return []; }
  };
  const writeQueue = (queue) => {
    try { localStorage.setItem(QUEUE_KEY, JSON.stringify(queue)); }
    catch (error) {}
  };
  let flushingQueue = false;
  const flushQueue = async () => {
    if (flushingQueue || !navigator.onLine) return;
    flushingQueue = true;
    const queue = readQueue();
    const remaining = [];
    for (const action of queue) {
      try {
        const response = await fetch(action.url, {
          method: action.method || 'POST',
          headers: action.headers || {},
          body: action.body,
          credentials: 'same-origin',
        });
        if (!response.ok) remaining.push(action);
      } catch (error) {
        remaining.push(action);
      }
    }
    writeQueue(remaining);
    flushingQueue = false;
  };

  const nativeFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    let url;
    try {
      url = new URL(typeof input === 'string' ? input : input.url, window.location.href);
    } catch (error) {
      return nativeFetch(input, init);
    }
    const isSameOriginServerRequest =
      url.origin === window.location.origin
      && !url.pathname.startsWith('/static/');
    const requestMethod = (init && init.method)
      || (typeof input !== 'string' ? input.method : '')
      || 'GET';
    const method = requestMethod.toUpperCase();
    const key = mutationKey(url, method, init);
    if (
      isSameOriginServerRequest
      && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
    ) {
      const recent = recentMutations.get(key);
      if (recent && recent.expiresAt > Date.now()) {
        if (recent.responsePromise) {
          return recent.responsePromise.then((response) => response.clone());
        }
        return recent.responsePromise || Promise.reject(
          new TypeError('Aria could not repeat this mutation.'),
        );
      }
    }
    if (
      isSameOriginServerRequest
      && !navigator.onLine
      && !['GET', 'HEAD'].includes(method)
    ) {
      const actionHeaders = {};
      if (init && init.headers) {
        if (init.headers instanceof Headers) {
          init.headers.forEach((value, name) => {
            actionHeaders[name] = value;
          });
        } else if (typeof init.headers.forEach === 'function') {
          init.headers.forEach((value, name) => {
            actionHeaders[name] = value;
          });
        } else {
          Object.assign(actionHeaders, init.headers);
        }
      }
      const body = typeof init?.body === 'string'
        ? init.body
        : init?.body instanceof URLSearchParams
          ? init.body.toString()
          : null;
      if (body !== null) {
        const queue = readQueue();
        const duplicate = queue.find((action) =>
          action.url === url.href
          && (action.method || 'POST').toUpperCase() === method
          && action.body === body,
        );
        if (!duplicate) {
          queue.push({
            id: `${Date.now()}-${++nextQueueId}`,
            createdAt: new Date().toISOString(),
            url: url.href,
            method,
            headers: actionHeaders,
            body,
          });
        }
        writeQueue(queue);
        const queuedResponse = Promise.resolve(new Response(JSON.stringify({
          queued: true,
          offline: true,
        }), {
          status: 202,
          statusText: 'Accepted for offline synchronization',
          headers: { 'Content-Type': 'application/json' },
        }));
        recentMutations.set(key, {
          expiresAt: Date.now() + MUTATION_DEDUPE_MS,
          responsePromise: queuedResponse,
        });
        return queuedResponse;
      }
      return Promise.reject(new TypeError('Aria could not queue this offline action.'));
    }
    if (
      isSameOriginServerRequest
      && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
    ) {
      const responsePromise = nativeFetch(input, init).then((response) => response.clone());
      recentMutations.set(key, {
        expiresAt: Date.now() + MUTATION_DEDUPE_MS,
        responsePromise,
      });
      responsePromise.catch(() => {
        recentMutations.delete(key);
      });
      return responsePromise.then((response) => response.clone());
    }
    return nativeFetch(input, init);
  };

  window.AriaOfflineQueue = {
    enqueue(action) {
      const queue = readQueue();
      queue.push({
        id: `${Date.now()}-${++nextQueueId}`,
        createdAt: new Date().toISOString(),
        ...action,
      });
      writeQueue(queue);
    },
    flush: flushQueue,
  };

  const offlineStatus = document.getElementById('offline-status');
  const updateOfflineStatus = () => {
    if (offlineStatus) {
      offlineStatus.hidden = navigator.onLine;
    }
  };
  window.addEventListener('online', () => {
    updateOfflineStatus();
    flushQueue();
  });
  window.addEventListener('offline', updateOfflineStatus);
  updateOfflineStatus();
  if (navigator.onLine) flushQueue();

  if (!('serviceWorker' in navigator)) {
    return;
  }

  if (location.protocol !== 'https:' && location.hostname !== 'localhost') {
    return;
  }

  const appUserId = document.documentElement.dataset.ariaUserId;
  if (appUserId) {
    navigator.serviceWorker.ready.then((registration) => {
      (navigator.serviceWorker.controller || registration.active)?.postMessage({
        type: 'SET_APP_USER',
        userId: appUserId,
      });
    }).catch(() => {});
  }

  let hasController = Boolean(navigator.serviceWorker.controller);
  let refreshing = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hasController) {
      hasController = true;
      return;
    }
    if (!refreshing) {
      refreshing = true;
      location.reload();
    }
  });

  const showUpdateButton = (registration) => {
    if (!registration.waiting || document.getElementById('pwa-update-button')) {
      return;
    }

    const button = document.createElement('button');
    button.id = 'pwa-update-button';
    button.type = 'button';
    button.textContent = 'Доступно обновление Aria — нажмите, чтобы обновить';
    button.setAttribute('aria-label', button.textContent);
    Object.assign(button.style, {
      position: 'fixed',
      right: '16px',
      bottom: '16px',
      zIndex: '2147483647',
      maxWidth: 'calc(100vw - 32px)',
      padding: '12px 16px',
      border: '0',
      borderRadius: '12px',
      background: '#5865F2',
      color: '#fff',
      font: '600 14px system-ui, sans-serif',
      boxShadow: '0 4px 16px #0003',
      cursor: 'pointer',
    });
    button.addEventListener('click', () => {
      const waitingWorker = registration.waiting;
      if (!waitingWorker) {
        return;
      }
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      button.disabled = true;
      button.textContent = 'Обновление…';
    });
    document.body.append(button);
  };

  navigator.serviceWorker
    .register('/sw.js', { scope: '/', updateViaCache: 'none' })
    .then((registration) => {
      showUpdateButton(registration);
      registration.addEventListener('updatefound', () => {
        const installingWorker = registration.installing;
        if (!installingWorker) {
          return;
        }
        installingWorker.addEventListener('statechange', () => {
          if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateButton(registration);
          }
        });
      });

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          registration.update().catch((error) => {
            console.error('Aria could not check for a service worker update:', error);
          });
        }
      });
    })
    .catch((error) => {
      console.error('Aria could not register its service worker:', error);
    });
})();
