(() => {
const appShell = document.querySelector('.app-shell[data-unread-url]');
let unreadRefreshInProgress = false;

async function refreshUnreadBadges() {
  if (!appShell || document.hidden || unreadRefreshInProgress) return;
  unreadRefreshInProgress = true;
  try {
    const response = await fetch(appShell.dataset.unreadUrl, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error(`Unable to load unread counts (${response.status}).`);
    }

    const counts = await response.json();
    document.querySelectorAll('[data-unread-badge]').forEach(badge => {
      const kind = badge.dataset.unreadBadge;
      const count = kind === 'total'
        ? counts.total
        : kind === 'folder'
          ? counts[badge.dataset.folder]
          : 0;
      badge.textContent = count > 99 ? '99+' : String(count || '');
      badge.hidden = !count;
    });
  } catch (error) {
    console.error('Unable to refresh unread badges.', error);
  } finally {
    unreadRefreshInProgress = false;
  }
}

refreshUnreadBadges();
window.setInterval(refreshUnreadBadges, 10000);
document.addEventListener('visibilitychange', refreshUnreadBadges);
})();
