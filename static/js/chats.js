const chatFabToggle = document.getElementById('chat-fab-toggle-btn');
const newMessagePanel = document.getElementById('chat-new-message-panel');
const chatToast = document.getElementById('toast');
let chatToastTimer;
let userSearchTimer;
const selectedGroupUsers = new Map();
let selectedGroupTheme = 0;

document.querySelectorAll('.note-slot[data-note-expires-at]').forEach(noteSlot => {
  const expireNote = () => {
    if (noteSlot.id !== 'open-chat-note-modal') {
      noteSlot.remove();
      return;
    }

    const bubble = noteSlot.querySelector('.note-bubble');
    bubble.textContent = noteSlot.dataset.noteEmpty;
    bubble.classList.add('muted');
    noteSlot.removeAttribute('data-note-expires-at');
    const noteText = document.getElementById('chat-note-text');
    if (noteText) noteText.value = '';
    document.querySelector('[data-delete-chat-note]')?.remove();
  };
  const expiryDelay = Date.parse(noteSlot.dataset.noteExpiresAt) - Date.now();
  window.setTimeout(expireNote, Math.max(0, expiryDelay));
});

function showChatNotice(message) {
  if (!chatToast) return;
  chatToast.textContent = message;
  chatToast.hidden = false;
  chatToast.classList.add('show');
  clearTimeout(chatToastTimer);
  chatToastTimer = setTimeout(() => {
    chatToast.classList.remove('show');
    chatToast.hidden = true;
  }, 2300);
}

function csrfToken() {
  const cookie = document.cookie
    .split('; ')
    .find(value => value.startsWith('csrftoken='));
  if (cookie) return decodeURIComponent(cookie.slice('csrftoken='.length));
  return document.querySelector('[name=csrfmiddlewaretoken]')?.value || '';
}

function selectUserForRequest(userId, displayName, username) {
  const panel = document.getElementById('chat-new-message-panel');
  document.getElementById('chat-recipient-id').value = userId;
  const status = document.getElementById('chat-new-message-status');
  status.textContent = `${displayName} (@${username})`;
  status.classList.remove('chat-message-error');
  document.getElementById('chat-request-form').hidden = false;
  document.getElementById('chat-user-results').replaceChildren();
  document.getElementById('chat-user-search-results').hidden = true;
  panel.hidden = false;
  chatFabToggle.setAttribute('aria-expanded', 'true');
  document.getElementById('chat-opening-message').focus();
}

function renderSelectedGroupUsers() {
  const selected = document.getElementById('chat-group-selected');
  if (!selected) return;
  selected.replaceChildren();
  selectedGroupUsers.forEach((user, userId) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chat-group-member-chip';
    chip.dataset.removeGroupUser = userId;
    chip.textContent = `${user.name} (@${user.username}) ×`;
    selected.append(chip);
  });
}

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRFToken': csrfToken(),
    },
    body: JSON.stringify(payload),
    credentials: 'same-origin',
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || response.statusText);
  return data;
}

function formatMessageTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function appendMessage(container, message) {
  if (container.querySelector(`[data-message-id="${message.id}"]`)) return;

  if (message.is_system) {
    const systemRow = document.createElement('div');
    systemRow.className = 'msg-bubble-row system';
    systemRow.dataset.messageId = message.id;
    const systemMessage = document.createElement('div');
    systemMessage.className = 'msg-system-pill';
    systemMessage.textContent = message.content;
    systemRow.append(systemMessage);
    container.append(systemRow);
    return;
  }

  const ownMessage = String(message.sender_id) === container.dataset.userId;
  const row = document.createElement('div');
  row.className = `msg-bubble-row ${ownMessage ? 'outgoing' : 'incoming'}`;
  row.dataset.messageId = message.id;

  if (container.dataset.groupChat === 'true' && !ownMessage && message.sender_name) {
    const sender = document.createElement('div');
    sender.className = 'msg-sender';
    sender.textContent = message.sender_name;
    row.append(sender);
  }

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';
  bubble.textContent = message.content;
  const time = document.createElement('div');
  time.className = 'msg-time';
  time.textContent = formatMessageTime(message.created_at);

  row.append(bubble, time);
  container.append(row);
  container.closest('.messages-feed').scrollTop =
    container.closest('.messages-feed').scrollHeight;
}

