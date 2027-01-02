let activePageCleanup = () => {};
let navigationId = 0;
let navigationController = null;
const scrollPositions = new Map();
const moduleCache = new Map();

function initializeCoursePicker() {
  const courseDrawer = document.getElementById('course-drawer');
  const courseToggle = document.getElementById('course-toggle');
  if (!courseDrawer || !courseToggle) return () => {};

  const controller = new AbortController();
  let closeTimer = null;
  const setCourseDrawerOpen = open => {
    const sheet = courseDrawer.querySelector('.course-sheet');
    clearTimeout(closeTimer);

    if (open) {
      const bounds = courseToggle.getBoundingClientRect();
      const menuWidth = Math.min(360, window.innerWidth - 16);
      courseDrawer.style.top = `${bounds.bottom + 8}px`;
      courseDrawer.style.left = `${Math.max(8, Math.min(bounds.left, window.innerWidth - menuWidth - 8))}px`;
      courseDrawer.style.width = `${menuWidth}px`;
      courseDrawer.style.setProperty(
        '--course-picker-max-height',
        `${Math.max(180, window.innerHeight - bounds.bottom - 16)}px`,
      );
      courseDrawer.hidden = false;
      courseDrawer.classList.remove('is-closing');
      sheet.classList.remove('is-closing');
    } else {
      courseDrawer.classList.add('is-closing');
      sheet.classList.add('is-closing');
      closeTimer = setTimeout(() => {
        courseDrawer.hidden = true;
        courseDrawer.classList.remove('is-closing');
        sheet.classList.remove('is-closing');
      }, 180);
    }

    courseToggle.setAttribute('aria-expanded', String(open));
  };

  document.addEventListener('click', event => {
    const target = event.target;
    if (target.closest('#course-toggle')) {
      setCourseDrawerOpen(courseDrawer.hidden);
      return;
    }
    const courseOption = target.closest('[data-course-select]');
    if (courseOption) {
      document.getElementById('course-selection-value').value = courseOption.dataset.courseIso;
      courseDrawer.querySelector('.course-sheet').requestSubmit();
      return;
    }

    if (!courseDrawer.hidden && !target.closest('#course-drawer')) {
      setCourseDrawerOpen(false);
    }
  }, { signal: controller.signal });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !courseDrawer.hidden) setCourseDrawerOpen(false);
  }, { signal: controller.signal });

  document.addEventListener('input', event => {
    if (event.target.id !== 'course-language-search') return;
    const query = event.target.value.trim().toLocaleLowerCase();
    let visibleCount = 0;
    document.querySelectorAll('[data-course-option]').forEach(option => {
      const matches = option.dataset.courseSearch.toLocaleLowerCase().includes(query);
      option.hidden = !matches;
      if (matches) visibleCount += 1;
    });
    document.getElementById('course-language-empty').hidden = visibleCount > 0;
  }, { signal: controller.signal });

  return () => {
    controller.abort();
    clearTimeout(closeTimer);
  };
}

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
  const disposeCoursePicker = initializeCoursePicker();
  let disposePage = () => {};
  let disposeProfile = null;

  try {
    if (activeTab === 'dictionary') {
      const module = await loadModule(root.dataset.pageModule);
      disposePage = await module.initializeDictionaryPage();
    } else if (activeTab === 'lessons') {
      const module = await loadModule(root.dataset.pageModule);
      disposePage = await module.initializeLessonsPage();
    } else if (activeTab === 'games') {
      const module = await loadModule(root.dataset.pageModule);
      disposePage = await module.initializeGamesPage();
    } else {
      const profileModule = await loadModule(root.dataset.profileModule);
      disposeProfile = profileModule.initializeProfilePage();
      if (activeTab === 'chats') {
        const chatModule = await loadModule(root.dataset.pageModule);
        const disposeChats = chatModule.initializeChatPage();
        disposePage = () => {
          disposeChats();
          disposeProfile();
        };
      } else {
        disposePage = disposeProfile;
      }
    }
  } catch (error) {
    if (disposeProfile) disposeProfile();
    disposeCoursePicker();
    throw error;
  }

  return () => {
    disposePage();
    disposeCoursePicker();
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

    const usesEmbeddedLessons =
      document.documentElement.dataset.activeTab === 'lessons'
      || nextDocument.documentElement.dataset.activeTab === 'lessons';
    if (document.startViewTransition && !usesEmbeddedLessons) {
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
  if (url.href !== window.location.href) navigate(url.href);
}, true);

window.addEventListener('popstate', () => {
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
