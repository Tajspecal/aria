export function initializeChatPage() {
const controller = new AbortController();
let socketCleanup = () => {};
const expiryTimers = [];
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
  expiryTimers.push(window.setTimeout(expireNote, Math.max(0, expiryDelay)));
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

function channelMuteKey(button) {
  return `aria:channel-muted:${button.dataset.userId}:${button.dataset.channelId}`;
}

function setChannelMuted(button, muted) {
  button.dataset.muted = String(muted);
  button.setAttribute('aria-pressed', String(muted));
  button.textContent = muted
    ? `🔔 ${button.dataset.unmuteLabel}`
    : `🔕 ${button.dataset.muteLabel}`;
}

document.querySelectorAll('[data-channel-mute]').forEach(button => {
  try {
    setChannelMuted(button, localStorage.getItem(channelMuteKey(button)) === 'true');
  } catch (error) {
    showChatNotice(error.message);
  }
});

function csrfToken() {
  const cookie = document.cookie
    .split('; ')
    .find(value => value.startsWith('csrftoken='));
  if (cookie) return decodeURIComponent(cookie.slice('csrftoken='.length));
  return document.querySelector('[name=csrfmiddlewaretoken]')?.value || '';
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
    const avatar = document.createElement('span');
    avatar.className = 'chat-group-chip-avatar';
    avatar.textContent = user.name.slice(0, 1).toUpperCase();
    const label = document.createElement('span');
    label.textContent = user.name;
    const remove = document.createElement('span');
    remove.className = 'chat-group-chip-remove';
    remove.textContent = '×';
    chip.append(avatar, label, remove);
    selected.append(chip);
  });
}

async function loadMutualGroupUsers(query = '') {
  const results = document.getElementById('chat-group-user-results');
  if (!results) return;
  results.replaceChildren();
  results.hidden = true;
  try {
    const params = new URLSearchParams({ scope: 'mutual', q: query });
    const response = await fetch(
      `${results.dataset.searchUrl}?${params.toString()}`,
      { credentials: 'same-origin' },
    );
    if (!response.ok) throw new Error(`Search failed (${response.status}).`);
    const data = await response.json();
    data.results.forEach(user => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'member-pick-row chat-group-profile-row';
      row.dataset.groupUserId = user.id;
      row.dataset.displayName = user.display_name;
      row.dataset.username = user.username;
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
      const check = document.createElement('span');
      check.className = 'member-check-circle';
      check.textContent = '✓';
      row.append(avatar, identity, check);
      if (selectedGroupUsers.has(String(user.id))) row.classList.add('picked');
      results.append(row);
    });
    results.hidden = data.results.length === 0;
  } catch (error) {
    showChatNotice(error.message);
  }
}

async function loadGroupInviteUsers(query = '') {
  const results = document.getElementById('chat-group-invite-results');
  if (!results) return;
  results.replaceChildren();
  results.dataset.query = query;
  try {
    const params = new URLSearchParams({ scope: 'mutual', q: query });
    const response = await fetch(
      `${document.getElementById('chat-group-invite-search').dataset.searchUrl}?${params.toString()}`,
      { credentials: 'same-origin' },
    );
    if (!response.ok) throw new Error(`Search failed (${response.status}).`);
    const data = await response.json();
    data.results.forEach(user => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'member-pick-row chat-group-profile-row';
      row.dataset.inviteGroupMember = user.id;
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
      const action = document.createElement('span');
      action.className = 'group-invite-action';
      action.textContent = '+';
      row.append(avatar, identity, action);
      results.append(row);
    });
    if (!data.results.length) {
      results.textContent = document.getElementById(
        'chat-group-invite-search',
      ).dataset.emptyLabel;
    }
  } catch (error) {
    showChatNotice(error.message);
  }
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

function scrollToLatestMessage(container) {
  const latestMessage = container.lastElementChild;
  if (!latestMessage) return;
  requestAnimationFrame(() => latestMessage.scrollIntoView({ block: 'end' }));
}

function appendMessage(container, message, shouldScroll = true) {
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
    if (shouldScroll) scrollToLatestMessage(container);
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
  if (shouldScroll) scrollToLatestMessage(container);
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
  }, { once: true, signal: controller.signal });
  socketCleanup = () => {
    shouldReconnect = false;
    clearTimeout(reconnectTimer);
    if (socket) socket.close();
  };
}

