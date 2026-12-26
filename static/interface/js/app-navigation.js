let activePageCleanup = () => {};
let navigationId = 0;
let navigationController = null;
const scrollPositions = new Map();
const moduleCache = new Map();

function loadModule(url) {
  const normalizedUrl = new URL(url, window.location.origin).href;
  if (!moduleCache.has(normalizedUrl)) {
    moduleCache.set(normalizedUrl, import(normalizedUrl));
  }
  return moduleCache.get(normalizedUrl);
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
  if (activeTab === 'lessons') {
    const module = await loadModule(root.dataset.pageModule);
    return module.initializeLessonsPage();
  }
  if (activeTab === 'games') {
    const module = await loadModule(root.dataset.pageModule);
    return module.initializeGamesPage();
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
  if (navigationController) navigationController.abort();
  const controller = new AbortController();
  navigationController = controller;
  const currentUrl = window.location.href;
  const mainStage = document.getElementById('main-stage');
  if (mainStage) mainStage.setAttribute('aria-busy', 'true');

  try {
    const normalizedUrl = new URL(url, window.location.origin).href;
    const response = await fetch(normalizedUrl, {
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Page load failed (${response.status}).`);
    const page = { responseUrl: response.url, text: await response.text() };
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
    if (currentId === navigationId) {
      navigationController = null;
      const currentMainStage = document.getElementById('main-stage');
      if (currentMainStage) currentMainStage.removeAttribute('aria-busy');
    }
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
