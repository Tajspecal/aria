export function initializeChatPage() {
const controller = new AbortController();
let socketCleanup = () => {};
const expiryTimers = [];
const chatFabToggle = document.getElementById('chat-fab-toggle-btn');
const newMessagePanel = document.getElementById('chat-new-message-panel');
const chatToast = document.getElementById('toast');
const chatPage = document.querySelector('.chat-page');
const chatSelectionToolbar = document.querySelector('[data-chat-selection-toolbar]');
let chatToastTimer;
let userSearchTimer;
let chatSearchTimer;
let chatLongPressTimer;
let chatClickSuppressTimer;
let pressedChatRow;
let pressStartX = 0;
let pressStartY = 0;
let suppressChatClickRow;
let chatSelectionMode = false;
let activeMessageEdit = null;
const selectedGroupUsers = new Map();
let selectedGroupTheme = 0;
const pendingPostRequests = new Map();
const deliveryUpdates = new Map();
const messageTimeDelay = 30_000;
let messageTimeTimer;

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

function clearMessageEdit() {
  activeMessageEdit = null;
  const preview = document.querySelector('[data-chat-edit-preview]');
  if (preview) preview.hidden = true;
}

function updateChatSelectionCount() {
  if (!chatPage || !chatSelectionToolbar) return;
  const selectedRows = chatPage.querySelectorAll(
    '[data-selectable-chat].is-selected',
  );
  chatSelectionToolbar.querySelector('[data-chat-selection-count]').textContent =
    String(selectedRows.length);
  chatSelectionToolbar.querySelector('[data-chat-selection-delete]').disabled =
    selectedRows.length === 0;
}

function setChatSelectionMode(enabled) {
  if (!chatPage || !chatSelectionToolbar) return;
  chatSelectionMode = enabled;
  chatPage.classList.toggle('is-selecting', enabled);
  chatSelectionToolbar.hidden = !enabled;
  if (!enabled) {
    chatPage.querySelectorAll('[data-selectable-chat].is-selected')
      .forEach(row => row.classList.remove('is-selected'));
  }
  updateChatSelectionCount();
}

function toggleChatSelection(row) {
  row.classList.toggle('is-selected');
  updateChatSelectionCount();
}

function clearChatLongPress() {
  clearTimeout(chatLongPressTimer);
  pressedChatRow = null;
}

if (chatPage && chatSelectionToolbar) {
  chatPage.addEventListener('pointerdown', event => {
    const row = event.target.closest('[data-selectable-chat]');
    if (!row || chatSelectionMode || event.button !== 0 || !event.isPrimary) return;

    pressedChatRow = row;
    pressStartX = event.clientX;
    pressStartY = event.clientY;
    chatLongPressTimer = window.setTimeout(() => {
      if (!pressedChatRow) return;
      setChatSelectionMode(true);
      pressedChatRow.classList.add('is-selected');
      updateChatSelectionCount();
      suppressChatClickRow = pressedChatRow;
      clearTimeout(chatClickSuppressTimer);
      chatClickSuppressTimer = window.setTimeout(() => {
        suppressChatClickRow = null;
      }, 1000);
    }, 450);
  }, { signal: controller.signal });

  document.addEventListener('pointermove', event => {
    if (!pressedChatRow) return;
    if (Math.abs(event.clientX - pressStartX) > 10 ||
        Math.abs(event.clientY - pressStartY) > 10) {
      clearChatLongPress();
    }
  }, { signal: controller.signal });

  document.addEventListener('pointerup', clearChatLongPress, {
    signal: controller.signal,
  });
  document.addEventListener('pointercancel', clearChatLongPress, {
    signal: controller.signal,
  });

  window.addEventListener('click', event => {
    const row = event.target.closest('[data-selectable-chat]');
    if (!row) return;
    if (row === suppressChatClickRow) {
      event.preventDefault();
      event.stopPropagation();
      suppressChatClickRow = null;
      clearTimeout(chatClickSuppressTimer);
      return;
    }
    if (chatSelectionMode) {
      event.preventDefault();
      event.stopPropagation();
      toggleChatSelection(row);
    }
  }, { capture: true, signal: controller.signal });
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

function postJson(url, payload) {
  const body = JSON.stringify(payload);
  const key = `${url}\n${body}`;
  if (pendingPostRequests.has(key)) return pendingPostRequests.get(key);

  const request = (async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': csrfToken(),
      },
      body,
      credentials: 'same-origin',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || response.statusText);
    return data;
  })();
  pendingPostRequests.set(key, request);
  request.then(
    () => pendingPostRequests.delete(key),
    () => pendingPostRequests.delete(key),
  );
  return request;
}