const messageContainer = document.getElementById('chat-messages');
if (messageContainer) {
  fetch(messageContainer.dataset.messagesUrl, {
    credentials: 'same-origin',
    signal: controller.signal,
  })
    .then(response => {
      if (!response.ok) throw new Error(`Unable to load messages (${response.status}).`);
      return response.json();
    })
    .then(data => {
      messageContainer.replaceChildren();
      data.messages.forEach(
        message => appendMessage(messageContainer, message, false),
      );
      scrollToLatestMessage(messageContainer);
      connectConversationSocket(messageContainer);
    })
    .catch(error => {
      if (error.name !== 'AbortError') showChatNotice(error.message);
    });
}

if (!messageContainer) {
  const channelFeed = document.getElementById('messages-feed');
  if (channelFeed?.querySelector('.channel-post-card')) {
    scrollToLatestMessage(channelFeed);
  }
}

document.addEventListener('submit', async event => {
  if (event.target.matches('[data-channel-post-form]')) {
    event.preventDefault();
    const form = event.target;
    const input = form.querySelector('textarea');
    const button = form.querySelector('button[type="submit"]');
    const errorBox = form.querySelector('[role="alert"]');
    const content = input.value.trim();
    if (!content) return;
    button.disabled = true;
    errorBox.textContent = '';
    try {
      await postJson(form.dataset.url, { content });
      window.location.reload();
    } catch (error) {
      errorBox.textContent = error.message;
      button.disabled = false;
      input.focus();
    }
    return;
  }

  if (event.target.matches('[data-channel-comment-form]')) {
    event.preventDefault();
    const form = event.target;
    const input = form.querySelector('input[type="text"]');
    const button = form.querySelector('button[type="submit"]');
    const errorBox = form.querySelector('[role="alert"]');
    const content = input.value.trim();
    if (!content) return;
    button.disabled = true;
    errorBox.textContent = '';
    try {
      await postJson(form.dataset.url, { content });
      window.location.reload();
    } catch (error) {
      errorBox.textContent = error.message;
      button.disabled = false;
      input.focus();
    }
    return;
  }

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
  const inChatSearch = input.id === 'chat-search-input';
  const inGroupMemberSearch = input.id === 'chat-group-user-search';
  const inGroupInviteSearch = input.id === 'chat-group-invite-search';
  if (!inChatSearch && !inGroupMemberSearch && !inGroupInviteSearch) return;

  clearTimeout(userSearchTimer);
  const query = input.value.trim().replace(/^@/, '').trim();
  if (inGroupInviteSearch) {
    userSearchTimer = setTimeout(() => loadGroupInviteUsers(query), 250);
    return;
  }
  if (inGroupMemberSearch) {
    clearTimeout(userSearchTimer);
    userSearchTimer = setTimeout(() => loadMutualGroupUsers(query), 250);
    return;
  }
  const results = document.getElementById(
    inGroupMemberSearch ? 'chat-group-user-results' : 'chat-user-search-results',
  );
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
      showChatNotice(error.message);
    }
  }, 250);
}, { signal: controller.signal });