function connectConversationSocket(container) {
  const scheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const url = `${scheme}//${window.location.host}${container.dataset.socketUrl}`;
  let retryDelay = 1000;
  let reconnectTimer;
  let socket;
  let shouldReconnect = true;

  const connect = () => {
    socket = new WebSocket(url);
    socket.addEventListener('open', () => { retryDelay = 1000; });
    socket.addEventListener('message', event => {
      try {
        appendMessage(container, JSON.parse(event.data));
      } catch (error) {
        console.error('Unable to read a chat update.', error);
      }
    });
    socket.addEventListener('close', () => {
      if (!shouldReconnect) return;
      reconnectTimer = setTimeout(connect, retryDelay);
      retryDelay = Math.min(retryDelay * 2, 15000);
    });
    socket.addEventListener('error', () => socket.close());
  };

  connect();
  window.addEventListener('beforeunload', () => {
    shouldReconnect = false;
    clearTimeout(reconnectTimer);
    if (socket) socket.close();
  }, { once: true });
}

const messageContainer = document.getElementById('chat-messages');
if (messageContainer) {
  fetch(messageContainer.dataset.messagesUrl, { credentials: 'same-origin' })
    .then(response => {
      if (!response.ok) throw new Error(`Unable to load messages (${response.status}).`);
      return response.json();
    })
    .then(data => {
      messageContainer.replaceChildren();
      data.messages.forEach(message => appendMessage(messageContainer, message));
      connectConversationSocket(messageContainer);
    })
    .catch(error => showChatNotice(error.message));
}

document.addEventListener('submit', async event => {
  if (event.target.id === 'chat-composer-form') {
    event.preventDefault();
    const form = event.target;
    const input = form.querySelector('#chat-msg-input');
    const content = input.value.trim();
    if (!content) return;

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const message = await postJson(form.dataset.messagesUrl, { content });
      appendMessage(messageContainer, message);
      input.value = '';
    } catch (error) {
      showChatNotice(error.message);
    } finally {
      button.disabled = false;
      input.focus();
    }
    return;
  }

  if (event.target.id === 'chat-request-form') {
    event.preventDefault();
    const form = event.target;
    const panel = document.getElementById('chat-new-message-panel');
    const status = document.getElementById('chat-new-message-status');
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const data = await postJson(form.dataset.requestUrl, {
        recipient_id: document.getElementById('chat-recipient-id').value,
        opening_message: document.getElementById('chat-opening-message').value,
      });
      if (data.status === 'conversation_exists') {
        window.location.href = `/app/?tab=chats&chat=${encodeURIComponent(data.conversation_id)}`;
        return;
      }
      status.textContent = panel.dataset.requestSent;
      form.hidden = true;
    } catch (error) {
      status.textContent = error.message;
      status.classList.add('chat-message-error');
    } finally {
      button.disabled = false;
    }
    return;
  }

  if (event.target.id === 'chat-note-form') {
    event.preventDefault();
    const form = event.target;
    const errorBox = document.getElementById('chat-note-error');
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    errorBox.textContent = '';
    try {
      await postJson(form.dataset.publishUrl, {
        text: document.getElementById('chat-note-text').value,
      });
      window.location.reload();
    } catch (error) {
      errorBox.textContent = error.message;
      button.disabled = false;
    }
    return;
  }

  if (event.target.id === 'chat-group-form') {
    event.preventDefault();
    const form = event.target;
    const errorBox = document.getElementById('chat-group-error');
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    errorBox.textContent = '';
    try {
      const data = await postJson(form.dataset.createUrl, {
        name: document.getElementById('chat-group-name').value,
        description: document.getElementById('chat-group-description').value,
        language: document.getElementById('chat-group-language').value,
        theme_index: selectedGroupTheme,
        member_ids: Array.from(selectedGroupUsers.keys()),
      });
      window.location.href = `/app/?tab=chats&chat=grp_${encodeURIComponent(data.id)}`;
    } catch (error) {
      errorBox.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  }
});

