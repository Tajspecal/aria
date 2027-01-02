export function initializeLessonsPage() {
  const frame = document.querySelector('.lesson-embed-frame');
  const overlay = document.querySelector('.lesson-control-overlay');
  if (!frame) return () => {};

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
    if (event.data?.type === 'aria-lessons-scroll') {
      const maxOuterScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const outerScroll = Math.min(maxOuterScroll, Math.max(0, Number(event.data.scrollTop || 0)));
      window.scrollTo({top: outerScroll, behavior: 'auto'});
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
  };
}
