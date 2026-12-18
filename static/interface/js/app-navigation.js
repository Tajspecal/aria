let activePageCleanup = () => {};
let navigationId = 0;
const scrollPositions = new Map();
const moduleCache = new Map();
const pageCache = new Map();

function loadModule(url) {
  const normalizedUrl = new URL(url, window.location.origin).href;
  if (!moduleCache.has(normalizedUrl)) {
    moduleCache.set(normalizedUrl, import(normalizedUrl));
  }
  return moduleCache.get(normalizedUrl);
}

async function prefetchPage(url) {
  const normalizedUrl = new URL(url, window.location.origin).href;
  if (pageCache.has(normalizedUrl)) return pageCache.get(normalizedUrl);
  const promise = fetch(normalizedUrl, {
    credentials: 'same-origin',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  }).then(async response => {
    if (!response.ok) throw new Error(`Page prefetch failed (${response.status}).`);
    const text = await response.text();
    return { responseUrl: response.url, text };
  });
  pageCache.set(normalizedUrl, promise);
  promise.catch(() => pageCache.delete(normalizedUrl));
  return promise;
}

function isAppUrl(url) {
  return url.origin === window.location.origin
    && (url.pathname === '/app/' || url.pathname === '/app/dictionary/review/');
}

async function initializePage(documentNode) {
  const root = documentNode.documentElement;
  const activeTab = root.dataset.activeTab;
  if (activeTab === 'dictionary') {
    const module = await loadModule(root.dataset.pageModule);
    return module.initializeDictionaryPage();
  }

  const profileModule = await loadModule(root.dataset.profileModule);
  const disposeProfile = profileModule.initializeProfilePage();
  if (activeTab !== 'chats') return disposeProfile;

  const chatModule = await loadModule(root.dataset.pageModule);
  const disposeChats = chatModule.initializeChatPage();
  return () => {
    disposeChats();
    disposeProfile();
  };
}

function replaceAttributes(element, source) {
  [...element.attributes].forEach(attribute => element.removeAttribute(attribute.name));
  [...source.attributes].forEach(attribute => {
    element.setAttribute(attribute.name, attribute.value);
  });
}

function waitForStylesheet(link) {
  if (link.sheet) return Promise.resolve();
  return new Promise(resolve => {
    link.addEventListener('load', resolve, { once: true });
    link.addEventListener('error', resolve, { once: true });
  });
}

function ensureStylesheets(documentNode) {
  const links = [...documentNode.querySelectorAll('head link[rel~="stylesheet"][href]')];

  return Promise.all(links.map(link => {
    const rawHref = link.getAttribute('href');
    if (!rawHref || new URL(rawHref, window.location.origin).origin !== window.location.origin) {
      return Promise.resolve();
    }

    const href = new URL(link.getAttribute('href'), window.location.origin).href;
    const existing = [...document.head.querySelectorAll('link[rel~="stylesheet"][href]')]
      .find(item => new URL(item.getAttribute('href'), window.location.origin).href === href);
    if (existing) return waitForStylesheet(existing);

    const loadedLink = link.cloneNode();
    document.head.appendChild(loadedLink);
    return waitForStylesheet(loadedLink);
  }));
}

