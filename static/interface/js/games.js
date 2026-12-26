export function initializeGamesPage() {
  const root = document.querySelector('.games-interface');
  if (!root) return () => {};

  const overlay = root.querySelector('#gamesSheetOverlay');
  const title = root.querySelector('#gamesSheetTitle');
  const description = root.querySelector('#gamesSheetDesc');
  const close = root.querySelector('#gamesSheetClose');

  function openPreview(mode, desc) {
    title.textContent = `Режим «${mode}»`;
    description.textContent = `Здесь будет экран игры. ${desc || ''}`;
    overlay.hidden = false;
  }

  function closePreview() {
    overlay.hidden = true;
  }

  function handleClick(event) {
    const modeButton = event.target.closest('[data-game-mode]');
    if (modeButton) {
      openPreview(modeButton.dataset.gameMode, modeButton.dataset.gameDesc);
      return;
    }
    if (event.target === overlay) closePreview();
  }

  function handleKeydown(event) {
    if (event.key === 'Escape' && !overlay.hidden) closePreview();
  }

  root.addEventListener('click', handleClick);
  close.addEventListener('click', closePreview);
  document.addEventListener('keydown', handleKeydown);

  return () => {
    root.removeEventListener('click', handleClick);
    close.removeEventListener('click', closePreview);
    document.removeEventListener('keydown', handleKeydown);
  };
}
