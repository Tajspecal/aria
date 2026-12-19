(() => {
const appShell = document.querySelector('.app-shell[data-unread-url]');
let unreadRefreshInProgress = false;
const CACHE_TTL_MS = 15000;
let cachedCounts = null;
let cachedAt = 0;

function applyUnreadCounts(counts) {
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
}

async function refreshUnreadBadges() {
  if (!appShell || document.hidden || unreadRefreshInProgress) return;
  if (cachedCounts && Date.now() - cachedAt < CACHE_TTL_MS) {
    applyUnreadCounts(cachedCounts);
    return;
  }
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
    applyUnreadCounts(counts);
    cachedCounts = counts;
    cachedAt = Date.now();
  } catch (error) {
    console.error('Unable to refresh unread badges.', error);
  } finally {
    unreadRefreshInProgress = false;
  }
}

refreshUnreadBadges();
window.setInterval(refreshUnreadBadges, 30000);
document.addEventListener('visibilitychange', refreshUnreadBadges);
})();