async function patchJson(url, payload) {
  const response = await fetch(url, {
    method: 'PATCH',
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

function insertMessageInOrder(container, row) {
  const createdAt = Date.parse(row.dataset.createdAt);
  if (!Number.isFinite(createdAt)) {
    container.append(row);
    return;
  }

  const messageId = Number(row.dataset.messageId);
  const nextRow = Array.from(container.children).find(candidate => {
    const candidateTime = Date.parse(candidate.dataset.createdAt);
    if (!Number.isFinite(candidateTime)) return false;
    if (candidateTime !== createdAt) return candidateTime > createdAt;
    const candidateId = Number(candidate.dataset.messageId);
    return Number.isFinite(messageId)
      && Number.isFinite(candidateId)
      && candidateId > messageId;
  });
  container.insertBefore(row, nextRow || null);
}

function refreshMessageTimes(container) {
  clearTimeout(messageTimeTimer);
  const rows = Array.from(container.children);
  const now = Date.now();
  let nextUpdateDelay = Infinity;

  rows.forEach((row, index) => {
    const side = row.classList.contains('outgoing')
      ? 'outgoing'
      : row.classList.contains('incoming')
        ? 'incoming'
        : null;
    if (!side) return;
    const time = row.querySelector('.msg-time');
    const timeValue = time?.querySelector('[data-message-time]');
    const createdAt = Date.parse(row.dataset.createdAt);
    if (!time || !timeValue || !Number.isFinite(createdAt)) return;

    const nextRow = rows[index + 1];
    const nextCreatedAt = Date.parse(nextRow?.dataset.createdAt || '');
    const nextSide = nextRow?.classList.contains('outgoing')
      ? 'outgoing'
      : nextRow?.classList.contains('incoming')
        ? 'incoming'
        : null;
    const sameSender = row.dataset.senderId && nextRow?.dataset.senderId
      ? row.dataset.senderId === nextRow.dataset.senderId
      : true;
    const groupedWithNext = nextSide === side
      && sameSender
      && Number.isFinite(nextCreatedAt)
      && nextCreatedAt >= createdAt
      && nextCreatedAt - createdAt <= messageTimeDelay;
    const showAt = createdAt + messageTimeDelay;
    const showTime = row.dataset.isEdited === 'true'
      || (!groupedWithNext && now >= showAt);

    time.classList.toggle('is-visible', showTime);
    if (!groupedWithNext && !showTime) {
      nextUpdateDelay = Math.min(nextUpdateDelay, showAt - now);
    }
  });

  if (Number.isFinite(nextUpdateDelay)) {
    messageTimeTimer = window.setTimeout(
      () => refreshMessageTimes(container),
      Math.max(0, nextUpdateDelay),
    );
  }
}

function setDeliveryStatus(container, row, status) {
  if (!row.classList.contains('outgoing')) return;
  const marker = row.querySelector('[data-message-status]');
  if (!marker) return;
  const delivered = status === 'delivered';
  marker.dataset.messageStatus = delivered ? 'delivered' : 'sent';
  marker.textContent = delivered ? '✓✓' : '✓';
  marker.setAttribute(
    'aria-label',
    delivered
      ? container.dataset.messageDeliveredLabel
      : container.dataset.messageSentLabel,
  );
  marker.title = marker.getAttribute('aria-label');
}

function markMessageEdited(container, row, isEdited) {
  row.dataset.isEdited = String(Boolean(isEdited));
  const time = row.querySelector('.msg-time');
  if (!time) return;
  let marker = time.querySelector('.msg-edited');
  if (isEdited && !marker) {
    marker = document.createElement('span');
    marker.className = 'msg-edited';
    marker.textContent = container.dataset.messageEditedLabel;
    time.append(marker);
  } else if (!isEdited && marker) {
    marker.remove();
  }
}

function updateEditedMessage(container, message) {
  const row = Array.from(container.children).find(
    candidate => candidate.dataset.messageId === String(message.id),
  );
  if (!row) return;
  const text = row.querySelector('.msg-bubble-text');
  if (text) text.textContent = message.content;
  markMessageEdited(container, row, message.is_edited);
  refreshMessageTimes(container);
}

function updateDeliveryStatus(container, messageId, status) {
  const row = Array.from(container.children).find(
    candidate => candidate.dataset.messageId === String(messageId),
  );
  if (!row) {
    deliveryUpdates.set(String(messageId), status);
    return;
  }
  setDeliveryStatus(container, row, status);
}

function newClientMessageId() {
  if (window.crypto.randomUUID) return window.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0'))
    .join('')
    .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

function appendMessage(container, message, shouldScroll = true, refreshTimes = true) {
  const messageId = String(message.id);
  const existing = Array.from(container.children).find(
    row => row.dataset.messageId === messageId,
  );
  if (existing) {
    if (message.created_at) existing.dataset.createdAt = message.created_at;
    if (message.is_edited) markMessageEdited(container, existing, true);
    if (
      existing.classList.contains('outgoing')
      && message.delivery_status
    ) {
      setDeliveryStatus(container, existing, message.delivery_status);
    } else if (existing.classList.contains('is-pending')) {
      setDeliveryStatus(container, existing, 'sent');
    }
    const deliveryStatus = deliveryUpdates.get(messageId);
    if (deliveryStatus) {
      setDeliveryStatus(container, existing, deliveryStatus);
      deliveryUpdates.delete(messageId);
    }
    insertMessageInOrder(container, existing);
    if (refreshTimes) refreshMessageTimes(container);
    return existing;
  }

  const pending = message.client_message_id
    ? Array.from(container.children).find(
        row => row.dataset.clientMessageId === message.client_message_id,
      )
    : null;
  if (pending) {
    pending.dataset.messageId = messageId;
    pending.dataset.createdAt = message.created_at;
    pending.classList.remove('is-pending');
    const time = pending.querySelector('[data-message-time]');
    if (time) time.textContent = formatMessageTime(message.created_at);
    setDeliveryStatus(
      container,
      pending,
      message.delivery_status || 'sent',
    );
    const deliveryStatus = deliveryUpdates.get(messageId);
    if (deliveryStatus) {
      setDeliveryStatus(container, pending, deliveryStatus);
      deliveryUpdates.delete(messageId);
    }
    insertMessageInOrder(container, pending);
    if (refreshTimes) refreshMessageTimes(container);
    if (shouldScroll) scrollToLatestMessage(container);
    return pending;
  }

  if (message.is_system) {
    const systemRow = document.createElement('div');
    systemRow.className = 'msg-bubble-row system';
    systemRow.dataset.messageId = messageId;
    const systemMessage = document.createElement('div');
    systemMessage.className = 'msg-system-pill';
    systemMessage.textContent = message.content;
    if (message.created_at) systemRow.dataset.createdAt = message.created_at;
    systemRow.append(systemMessage);
    insertMessageInOrder(container, systemRow);
    if (refreshTimes) refreshMessageTimes(container);
    if (shouldScroll) scrollToLatestMessage(container);
    return systemRow;
  }

  const ownMessage = String(message.sender_id) === container.dataset.userId;
  const row = document.createElement('div');
  row.className = `msg-bubble-row ${ownMessage ? 'outgoing' : 'incoming'}`;
  row.dataset.messageId = messageId;
  row.dataset.isEdited = String(Boolean(message.is_edited));
  row.dataset.senderId = String(message.sender_id || '');
  row.dataset.selectableMessage = '';
  if (message.created_at) row.dataset.createdAt = message.created_at;
  if (message.sender_id) row.dataset.senderId = String(message.sender_id);
  if (message.client_message_id) {
    row.dataset.clientMessageId = message.client_message_id;
  }
  if (messageId.startsWith('pending-')) {
    row.classList.add('is-pending');
  }

  if (container.dataset.groupChat === 'true' && !ownMessage && message.sender_name) {
    const sender = document.createElement('div');
    sender.className = 'msg-sender';
    sender.textContent = message.sender_name;
    row.append(sender);
  }

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';
  const text = document.createElement('span');
  text.className = 'msg-bubble-text';
  text.textContent = message.content;
  const time = document.createElement('span');
  time.className = 'msg-time';
  const timeValue = document.createElement('span');
  timeValue.dataset.messageTime = '';
  timeValue.textContent = formatMessageTime(message.created_at);
  time.append(timeValue);
  if (message.is_edited) {
    const edited = document.createElement('span');
    edited.className = 'msg-edited';
    edited.textContent = container.dataset.messageEditedLabel;
    time.append(edited);
  }

  bubble.append(text);
  const selectionCheck = document.createElement('span');
  selectionCheck.className = 'message-selection-check';
  selectionCheck.setAttribute('aria-hidden', 'true');
  selectionCheck.textContent = '✓';
  row.append(selectionCheck);
  if (ownMessage) {
    const status = document.createElement('span');
    status.className = 'msg-delivery-status';
    status.dataset.messageStatus = message.delivery_status || (
      messageId.startsWith('pending-') ? 'pending' : 'sent'
    );
    status.textContent = status.dataset.messageStatus === 'pending'
      ? '…'
      : status.dataset.messageStatus === 'delivered'
        ? '✓✓'
        : '✓';
    row.append(status, bubble, time);
    if (
      row.classList.contains('outgoing')
      && status.dataset.messageStatus !== 'pending'
    ) {
      setDeliveryStatus(
        container,
        row,
        status.dataset.messageStatus,
      );
    }
  } else {
    row.append(bubble, time);
  }
  insertMessageInOrder(container, row);
  const deliveryStatus = deliveryUpdates.get(messageId);
  if (deliveryStatus) {
    setDeliveryStatus(container, row, deliveryStatus);
    deliveryUpdates.delete(messageId);
  }
  if (refreshTimes) refreshMessageTimes(container);
  if (shouldScroll) scrollToLatestMessage(container);
  return row;
}

function connectConversationSocket(container, initialIncomingMessageIds) {
  const scheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const url = `${scheme}//${window.location.host}${container.dataset.socketUrl}`;
  let retryDelay = 1000;
  let reconnectTimer;
  let socket;
  let shouldReconnect = true;
  let pendingDeliveryIds = initialIncomingMessageIds;

  const connect = () => {
    socket = new WebSocket(url);
    socket.addEventListener('open', () => {
      retryDelay = 1000;
      pendingDeliveryIds.forEach(messageId => {
        socket.send(JSON.stringify({
          type: 'delivered',
          message_id: messageId,
        }));
      });
      pendingDeliveryIds = [];
    });
    socket.addEventListener('message', event => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'delivery') {
          updateDeliveryStatus(container, data.message_id, 'delivered');
          return;
        }
        if (data.type === 'messages_deleted') {
          data.message_ids.forEach(messageId => {
            const row = Array.from(container.children).find(
              candidate => candidate.dataset.messageId === String(messageId),
            );
            row?.remove();
          });
          refreshMessageTimes(container);
          return;
        }
        if (data.type === 'message_updated') {
          updateEditedMessage(container, data);
          return;
        }
        appendMessage(container, data);
        if (
          data.sender_id
          && String(data.sender_id) !== container.dataset.userId
          && socket.readyState === WebSocket.OPEN
        ) {
          socket.send(JSON.stringify({
            type: 'delivered',
            message_id: data.id,
          }));
        }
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
  const messageFeed = messageContainer.closest('.messages-feed');
  const mainStage = messageContainer.closest('.main-stage');
  const selectionToolbar = document.querySelector(
    '[data-message-selection-toolbar]',
  );
  const composerInput = document.getElementById('chat-msg-input');
  const editPreview = document.querySelector('[data-chat-edit-preview]');
  const editPreviewText = document.querySelector(
    '[data-chat-edit-preview-text]',
  );
  const editButton = document.querySelector('[data-message-edit]');
  const copyButton = document.querySelector('[data-message-copy]');
  const deleteButton = document.querySelector('[data-message-delete]');
  const selectionCount = document.querySelector(
    '[data-message-selection-count]',
  );
  let messageSelectionMode = false;
  let pressedMessageRow = null;
  let suppressMessageClickRow = null;
  let messagePressStartX = 0;
  let messagePressStartY = 0;
  let messageLongPressTimer;
  let suppressMessageClickTimer;
  let hasOlderMessages = messageContainer.dataset.hasOlderMessages === 'true';
  let loadingOlderMessages = false;
  let requestedOlderMessages = false;

  const updateMessageSelection = () => {
    const selectedRows = messageContainer.querySelectorAll(
      '[data-selectable-message].is-selected',
    );
    if (selectionCount) selectionCount.textContent = String(selectedRows.length);
    if (copyButton) copyButton.disabled = selectedRows.length === 0;
    const selectedRow = selectedRows.length === 1 ? selectedRows[0] : null;
    const canEdit = Boolean(
      composerInput
      && selectedRow
      && selectedRow.dataset.senderId === messageContainer.dataset.userId,
    );
    if (editButton) {
      editButton.hidden = selectedRows.length === 0;
      editButton.disabled = !canEdit;
    }
    if (deleteButton) {
      const canDelete = selectedRows.length > 0
        && Array.from(selectedRows).every(row => (
          row.dataset.senderId === messageContainer.dataset.userId
          && !row.dataset.messageId.startsWith('pending-')
        ));
      deleteButton.hidden = selectedRows.length === 0;
      deleteButton.disabled = !canDelete;
      deleteButton.title = canDelete
        ? deleteButton.dataset.deleteLabel
        : deleteButton.dataset.deleteOwnOnly;
    }
  };

  const setMessageSelectionMode = enabled => {
    messageSelectionMode = enabled;
    mainStage?.classList.toggle('is-selecting-messages', enabled);
    if (selectionToolbar) selectionToolbar.hidden = !enabled;
    if (!enabled) {
      messageContainer.querySelectorAll(
        '[data-selectable-message].is-selected',
      ).forEach(row => row.classList.remove('is-selected'));
    }
    updateMessageSelection();
  };

  const cancelMessageEdit = () => {
    if (!activeMessageEdit) return;
    if (composerInput) composerInput.value = activeMessageEdit.draft;
    if (editPreview) editPreview.hidden = true;
    activeMessageEdit = null;
    composerInput?.focus();
  };

  const beginMessageEdit = row => {
    if (!row || row.dataset.senderId !== messageContainer.dataset.userId) return;
    const text = row.querySelector('.msg-bubble-text');
    if (!text || !composerInput) return;
    activeMessageEdit = {
      id: row.dataset.messageId,
      draft: composerInput.value,
    };
    if (editPreviewText) editPreviewText.textContent = text.textContent;
    if (editPreview) editPreview.hidden = false;
    composerInput.value = text.textContent;
    setMessageSelectionMode(false);
    composerInput.focus();
    composerInput.setSelectionRange(
      composerInput.value.length,
      composerInput.value.length,
    );
  };

  selectionToolbar?.addEventListener('click', async event => {
    if (event.target.closest('[data-message-selection-cancel]')) {
      setMessageSelectionMode(false);
      return;
    }
    if (event.target.closest('[data-message-copy]') && !copyButton.disabled) {
      const text = Array.from(
        messageContainer.querySelectorAll(
          '[data-selectable-message].is-selected .msg-bubble-text',
        ),
        message => message.textContent,
      ).join('\n');
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error(selectionToolbar.dataset.copyError);
        }
        await navigator.clipboard.writeText(text);
        showChatNotice(selectionToolbar.dataset.copySuccess);
      } catch (error) {
        showChatNotice(error.message || selectionToolbar.dataset.copyError);
      }
      return;
    }
    if (event.target.closest('[data-message-delete]')) {
      if (deleteButton.disabled ||
          !window.confirm(selectionToolbar.dataset.deleteConfirm)) return;
      const selectedRows = Array.from(
        messageContainer.querySelectorAll(
          '[data-selectable-message].is-selected',
        ),
      );
      const messageIds = selectedRows.map(row => Number(row.dataset.messageId));
      deleteButton.disabled = true;
      try {
        await postJson(messageContainer.dataset.deleteUrl, {
          message_ids: messageIds,
        });
        selectedRows.forEach(row => row.remove());
        setMessageSelectionMode(false);
        showChatNotice(selectionToolbar.dataset.deleteSuccess);
      } catch (error) {
        showChatNotice(error.message);
        updateMessageSelection();
      }
      return;
    }
    if (event.target.closest('[data-message-edit]') && !editButton.disabled) {
      const selectedRow = messageContainer.querySelector(
        '[data-selectable-message].is-selected',
      );
      beginMessageEdit(selectedRow);
    }
  }, { signal: controller.signal });

  document.querySelector('[data-message-edit-cancel]')
    ?.addEventListener('click', cancelMessageEdit, {
      signal: controller.signal,
    });

  messageContainer.addEventListener('pointerdown', event => {
    const row = event.target.closest('[data-selectable-message]');
    if (!row || messageSelectionMode || event.button !== 0 || !event.isPrimary) {
      return;
    }
    pressedMessageRow = row;
    messagePressStartX = event.clientX;
    messagePressStartY = event.clientY;
    messageLongPressTimer = window.setTimeout(() => {
      if (!pressedMessageRow) return;
      setMessageSelectionMode(true);
      pressedMessageRow.classList.add('is-selected');
      updateMessageSelection();
      suppressMessageClickRow = pressedMessageRow;
      clearTimeout(suppressMessageClickTimer);
      suppressMessageClickTimer = window.setTimeout(() => {
        suppressMessageClickRow = null;
      }, 1000);
    }, 450);
  }, { signal: controller.signal });

  document.addEventListener('pointermove', event => {
    if (
      pressedMessageRow
      && (
        Math.abs(event.clientX - messagePressStartX) > 10
        || Math.abs(event.clientY - messagePressStartY) > 10
      )
    ) {
      clearTimeout(messageLongPressTimer);
      pressedMessageRow = null;
    }
  }, { signal: controller.signal });

  const clearMessageLongPress = () => {
    clearTimeout(messageLongPressTimer);
    pressedMessageRow = null;
  };
  document.addEventListener('pointerup', clearMessageLongPress, {
    signal: controller.signal,
  });
  document.addEventListener('pointercancel', clearMessageLongPress, {
    signal: controller.signal,
  });

  messageContainer.addEventListener('click', event => {
    const row = event.target.closest('[data-selectable-message]');
    if (!row) return;
    if (row === suppressMessageClickRow) {
      event.preventDefault();
      suppressMessageClickRow = null;
      clearTimeout(suppressMessageClickTimer);
      return;
    }
    if (!messageSelectionMode) return;
    event.preventDefault();
    row.classList.toggle('is-selected');
    updateMessageSelection();
  }, { signal: controller.signal });

  messageContainer.addEventListener('contextmenu', event => {
    const row = event.target.closest('[data-selectable-message]');
    if (!row) return;
    event.preventDefault();
    if (!messageSelectionMode) setMessageSelectionMode(true);
    row.classList.add('is-selected');
    updateMessageSelection();
  }, { signal: controller.signal });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (activeMessageEdit) {
      event.preventDefault();
      cancelMessageEdit();
    } else if (messageSelectionMode) {
      event.preventDefault();
      setMessageSelectionMode(false);
    }
  }, { signal: controller.signal });

  const loadOlderMessages = async () => {
    const oldestMessageId = messageContainer.firstElementChild?.dataset.messageId;
    if (
      !hasOlderMessages
      || !oldestMessageId
      || loadingOlderMessages
      || !messageFeed
    ) {
      return;
    }

    loadingOlderMessages = true;
    messageFeed.setAttribute('aria-busy', 'true');
    const previousHeight = messageFeed.scrollHeight;
    const previousTop = messageFeed.scrollTop;
    const historyUrl = new URL(messageContainer.dataset.messagesUrl, window.location.href);
    historyUrl.searchParams.set('before', oldestMessageId);
    requestedOlderMessages = true;
    try {
      const response = await fetch(historyUrl.href, {
        credentials: 'same-origin',
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`Unable to load older messages (${response.status}).`);
      }

      const data = await response.json();
      data.messages.forEach(
        message => appendMessage(messageContainer, message, false, false),
      );
      hasOlderMessages = Boolean(data.has_more);
      refreshMessageTimes(messageContainer);
      messageFeed.scrollTop = previousTop + messageFeed.scrollHeight - previousHeight;
    } catch (error) {
      if (error.name !== 'AbortError') showChatNotice(error.message);
    } finally {
      loadingOlderMessages = false;
      messageFeed.removeAttribute('aria-busy');
    }
  };

  if (messageFeed) {
    messageFeed.addEventListener('scroll', () => {
      if (messageFeed.scrollTop <= 32) loadOlderMessages();
    }, { passive: true, signal: controller.signal });
  }

  fetch(messageContainer.dataset.messagesUrl, {
    credentials: 'same-origin',
    signal: controller.signal,
  })
    .then(response => {
      if (!response.ok) throw new Error(`Unable to load messages (${response.status}).`);
      return response.json();
    })
    .then(data => {
      if (!requestedOlderMessages) messageContainer.replaceChildren();
      data.messages.forEach(
        message => appendMessage(messageContainer, message, false, false),
      );
      if (!requestedOlderMessages) {
        hasOlderMessages = Boolean(data.has_more);
      }
      messageContainer.classList.add('grouped-message-times');
      refreshMessageTimes(messageContainer);
      if (!requestedOlderMessages) scrollToLatestMessage(messageContainer);
      connectConversationSocket(
        messageContainer,
        data.messages
          .filter(message => (
            message.sender_id
            && String(message.sender_id) !== messageContainer.dataset.userId
          ))
          .map(message => message.id),
      );
    })
    .catch(error => {
      if (
        error.name !== 'AbortError'
        && !messageContainer.children.length
      ) {
        showChatNotice(error.message);
      }
    });
}

const requestMessageContainer = document.getElementById('request-chat-messages');
if (requestMessageContainer) {
    requestMessageContainer.classList.add('grouped-message-times');
    refreshMessageTimes(requestMessageContainer);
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
    if (form.dataset.submitting === 'true') return;
    const input = form.querySelector('#chat-msg-input');
    const content = input.value.trim();
    if (!content) return;

    const button = form.querySelector('button[type="submit"]');
    const activeMessageContainer = document.getElementById('chat-messages') || messageContainer;
    if (!activeMessageContainer) {
      showChatNotice('Unable to load chat messages.');
      return;
    }
    if (activeMessageEdit) {
      form.dataset.submitting = 'true';
      button.disabled = true;
      try {
        const message = await patchJson(
          `${form.dataset.messagesUrl}${activeMessageEdit.id}/`,
          { content },
        );
        updateEditedMessage(activeMessageContainer, message);
        if (input.value.trim() === content) input.value = '';
        clearMessageEdit();
      } catch (error) {
        showChatNotice(error.message);
      } finally {
        form.dataset.submitting = 'false';
        button.disabled = false;
      }
      return;
    }

    const clientMessageId = (
      form.dataset.pendingContent === content
      && form.dataset.pendingClientId
    ) || newClientMessageId();
    form.dataset.submitting = 'true';
    form.dataset.pendingContent = content;
    form.dataset.pendingClientId = clientMessageId;
    button.disabled = true;
    const optimisticRow = appendMessage(activeMessageContainer, {
      id: `pending-${clientMessageId}`,
      client_message_id: clientMessageId,
      sender_id: activeMessageContainer.dataset.userId,
      content,
      created_at: new Date().toISOString(),
    });
    try {
      const message = await postJson(form.dataset.messagesUrl, {
        content,
        client_message_id: clientMessageId,
      });
      appendMessage(activeMessageContainer, message);
      if (input.value.trim() === content) input.value = '';
      delete form.dataset.pendingContent;
      delete form.dataset.pendingClientId;
    } catch (error) {
      if (optimisticRow.dataset.messageId.startsWith('pending-')) {
        optimisticRow.remove();
      }
      showChatNotice(error.message);
    } finally {
      form.dataset.submitting = 'false';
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
  const inChatSearch = input.id === 'chat-search-input';
  const inGroupMemberSearch = input.id === 'chat-group-user-search';
  const inGroupInviteSearch = input.id === 'chat-group-invite-search';

  if (inChatSearch) {
    clearTimeout(chatSearchTimer);
    const results = document.getElementById('chat-user-search-results');
    const query = input.value.trim().replace(/^@/, '').trim();
    results.replaceChildren();
    results.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    if (query.length < 2) return;

    chatSearchTimer = setTimeout(async () => {
      try {
        const response = await fetch(
          `${results.dataset.searchUrl}?q=${encodeURIComponent(query)}`,
          { credentials: 'same-origin' },
        );
        if (!response.ok) throw new Error(`Search failed (${response.status}).`);
        const data = await response.json();
        if (input.value.trim().replace(/^@/, '').trim() !== query) return;
        results.replaceChildren();
        data.results.forEach(user => {
          const row = document.createElement('a');
          const profileUrl = new URL(
            results.dataset.profileUrl,
            window.location.origin,
          );
          profileUrl.searchParams.set('tab', 'chats');
          profileUrl.searchParams.set('profile', user.id);
          row.href = profileUrl.toString();
          row.className = 'chat-profile-search-result';
          row.setAttribute('role', 'option');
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
        });
        if (!data.results.length) {
          const empty = document.createElement('div');
          empty.className = 'chat-search-empty';
          empty.setAttribute('role', 'option');
          empty.setAttribute('aria-disabled', 'true');
          empty.textContent = results.dataset.emptyLabel;
          results.append(empty);
        }
        results.hidden = false;
        input.setAttribute('aria-expanded', String(!results.hidden));
      } catch (error) {
        showChatNotice(error.message);
      }
    }, 250);
    return;
  }
  if (!inGroupMemberSearch && !inGroupInviteSearch) return;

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
      newMessagePanel.querySelector('[data-open-chat-group]').focus();
    }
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

  if (event.target.closest('[data-chat-selection-cancel]')) {
    setChatSelectionMode(false);
    return;
  }

  if (event.target.closest('[data-chat-select-all]')) {
    chatPage.querySelectorAll('[data-selectable-chat]')
      .forEach(row => row.classList.add('is-selected'));
    updateChatSelectionCount();
    return;
  }

  const selectionDeleteButton = event.target.closest(
    '[data-chat-selection-delete]',
  );
  if (selectionDeleteButton) {
    const chatIds = Array.from(
      chatPage.querySelectorAll('[data-selectable-chat].is-selected'),
      row => row.dataset.chatId,
    );
    if (!chatIds.length) return;
    if (!window.confirm(selectionDeleteButton.dataset.confirm)) return;
    selectionDeleteButton.disabled = true;
    try {
      await postJson(selectionDeleteButton.dataset.deleteUrl, {
        chat_ids: chatIds,
      });
      showChatNotice(selectionDeleteButton.dataset.success);
      window.setTimeout(() => window.location.reload(), 500);
    } catch (error) {
      showChatNotice(error.message);
      selectionDeleteButton.disabled = false;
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
        window.location.href = '/app/?tab=chats&folder=primary';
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
    document.getElementById('chat-search-input')
      .setAttribute('aria-expanded', 'false');
  }
}, { signal: controller.signal });

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && chatSelectionMode) {
    setChatSelectionMode(false);
  }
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

return () => {
  controller.abort();
  socketCleanup();
  expiryTimers.forEach(timer => clearTimeout(timer));
  clearTimeout(chatToastTimer);
  clearTimeout(userSearchTimer);
  clearTimeout(chatSearchTimer);
  clearTimeout(chatLongPressTimer);
  clearTimeout(chatClickSuppressTimer);
  clearTimeout(messageTimeTimer);
};
}
