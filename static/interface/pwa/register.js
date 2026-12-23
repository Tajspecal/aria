(() => {
  const QUEUE_KEY = 'aria_offline_action_queue_v1';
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

  const showServerOfflineNotice = () => {
    let notice = document.getElementById('aria-server-offline-notice');
    if (!notice) {
      notice = document.createElement('div');
      notice.id = 'aria-server-offline-notice';
      notice.setAttribute('role', 'status');
      notice.setAttribute('aria-live', 'polite');
      Object.assign(notice.style, {
        position: 'fixed',
        left: '50%',
        bottom: '24px',
        zIndex: '2147483647',
        transform: 'translateX(-50%)',
        maxWidth: 'calc(100vw - 32px)',
        width: 'max-content',
        padding: '10px 14px',
        borderRadius: '10px',
        background: '#fff',
        color: '#20253a',
        border: '1px solid #d9dce8',
        boxShadow: '0 8px 24px #0003',
        font: '600 14px system-ui, sans-serif',
        textAlign: 'center',
      });
      document.body.append(notice);
    }
    notice.textContent = 'Нет подключения к интернету. Серверное действие не выполнено.';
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
    if (isSameOriginServerRequest && !navigator.onLine) {
      showServerOfflineNotice();
      return Promise.reject(new TypeError('Aria server action is unavailable offline.'));
    }
    return nativeFetch(input, init).catch((error) => {
      if (isSameOriginServerRequest && !navigator.onLine) {
        showServerOfflineNotice();
      }
      throw error;
    });
  };

  window.AriaOfflineQueue = {
    enqueue(action) {
      const queue = readQueue();
      queue.push(action);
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