async function navigate(url, { addHistory = true, restoreScroll = false } = {}) {
  const currentId = ++navigationId;
  const currentUrl = window.location.href;
  const mainStage = document.getElementById('main-stage');
  if (mainStage) mainStage.setAttribute('aria-busy', 'true');

  try {
    const normalizedUrl = new URL(url, window.location.origin).href;
    const prefetched = pageCache.has(normalizedUrl);
    const page = prefetched
      ? await pageCache.get(normalizedUrl)
      : await (async () => {
          const response = await fetch(normalizedUrl, {
            credentials: 'same-origin',
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
          });
          if (!response.ok) throw new Error(`Page load failed (${response.status}).`);
          return { responseUrl: response.url, text: await response.text() };
        })();
    if (currentId !== navigationId) return;

    const responseUrl = new URL(page.responseUrl);
    if (!isAppUrl(responseUrl)) {
      window.location.assign(responseUrl.href);
      return;
    }

    const nextDocument = new DOMParser().parseFromString(
      page.text,
      'text/html',
    );
    if (currentId !== navigationId) return;
    await ensureStylesheets(nextDocument);
    if (currentId !== navigationId) return;
    await initialPageReady;
    if (currentId !== navigationId) return;

    if (activePageCleanup) activePageCleanup();
    activePageCleanup = () => {};

    if (addHistory) {
      scrollPositions.set(currentUrl, window.scrollY);
      window.history.pushState({}, '', url);
    }

    nextDocument.body.querySelectorAll('script[src]').forEach(script => script.remove());

    const commitPage = async () => {
      document.title = nextDocument.title;
      replaceAttributes(document.documentElement, nextDocument.documentElement);
      replaceAttributes(document.body, nextDocument.body);
      document.body.innerHTML = nextDocument.body.innerHTML;
      activePageCleanup = await initializePage(document);
    };

    if (document.startViewTransition) {
      const transition = document.startViewTransition(commitPage);
      await transition.finished;
    } else {
      await commitPage();
    }
    if (restoreScroll) {
      window.scrollTo(0, scrollPositions.get(window.location.href) || 0);
    } else {
      window.scrollTo(0, 0);
    }
  } catch (error) {
    if (currentId !== navigationId) return;
    console.error('Unable to switch app section without reloading.', error);
    window.location.assign(url);
  } finally {
    const currentMainStage = document.getElementById('main-stage');
    if (currentMainStage) currentMainStage.removeAttribute('aria-busy');
  }
}

document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (
    !link
    || event.defaultPrevented
    || event.button !== 0
    || event.metaKey
    || event.ctrlKey
    || event.shiftKey
    || event.altKey
    || link.target
    || link.hasAttribute('download')
  ) {
    return;
  }

  const url = new URL(link.href, window.location.href);
  if (!isAppUrl(url)) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  if (
    document.documentElement.dataset.activeTab === 'lessons'
    && window.ariaGlobe
  ) {
    window.location.assign(url.href);
    return;
  }
  if (url.href !== window.location.href) navigate(url.href);
}, true);

window.addEventListener('popstate', () => {
  if (window.ariaGlobe) {
    window.location.assign(window.location.href);
    return;
  }
  navigate(window.location.href, { addHistory: false, restoreScroll: true });
});

const initialPageReady = initializePage(document).then(cleanup => {
  if (navigationId === 0) {
    activePageCleanup = cleanup || (() => {});
  } else if (cleanup) {
    cleanup();
  }
}).catch(error => {
  console.error('Unable to initialize the current app section.', error);
});

function prefetchAppResources() {
  const root = document.documentElement;
  const profileUrl = root.dataset.profileModule;
  const pageUrl = root.dataset.pageModule;
  if (profileUrl) loadModule(profileUrl).catch(() => {});
  if (pageUrl && pageUrl !== profileUrl) loadModule(pageUrl).catch(() => {});
  [
    '/static/interface/js/profile.js?v=21',
    '/static/interface/js/chats.js?v=7',
    '/static/interface/js/dictionary.js?v=51',
  ].forEach(url => loadModule(url).catch(() => {}));

  [
    '/static/interface/css/profile.css?v=14',
    '/static/interface/css/chats.css?v=11',
    '/static/interface/css/dictionary.css?v=51',
    '/static/interface/globe/globe.css?v=18',
    '/static/interface/css/app-course-picker.css?v=14',
  ].forEach(url => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    document.head.appendChild(link);
  });

  ['/app/', '/app/?tab=lessons', '/app/?tab=games', '/app/?tab=dictionary', '/app/?tab=chats'].forEach(url => {
    prefetchPage(url).catch(() => {});
  });

  const entriesUrl = root.dataset.dictionaryEntriesUrl;
  const course = root.dataset.dictionaryCourse;
  if (entriesUrl && course) {
    fetch(entriesUrl.replace('COURSE', encodeURIComponent(course)) + '?limit=50&offset=0', {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    }).catch(() => {});
  }
}

initialPageReady.then(() => {
  const schedule = window.requestIdleCallback || (callback => window.setTimeout(callback, 300));
  schedule(prefetchAppResources);
});
