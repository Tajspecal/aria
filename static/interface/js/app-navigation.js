let activePageCleanup = () => {};
let navigationId = 0;
const scrollPositions = new Map();

function isAppUrl(url) {
  return url.origin === window.location.origin
    && (url.pathname === '/app/' || url.pathname === '/app/dictionary/review/');
}

async function initializePage(documentNode) {
  const root = documentNode.documentElement;
  const activeTab = root.dataset.activeTab;
  if (activeTab === 'dictionary') {
    const module = await import(new URL(root.dataset.pageModule, window.location.origin));
    return module.initializeDictionaryPage();
  }

  const profileModule = await import(
    new URL(root.dataset.profileModule, window.location.origin),
  );
  const disposeProfile = profileModule.initializeProfilePage();
  if (activeTab !== 'chats') return disposeProfile;

  const chatModule = await import(new URL(root.dataset.pageModule, window.location.origin));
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

async function navigate(url, { addHistory = true, restoreScroll = false } = {}) {
  const currentId = ++navigationId;
  const currentUrl = window.location.href;
  const mainStage = document.getElementById('main-stage');
  if (mainStage) mainStage.setAttribute('aria-busy', 'true');

  try {
    const response = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    if (!response.ok) throw new Error(`Page load failed (${response.status}).`);
    if (currentId !== navigationId) return;

    const responseUrl = new URL(response.url);
    if (!isAppUrl(responseUrl)) {
      window.location.assign(responseUrl.href);
      return;
    }

    const nextDocument = new DOMParser().parseFromString(
      await response.text(),
      'text/html',
    );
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
    document.title = nextDocument.title;
    replaceAttributes(document.documentElement, nextDocument.documentElement);
    replaceAttributes(document.body, nextDocument.body);
    document.head.innerHTML = nextDocument.head.innerHTML;
    document.body.innerHTML = nextDocument.body.innerHTML;

    activePageCleanup = await initializePage(document);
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