document.addEventListener('click', async event => {
  const profileLink = event.target.closest('[data-chat-profile-url]');
  if (profileLink) {
    event.preventDefault();
    event.stopPropagation();
    window.location.href = profileLink.dataset.chatProfileUrl;
    return;
  }

  const groupAddOpen = event.target.closest('[data-group-add-open]');
  if (groupAddOpen) {
    const modal = document.getElementById('chat-group-invite-modal');
    const input = document.getElementById('chat-group-invite-search');
    input.value = '';
    modal.hidden = false;
    await loadGroupInviteUsers();
    input.focus();
    return;
  }

  if (event.target.closest('[data-close-group-invite]') ||
      event.target.id === 'chat-group-invite-modal') {
    document.getElementById('chat-group-invite-modal').hidden = true;
    return;
  }

  const inviteGroupMember = event.target.closest('[data-invite-group-member]');
  if (inviteGroupMember) {
    inviteGroupMember.disabled = true;
    const results = document.getElementById('chat-group-invite-results');
    try {
      const data = await postJson(results.dataset.addUrl, {
        user_ids: [inviteGroupMember.dataset.inviteGroupMember],
      });
      if (data.added) {
        showChatNotice(document.getElementById(
          'chat-group-invite-search',
        ).dataset.addedMessage);
        window.setTimeout(() => window.location.reload(), 500);
      } else {
        showChatNotice(document.getElementById(
          'chat-group-invite-search',
        ).dataset.existsMessage);
        inviteGroupMember.disabled = false;
      }
    } catch (error) {
      showChatNotice(error.message);
      inviteGroupMember.disabled = false;
    }
    return;
  }

  const leaveGroupButton = event.target.closest('[data-group-leave]');
  if (leaveGroupButton) {
    if (!window.confirm(leaveGroupButton.dataset.confirm)) return;
    leaveGroupButton.disabled = true;
    try {
      await postJson(leaveGroupButton.dataset.url, {});
      showChatNotice(leaveGroupButton.dataset.success);
      window.setTimeout(() => {
        window.location.href = leaveGroupButton.dataset.listUrl;
      }, 500);
    } catch (error) {
      showChatNotice(error.message);
      leaveGroupButton.disabled = false;
    }
    return;
  }

  const channelMuteButton = event.target.closest('[data-channel-mute]');
  if (channelMuteButton) {
    try {
      const muted = channelMuteButton.dataset.muted !== 'true';
      localStorage.setItem(channelMuteKey(channelMuteButton), String(muted));
      setChannelMuted(channelMuteButton, muted);
    } catch (error) {
      showChatNotice(error.message);
    }
    return;
  }

  const profileMenu = document.getElementById('chat-profile-menu');
  if (profileMenu && !profileMenu.hidden &&
      !event.target.closest('#chat-profile-menu, .chat-profile-menu-toggle')) {
    profileMenu.hidden = true;
    document.querySelector('.chat-profile-menu-toggle')
      ?.setAttribute('aria-expanded', 'false');
  }

  const profileMenuToggle = event.target.closest('.chat-profile-menu-toggle');
  if (profileMenuToggle) {
    const menu = document.getElementById('chat-profile-menu');
    menu.hidden = !menu.hidden;
    profileMenuToggle.setAttribute('aria-expanded', String(!menu.hidden));
    return;
  }

  if (event.target.closest('[data-profile-report-open]')) {
    const modal = document.querySelector('[data-profile-report-modal]');
    if (profileMenu) {
      profileMenu.hidden = true;
      document.querySelector('.chat-profile-menu-toggle')
        ?.setAttribute('aria-expanded', 'false');
    }
    modal.hidden = false;
    modal.querySelector('select').focus();
    return;
  }

  if (event.target.closest('[data-profile-report-close]') ||
      event.target.matches('[data-profile-report-modal]')) {
    document.querySelector('[data-profile-report-modal]').hidden = true;
    return;
  }

  const profileBlockButton = event.target.closest('[data-profile-block-toggle]');
  if (profileBlockButton) {
    if (profileBlockButton.dataset.confirm &&
        !window.confirm(profileBlockButton.dataset.confirm)) return;
    profileBlockButton.disabled = true;
    try {
      await postJson(profileBlockButton.dataset.url, {
        user_id: profileBlockButton.dataset.userId,
        action: profileBlockButton.dataset.action,
      });
      showChatNotice(profileBlockButton.dataset.successMessage);
      window.setTimeout(() => window.location.reload(), 700);
    } catch (error) {
      showChatNotice(error.message);
      profileBlockButton.disabled = false;
    }
    return;
  }

  const toggle = event.target.closest('#chat-fab-toggle-btn');
  if (toggle && newMessagePanel) {
    newMessagePanel.hidden = !newMessagePanel.hidden;
    toggle.setAttribute('aria-expanded', String(!newMessagePanel.hidden));
    if (!newMessagePanel.hidden) {
      newMessagePanel.querySelector('[data-open-chat-user-search]').focus();
    }
    return;
  }

  if (event.target.closest('[data-open-chat-user-search]')) {
    newMessagePanel.hidden = true;
    chatFabToggle.setAttribute('aria-expanded', 'false');
    document.getElementById('chat-search-input').focus();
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
    loadMutualGroupUsers();
    return;
  }

  if (event.target.closest('[data-open-chat-delete]')) {
    newMessagePanel.hidden = true;
    chatFabToggle.setAttribute('aria-expanded', 'false');
    document.querySelectorAll('[data-chat-delete-id]').forEach(input => {
      input.checked = false;
    });
    const deleteButton = document.getElementById('chat-delete-selected');
    if (deleteButton) deleteButton.disabled = true;
    document.getElementById('chat-delete-modal').hidden = false;
    return;
  }

  if (event.target.closest('[data-close-chat-delete]') ||
      event.target.id === 'chat-delete-modal') {
    document.getElementById('chat-delete-modal').hidden = true;
    return;
  }

  const deleteChatButton = event.target.closest('#chat-delete-selected');
  if (deleteChatButton) {
    const chatIds = Array.from(
      document.querySelectorAll('[data-chat-delete-id]:checked'),
      input => input.dataset.chatDeleteId,
    );
    if (!chatIds.length) return;
    if (!window.confirm(deleteChatButton.dataset.confirm)) return;
    deleteChatButton.disabled = true;
    try {
      await postJson(deleteChatButton.dataset.deleteUrl, { chat_ids: chatIds });
      showChatNotice(deleteChatButton.dataset.success);
      window.setTimeout(() => window.location.reload(), 500);
    } catch (error) {
      showChatNotice(error.message);
      deleteChatButton.disabled = false;
    }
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
    if (selectedGroupUsers.has(userId)) {
      selectedGroupUsers.delete(userId);
      groupUser.classList.remove('picked');
    } else {
      selectedGroupUsers.set(userId, {
        name: groupUser.dataset.displayName || groupUser.textContent.trim(),
        username: groupUser.dataset.username || '',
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

  const channelSubscriptionButton = event.target.closest('[data-channel-subscription-toggle]');
  if (channelSubscriptionButton) {
    channelSubscriptionButton.disabled = true;
    try {
      const data = await postJson(channelSubscriptionButton.dataset.url, {});
      channelSubscriptionButton.classList.toggle('subscribed', data.subscribed);
      channelSubscriptionButton.textContent = data.subscribed
        ? `✓ ${channelSubscriptionButton.dataset.subscribedLabel}`
        : `+ ${channelSubscriptionButton.dataset.subscribeLabel}`;
      showChatNotice(
        data.subscribed
          ? channelSubscriptionButton.dataset.subscribedLabel
          : channelSubscriptionButton.dataset.subscribeLabel,
      );
    } catch (error) {
      showChatNotice(error.message);
    } finally {
      channelSubscriptionButton.disabled = false;
    }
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
}, { signal: controller.signal });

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
    const reportModal = document.querySelector('[data-profile-report-modal]');
    if (reportModal) reportModal.hidden = true;
    const profileMenu = document.getElementById('chat-profile-menu');
    if (profileMenu) profileMenu.hidden = true;
    const deleteModal = document.getElementById('chat-delete-modal');
    if (deleteModal) deleteModal.hidden = true;
    document.querySelector('.chat-profile-menu-toggle')
      ?.setAttribute('aria-expanded', 'false');
  }
}, { signal: controller.signal });

document.addEventListener('submit', async event => {
  const reportForm = event.target.closest('[data-profile-report-form]');
  if (!reportForm) return;

  event.preventDefault();
  const submitButton = reportForm.querySelector('[type="submit"]');
  submitButton.disabled = true;
  try {
    await postJson(reportForm.dataset.url, {
      user_id: reportForm.dataset.userId,
      reason: reportForm.elements.reason.value,
      details: reportForm.elements.details.value,
    });
    document.querySelector('[data-profile-report-modal]').hidden = true;
    reportForm.reset();
    showChatNotice(reportForm.dataset.successMessage);
  } catch (error) {
    showChatNotice(error.message);
  } finally {
    submitButton.disabled = false;
  }
}, { signal: controller.signal });

document.addEventListener('change', event => {
  if (!event.target.matches('[data-chat-delete-id]')) return;
  const deleteButton = document.getElementById('chat-delete-selected');
  if (!deleteButton) return;
  deleteButton.disabled =
    document.querySelectorAll('[data-chat-delete-id]:checked').length === 0;
}, { signal: controller.signal });

return () => {
  controller.abort();
  socketCleanup();
  expiryTimers.forEach(timer => clearTimeout(timer));
  clearTimeout(chatToastTimer);
  clearTimeout(userSearchTimer);
};
}
