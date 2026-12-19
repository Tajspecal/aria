(() => {
const appShell = document.querySelector('.app-shell[data-presence-url]');
let presencePingPending = false;

function getCsrfToken() {
  const cookie = document.cookie
    .split('; ')
    .find(value => value.startsWith('csrftoken='));
  if (cookie) return decodeURIComponent(cookie.slice('csrftoken='.length));
  return document.querySelector('[name=csrfmiddlewaretoken]')?.value || '';
}

async function updatePresence() {
  if (!appShell || document.visibilityState !== 'visible' || presencePingPending) {
    return;
  }

  presencePingPending = true;
  try {
    const response = await fetch(appShell.dataset.presenceUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': getCsrfToken(),
      },
      body: '{}',
      credentials: 'same-origin',
    });
    if (!response.ok) {
      throw new Error(`Presence update failed (${response.status}).`);
    }

    const data = await response.json();
    const onlineUsers = new Set(data.online_user_ids.map(String));
    document.querySelectorAll('[data-note-user-id]').forEach(note => {
      const dot = note.querySelector('.note-online-dot');
      if (dot) dot.hidden = !onlineUsers.has(note.dataset.noteUserId);
    });
    document.querySelectorAll('[data-own-presence]').forEach(dot => {
      dot.hidden = !data.is_online;
    });
  } catch (error) {
    console.error('Unable to update online presence.', error);
  } finally {
    presencePingPending = false;
  }
}

updatePresence();
window.setInterval(updatePresence, 60000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') updatePresence();
});
})();