document.addEventListener('input', event => {
  const input = event.target;
  const inNewMessagePanel = input.id === 'chat-user-search';
  const inChatSearch = input.id === 'chat-search-input';
  const inGroupMemberSearch = input.id === 'chat-group-user-search';
  if (!inNewMessagePanel && !inChatSearch && !inGroupMemberSearch) return;

  clearTimeout(userSearchTimer);
  const query = input.value.trim().replace(/^@/, '').trim();
  const results = document.getElementById(
    inNewMessagePanel
      ? 'chat-user-results'
      : inGroupMemberSearch
        ? 'chat-group-user-results'
        : 'chat-user-search-results',
  );
  if (inNewMessagePanel) {
    document.getElementById('chat-request-form').hidden = true;
    document.getElementById('chat-new-message-status').textContent = '';
  }
  results.replaceChildren();
  results.hidden = true;
  if (query.length < 2) return;

  userSearchTimer = setTimeout(async () => {
    try {
      const response = await fetch(
        `${results.dataset.searchUrl}?q=${encodeURIComponent(query)}`,
        {
          credentials: 'same-origin',
        },
      );
      if (!response.ok) throw new Error(`Search failed (${response.status}).`);
      const data = await response.json();
      results.replaceChildren();
      data.results.forEach(user => {
        if (inChatSearch) {
          const row = document.createElement('a');
          const profileUrl = new URL(results.dataset.profileUrl, window.location.origin);
          profileUrl.searchParams.set('tab', 'chats');
          profileUrl.searchParams.set('profile', user.id);
          row.href = profileUrl.toString();
          row.className = 'chat-profile-search-result';
          const avatar = document.createElement('span');
          avatar.className = 'chat-search-result-avatar';
          avatar.textContent = user.display_name.slice(0, 1).toUpperCase();
          const identity = document.createElement('span');
          identity.className = 'chat-search-result-identity';
          const name = document.createElement('strong');
          name.textContent = user.display_name;
          const username = document.createElement('span');
          username.textContent = `@${user.username}`;
          identity.append(name, username);
          row.append(avatar, identity);
          results.append(row);
          return;
        }

        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'member-pick-row';
        if (inGroupMemberSearch) {
          row.dataset.groupUserId = user.id;
        } else {
          row.dataset.userId = user.id;
          row.dataset.displayName = user.display_name;
          row.dataset.username = user.username;
        }
        row.textContent = `${user.display_name} (@${user.username})`;
        results.append(row);
      });
      results.hidden = data.results.length === 0;
    } catch (error) {
      if (inNewMessagePanel) {
        const status = document.getElementById('chat-new-message-status');
        status.textContent = error.message;
        status.classList.add('chat-message-error');
      }
    }
  }, 250);
});

