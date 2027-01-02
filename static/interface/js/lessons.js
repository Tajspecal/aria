export function initializeLessonsPage() {
  const frame = document.querySelector('.lesson-embed-frame');
  const overlay = document.querySelector('.lesson-control-overlay');
  if (!frame) return () => {};

  const navigation = document.querySelector('.bottom-nav');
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

  const syncEmbeddedSheetPosition = () => {
    try {
      const frameDocument = frame.contentDocument;
      if (!frameDocument?.documentElement) return;
      const overlap = navigation
        ? Math.max(
            0,
            Math.ceil(
              frame.getBoundingClientRect().bottom
                - navigation.getBoundingClientRect().top,
            ),
          )
        : 0;
      frameDocument.documentElement.style.setProperty(
        '--lesson-bottom-nav-overlap',
        `${overlap}px`,
      );
    } catch (error) {
      console.error('Unable to position the embedded lesson sheet.', error);
    }
  };

  const hideEmbeddedChrome = () => {
    try {
      const frameDocument = frame.contentDocument;
      if (!frameDocument) return;
      if (!frameDocument.getElementById('aria-embedded-lessons-style')) {
        const style = frameDocument.createElement('style');
        style.id = 'aria-embedded-lessons-style';
        style.textContent = `
          body { height: 100% !important; overflow: hidden !important; }
          .app { max-width: none !important; width: 100% !important; height: 100% !important; margin: 0 !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; }
          .top, .nav { display: none !important; }
          .duo-sheet { bottom: var(--lesson-bottom-nav-overlap, 0px); }
        `;
        frameDocument.head.appendChild(style);
      }
      syncEmbeddedSheetPosition();
    } catch (error) {
      console.error('Unable to configure embedded lessons interface.', error);
    }
  };

  const resizeObserver = typeof ResizeObserver === 'undefined'
    ? null
    : new ResizeObserver(syncEmbeddedSheetPosition);
  resizeObserver?.observe(frame);
  if (navigation) resizeObserver?.observe(navigation);
  window.addEventListener('resize', syncEmbeddedSheetPosition);
  window.addEventListener('scroll', syncEmbeddedSheetPosition, true);
  window.visualViewport?.addEventListener('resize', syncEmbeddedSheetPosition);
  frame.addEventListener('load', hideEmbeddedChrome);
  if (frame.contentDocument?.readyState === 'complete') hideEmbeddedChrome();

  return () => {
    frame.removeEventListener('load', hideEmbeddedChrome);
    resizeObserver?.disconnect();
    window.removeEventListener('resize', syncEmbeddedSheetPosition);
    window.removeEventListener('scroll', syncEmbeddedSheetPosition, true);
    window.visualViewport?.removeEventListener('resize', syncEmbeddedSheetPosition);
    overlay?.removeEventListener('click', onControlClick);
    window.removeEventListener('message', onMessage);
  };
}
