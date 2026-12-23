export function initializeLessonsPage() {
  const courseDrawer = document.getElementById('course-drawer');
  const courseToggle = document.getElementById('course-toggle');
  const courseController = new AbortController();
  let courseCloseTimer = null;
  let courseGlobePromise = null;

  const appendCourseScript = url => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Unable to load ${url}`));
    document.body.appendChild(script);
  });

  const loadCourseGlobe = async () => {
    if (window.ariaGlobe) return;
    if (courseGlobePromise) return courseGlobePromise;

    const section = document.getElementById('auth-globe-section');
    courseGlobePromise = (async () => {
      if (!window.GLOBE_DATA) await appendCourseScript(section.dataset.mapDataUrl);
      if (!window.GLOBE_DATA) throw new Error('Map data did not initialize.');
      await appendCourseScript(section.dataset.mapScriptUrl);

      await new Promise((resolve, reject) => {
        let elapsed = 0;
        const timer = setInterval(() => {
          if (window.ariaGlobe) {
            clearInterval(timer);
            resolve();
            return;
          }
          const loading = document.getElementById('globe-loading');
          if (loading?.textContent.includes('Не удалось')) {
            clearInterval(timer);
            reject(new Error('Globe initialization failed.'));
            return;
          }
          elapsed += 100;
          if (elapsed >= 30000) {
            clearInterval(timer);
            reject(new Error('Timed out while initializing the globe.'));
          }
        }, 100);
      });
    })();

    return courseGlobePromise;
  };

  const setCourseDrawerOpen = open => {
    if (!courseDrawer || !courseToggle) return;
    const sheet = courseDrawer.querySelector('.course-sheet');
    clearTimeout(courseCloseTimer);

    if (open) {
      courseDrawer.hidden = false;
      courseDrawer.classList.remove('is-closing');
      sheet.classList.remove('is-closing');
      loadCourseGlobe().catch(error => {
        console.error('Unable to initialize the course selection globe.', error);
        const errorMessage = document.getElementById('globe-err');
        if (errorMessage) {
          errorMessage.textContent = courseDrawer.dataset.globeError;
          errorMessage.hidden = false;
        }
      });
    } else {
      courseDrawer.classList.add('is-closing');
      sheet.classList.add('is-closing');
      courseCloseTimer = setTimeout(() => {
        courseDrawer.hidden = true;
        courseDrawer.classList.remove('is-closing');
        sheet.classList.remove('is-closing');
      }, 180);
    }

    courseToggle.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('course-picker-open', open);
  };

  if (courseDrawer && courseToggle) {
    document.addEventListener('click', event => {
      if (event.target.closest('#course-toggle')) {
        setCourseDrawerOpen(courseDrawer.hidden);
        return;
      }
      if (event.target.closest('[data-course-drawer-close]')) {
        setCourseDrawerOpen(false);
        return;
      }

      const languageTrigger = event.target.closest('#course-language-trigger');
      if (languageTrigger) {
        const picker = document.getElementById('course-language-picker');
        picker.hidden = !picker.hidden;
        languageTrigger.setAttribute('aria-expanded', String(!picker.hidden));
        return;
      }

      const courseOption = event.target.closest('[data-course-select]');
      if (courseOption) {
        document.getElementById('course-selection-value').value = courseOption.dataset.courseIso;
        courseDrawer.querySelector('.course-sheet').requestSubmit();
        return;
      }

      if (!courseDrawer.hidden && !event.target.closest('#course-drawer')) {
        setCourseDrawerOpen(false);
      }
    }, { signal: courseController.signal });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !courseDrawer.hidden) setCourseDrawerOpen(false);
    }, { signal: courseController.signal });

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
    }, { signal: courseController.signal });
  }

  const frame = document.querySelector('.lesson-embed-frame');
  const overlay = document.querySelector('.lesson-control-overlay');
  if (!frame) {
    return () => {
      courseController.abort();
      clearTimeout(courseCloseTimer);
    };
  }

  const modeButton = overlay?.querySelector('.lesson-mode-control');
  const setDuoModeState = (enabled) => {
    overlay?.classList.toggle('is-duo-mode', enabled);
    if (modeButton) {
      modeButton.textContent = enabled ? '🗺️' : '🛤️';
      modeButton.title = enabled ? 'Карта Памира' : 'Режим Duolingo';
      modeButton.setAttribute('aria-label', enabled ? 'Карта Памира' : 'Режим Duolingo');
    }
  };

  const onMessage = (event) => {
    if (event.source !== frame.contentWindow) return;
    if (event.data?.type === 'aria-open-lesson' && event.data.url) {
      window.location.assign(event.data.url);
      return;
    }
    if (event.data?.type === 'aria-lessons-mode') {
      setDuoModeState(Boolean(event.data.duoMode));
      return;
    }
    if (event.data?.type === 'aria-lessons-language') {
      const labels = {
        ru: ['Уроки', 'Игры', 'Словарь', 'Чаты', 'Профиль'],
        tj: ['Дарсҳо', 'Бозиҳо', 'Луғат', 'Чатҳо', 'Профил'],
        en: ['Lessons', 'Games', 'Dictionary', 'Chats', 'Profile'],
        fa: ['درس‌ها', 'بازی‌ها', 'واژگان', 'گفتگو', 'پروفایل']
      }[event.data.lang];
      if (!labels) return;
      document.querySelectorAll('.bottom-nav .bnav-text').forEach((element, index) => {
        if (labels[index]) element.textContent = labels[index];
      });
    }
  };
  window.addEventListener('message', onMessage);

  const onControlClick = (event) => {
    const button = event.target.closest('[data-lesson-action]');
    if (!button) return;
    frame.contentWindow?.postMessage(button.dataset.lessonAction, window.location.origin);
  };
  overlay?.addEventListener('click', onControlClick);

  const hideEmbeddedChrome = () => {
    try {
      const frameDocument = frame.contentDocument;
      if (!frameDocument) return;
      const style = frameDocument.createElement('style');
      style.textContent = `
        body { height: 100dvh !important; overflow: hidden !important; }
        .app { max-width: none !important; width: 100% !important; height: 100dvh !important; margin: 0 !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; }
        .top, .nav { display: none !important; }
      `;
      frameDocument.head.appendChild(style);
    } catch (error) {
      console.error('Unable to configure embedded lessons interface.', error);
    }
  };

  frame.addEventListener('load', hideEmbeddedChrome);
  if (frame.contentDocument?.readyState === 'complete') hideEmbeddedChrome();

  return () => {
    frame.removeEventListener('load', hideEmbeddedChrome);
    overlay?.removeEventListener('click', onControlClick);
    window.removeEventListener('message', onMessage);
    courseController.abort();
    clearTimeout(courseCloseTimer);
  };
}