document.addEventListener('click', async event => {
  const profileLink = event.target.closest('[data-chat-profile-url]');
  if (profileLink) {
    event.preventDefault();
    event.stopPropagation();
    window.location.href = profileLink.dataset.chatProfileUrl;
    return;
  }

  const toggle = event.target.closest('#chat-fab-toggle-btn');
  if (toggle && newMessagePanel) {
    newMessagePanel.hidden = !newMessagePanel.hidden;
    toggle.setAttribute('aria-expanded', String(!newMessagePanel.hidden));
    if (!newMessagePanel.hidden) document.getElementById('chat-user-search').focus();
    return;
  }

  if (event.target.closest('[data-open-chat-group]')) {
    newMessagePanel.hidden = true;
    chatFabToggle.setAttribute('aria-expanded', 'false');
    selectedGroupUsers.clear();
    selectedGroupTheme = 0;
    document.querySelectorAll('[data-chat-group-theme]').forEach((button, index) => {
      button.classList.toggle('active', index === 0);
    });
    document.getElementById('chat-group-form').reset();
    document.getElementById('chat-group-user-results').replaceChildren();
    document.getElementById('chat-group-user-results').hidden = true;
    document.getElementById('chat-group-error').textContent = '';
    renderSelectedGroupUsers();
    document.getElementById('chat-group-modal').hidden = false;
    document.getElementById('chat-group-name').focus();
    return;
  }

  const openNote = event.target.closest('#open-chat-note-modal');
  if (openNote) {
    document.getElementById('chat-note-modal').hidden = false;
    document.getElementById('chat-note-text').focus();
    return;
  }

  if (event.target.closest('[data-close-chat-note]') ||
      event.target.id === 'chat-note-modal') {
    document.getElementById('chat-note-modal').hidden = true;
    return;
  }

  const deleteNoteButton = event.target.closest('[data-delete-chat-note]');
  if (deleteNoteButton) {
    deleteNoteButton.disabled = true;
    try {
      await postJson(deleteNoteButton.dataset.deleteUrl, {});
      window.location.reload();
    } catch (error) {
      document.getElementById('chat-note-error').textContent = error.message;
      deleteNoteButton.disabled = false;
    }
    return;
  }

  if (event.target.closest('[data-close-chat-group]') ||
      event.target.id === 'chat-group-modal') {
    document.getElementById('chat-group-modal').hidden = true;
    return;
  }

  const groupTheme = event.target.closest('[data-chat-group-theme]');
  if (groupTheme) {
    selectedGroupTheme = Number(groupTheme.dataset.chatGroupTheme);
    document.querySelectorAll('[data-chat-group-theme]').forEach(button => {
      button.classList.toggle('active', button === groupTheme);
    });
    return;
  }

  const groupUser = event.target.closest('[data-group-user-id]');
  if (groupUser) {
    const userId = groupUser.dataset.groupUserId;
    const userName = groupUser.textContent.trim();
    if (selectedGroupUsers.has(userId)) {
      selectedGroupUsers.delete(userId);
      groupUser.classList.remove('picked');
    } else {
      const [name, username = ''] = userName.split(' (@');
      selectedGroupUsers.set(userId, {
        name,
        username: username.replace(/\)$/, ''),
      });
      groupUser.classList.add('picked');
    }
    renderSelectedGroupUsers();
    return;
  }

  const removeGroupUser = event.target.closest('[data-remove-group-user]');
  if (removeGroupUser) {
    selectedGroupUsers.delete(removeGroupUser.dataset.removeGroupUser);
    document.querySelectorAll('[data-group-user-id]').forEach(button => {
      if (button.dataset.groupUserId === removeGroupUser.dataset.removeGroupUser) {
        button.classList.remove('picked');
      }
    });
    renderSelectedGroupUsers();
    return;
  }

  const userResult = event.target.closest('#chat-user-results [data-user-id]');
  if (userResult) {
    selectUserForRequest(
      userResult.dataset.userId,
      userResult.dataset.displayName,
      userResult.dataset.username,
    );
    return;
  }

  const publicMessageButton = event.target.closest('[data-public-message-user]');
  if (publicMessageButton) {
    publicMessageButton.disabled = true;
    try {
      const data = await postJson(
        publicMessageButton.dataset.requestUrl,
        { recipient_id: publicMessageButton.dataset.publicMessageUser },
      );
      if (data.status === 'conversation_exists') {
        window.location.href = `/app/?tab=chats&chat=${encodeURIComponent(data.conversation_id)}`;
      } else {
        showChatNotice(publicMessageButton.dataset.requestSent);
      }
    } catch (error) {
      showChatNotice(error.message);
    } finally {
      publicMessageButton.disabled = false;
    }
    return;
  }

  const followButton = event.target.closest('[data-public-follow-user]');
  if (followButton) {
    followButton.disabled = true;
    try {
      const data = await postJson(followButton.dataset.followUrl, {
        user_id: followButton.dataset.publicFollowUser,
      });
      followButton.classList.toggle('is-following', data.following);
      followButton.setAttribute('aria-pressed', String(data.following));
      followButton.textContent = data.following
        ? `✓ ${followButton.dataset.followingLabel}`
        : `+ ${followButton.dataset.followLabel}`;
      const followersCount = document.querySelector('[data-profile-followers]');
      if (followersCount) followersCount.textContent = data.followers_count;
    } catch (error) {
      showChatNotice(error.message);
    } finally {
      followButton.disabled = false;
    }
    return;
  }

  const requestAction = event.target.closest('[data-request-action]');
  if (requestAction) {
    const actions = requestAction.closest('[data-request-id]');
    actions.querySelectorAll('button').forEach(button => { button.disabled = true; });
    try {
      const data = await postJson(`/chats/api/requests/${actions.dataset.requestId}/`, {
        action: requestAction.dataset.requestAction,
      });
      if (data.status === 'accepted') {
        window.location.href = `/app/?tab=chats&chat=${encodeURIComponent(data.conversation_id)}`;
      } else {
        window.location.href = '/app/?tab=chats&folder=requests';
      }
    } catch (error) {
      showChatNotice(error.message);
      actions.querySelectorAll('button').forEach(button => { button.disabled = false; });
    }
    return;
  }

  if (newMessagePanel && !event.target.closest('#chat-fab-root')) {
    newMessagePanel.hidden = true;
    chatFabToggle.setAttribute('aria-expanded', 'false');
  }
  const globalSearchResults = document.getElementById('chat-user-search-results');
  if (globalSearchResults && !event.target.closest('.search-box-wrap')) {
    globalSearchResults.hidden = true;
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && newMessagePanel && !newMessagePanel.hidden) {
    newMessagePanel.hidden = true;
    chatFabToggle.setAttribute('aria-expanded', 'false');
  }
  if (event.key === 'Escape') {
    const groupModal = document.getElementById('chat-group-modal');
    if (groupModal) groupModal.hidden = true;
    const noteModal = document.getElementById('chat-note-modal');
    if (noteModal) noteModal.hidden = true;
  }
});
