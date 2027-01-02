(function () {
  'use strict';

  var script = document.currentScript;
  var topRow = document.querySelector('header.top .top-row');
  if (!script || !topRow) return;

  var apiUrl = script.getAttribute('data-api-url');
  if (!apiUrl) return;

  var strings = {
    ru: {
      label: 'Комментарии',
      heading: function (value) {
        var lastTwo = value % 100;
        var last = value % 10;
        var word = lastTwo >= 11 && lastTwo <= 14
          ? 'комментариев'
          : last === 1
            ? 'комментарий'
            : last >= 2 && last <= 4
              ? 'комментария'
              : 'комментариев';
        return value + ' ' + word.toLocaleUpperCase();
      },
      close: 'Закрыть',
      placeholder: 'Напишите комментарий...',
      send: 'Отправить',
      reply: 'Ответить',
      replyPlaceholder: function (name) { return 'Ответ для ' + name; },
      replyLabel: function (name) { return 'Ответ на комментарий ' + name; },
      cancel: 'Отмена',
      sortNewest: 'Сначала новые',
      sortOldest: 'Сначала старые',
      loading: 'Загружаем комментарии...',
      empty: 'Пока нет комментариев. Будьте первым!',
      loadError: 'Не удалось загрузить комментарии.',
      sendError: 'Не удалось отправить комментарий.',
      editError: 'Не удалось изменить комментарий.',
      deleteError: 'Не удалось удалить комментарий.',
      required: 'Напишите комментарий.',
      count: 'Комментариев: ',
      edit: 'Редактировать',
      delete: 'Удалить',
      more: 'Действия с комментарием',
      save: 'Сохранить',
      editing: 'Редактирование комментария',
      confirmDelete: 'Удалить этот комментарий?',
      deleted: 'Комментарий удалён'
    },
    tg: {
      label: 'Шарҳҳо',
      heading: function (value) { return value + ' ШАРҲ'; },
      close: 'Пӯшидан',
      placeholder: 'Шарҳ нависед...',
      send: 'Фиристодан',
      reply: 'Ҷавоб додан',
      replyPlaceholder: function (name) { return 'Ҷавоб ба ' + name; },
      replyLabel: function (name) { return 'Ҷавоб ба шарҳи ' + name; },
      cancel: 'Бекор кардан',
      sortNewest: 'Аввал нав',
      sortOldest: 'Аввал кӯҳна',
      loading: 'Шарҳҳо бор мешаванд...',
      empty: 'Ҳоло шарҳ нест. Аввалин шуда нависед!',
      loadError: 'Шарҳҳоро бор карда натавонист.',
      sendError: 'Шарҳро фиристода натавонист.',
      editError: 'Шарҳро тағйир дода натавонист.',
      deleteError: 'Шарҳро нест карда натавонист.',
      required: 'Шарҳ нависед.',
      count: 'Шарҳҳо: ',
      edit: 'Тағйир додан',
      delete: 'Нест кардан',
      more: 'Амалиёти шарҳ',
      save: 'Нигоҳ доштан',
      editing: 'Тағйир додани шарҳ',
      confirmDelete: 'Ин шарҳро нест мекунед?',
      deleted: 'Шарҳ нест карда шуд'
    },
    en: {
      label: 'Comments',
      heading: function (value) {
        return value + ' ' + (value === 1 ? 'COMMENT' : 'COMMENTS');
      },
      close: 'Close',
      placeholder: 'Write a comment...',
      send: 'Send',
      reply: 'Reply',
      replyPlaceholder: function (name) { return 'Reply to ' + name; },
      replyLabel: function (name) { return 'Reply to ' + name + '\'s comment'; },
      cancel: 'Cancel',
      sortNewest: 'Newest first',
      sortOldest: 'Oldest first',
      loading: 'Loading comments...',
      empty: 'No comments yet. Be the first!',
      loadError: 'Could not load comments.',
      sendError: 'Could not send the comment.',
      editError: 'Could not edit the comment.',
      deleteError: 'Could not delete the comment.',
      required: 'Write a comment.',
      count: 'Comments: ',
      edit: 'Edit',
      delete: 'Delete',
      more: 'Comment actions',
      save: 'Save',
      editing: 'Editing comment',
      confirmDelete: 'Delete this comment?',
      deleted: 'Comment deleted'
    },
    fa: {
      label: 'دیدگاه‌ها',
      heading: function (value) { return value + ' دیدگاه'; },
      close: 'بستن',
      placeholder: 'دیدگاهی بنویسید...',
      send: 'ارسال',
      reply: 'پاسخ',
      replyPlaceholder: function (name) { return 'پاسخ به ' + name; },
      replyLabel: function (name) { return 'پاسخ به دیدگاه ' + name; },
      cancel: 'لغو',
      sortNewest: 'جدیدترین',
      sortOldest: 'قدیمی‌ترین',
      loading: 'در حال بارگذاری دیدگاه‌ها...',
      empty: 'هنوز دیدگاهی نیست. اولین نفر باشید!',
      loadError: 'بارگذاری دیدگاه‌ها انجام نشد.',
      sendError: 'ارسال دیدگاه انجام نشد.',
      editError: 'ویرایش دیدگاه انجام نشد.',
      deleteError: 'حذف دیدگاه انجام نشد.',
      required: 'دیدگاهی بنویسید.',
      count: 'دیدگاه‌ها: ',
      edit: 'ویرایش',
      delete: 'حذف',
      more: 'عملیات دیدگاه',
      save: 'ذخیره',
      editing: 'ویرایش دیدگاه',
      confirmDelete: 'این دیدگاه حذف شود؟',
      deleted: 'دیدگاه حذف شد'
    }
  };

  var count = 0;
  var comments = [];
  var newestFirst = true;
  var replyTarget = null;
  var editingCommentId = null;
  var button = document.createElement('button');
  button.type = 'button';
  button.className = 'lesson-comments-button lesson-only';
  button.setAttribute('aria-haspopup', 'dialog');
  button.innerHTML =
    '<span aria-hidden="true">💬</span>' +
    '<span class="lesson-comments-count">0</span>' +
    '<span class="lesson-comments-label"></span>';
  var hintButton = topRow.querySelector('#stuckBtn');
  if (hintButton) topRow.insertBefore(button, hintButton);
  else topRow.appendChild(button);

  var dialog = document.createElement('dialog');
  dialog.className = 'lesson-comments-dialog';
  dialog.setAttribute('aria-labelledby', 'lessonCommentsTitle');
  dialog.innerHTML =
    '<section class="lesson-comments-panel">' +
      '<header class="lesson-comments-header">' +
        '<span class="lesson-comments-handle" aria-hidden="true"></span>' +
        '<h2 class="lesson-comments-title" id="lessonCommentsTitle"></h2>' +
        '<button class="lesson-comments-close" type="button"></button>' +
      '</header>' +
      '<div class="lesson-comments-toolbar">' +
        '<button class="lesson-comments-sort" type="button"></button>' +
      '</div>' +
      '<div class="lesson-comments-list" aria-live="polite"></div>' +
      '<div class="lesson-comments-status" role="status" hidden></div>' +
      '<form class="lesson-comments-form">' +
        '<div class="lesson-comments-replying-to" hidden>' +
          '<span></span><button type="button"></button>' +
        '</div>' +
        '<textarea class="lesson-comments-input" maxlength="1000" required></textarea>' +
        '<button class="lesson-comments-submit" type="submit"></button>' +
      '</form>' +
    '</section>';
  document.body.appendChild(dialog);

  var countElement = button.querySelector('.lesson-comments-count');
  var labelElement = button.querySelector('.lesson-comments-label');
  var title = dialog.querySelector('.lesson-comments-title');
  var closeButton = dialog.querySelector('.lesson-comments-close');
  var list = dialog.querySelector('.lesson-comments-list');
  var status = dialog.querySelector('.lesson-comments-status');
  var form = dialog.querySelector('.lesson-comments-form');
  var replyBanner = dialog.querySelector('.lesson-comments-replying-to');
  var replyBannerText = replyBanner.querySelector('span');
  var cancelReplyButton = replyBanner.querySelector('button');
  var input = dialog.querySelector('.lesson-comments-input');
  var submitButton = dialog.querySelector('.lesson-comments-submit');
  var sortButton = dialog.querySelector('.lesson-comments-sort');

  function currentLanguage() {
    var app = document.getElementById('app');
    var language = app ? app.getAttribute('lang') : 'ru';
    return strings[language] || strings.ru;
  }

  function updateLanguage() {
    var text = currentLanguage();
    labelElement.textContent = text.label;
    title.textContent = text.heading(count);
    closeButton.textContent = '×';
    closeButton.setAttribute('aria-label', text.close);
    input.setAttribute('aria-label', text.placeholder);
    if (editingCommentId !== null) {
      input.placeholder = text.editing;
      replyBannerText.textContent = text.editing;
    } else if (replyTarget !== null) {
      var target = findComment(replyTarget);
      input.placeholder = target
        ? text.replyPlaceholder(target.name)
        : text.placeholder;
      replyBannerText.textContent = target
        ? text.replyLabel(target.name)
        : '';
    } else {
      input.placeholder = text.placeholder;
    }
    submitButton.textContent = editingCommentId
      ? text.save
      : replyTarget
        ? text.reply
        : text.send;
    sortButton.textContent = newestFirst ? text.sortNewest : text.sortOldest;
    button.setAttribute('aria-label', text.count + count);
    cancelReplyButton.textContent = '×';
    cancelReplyButton.setAttribute('aria-label', text.cancel);
  }

  function setCount(value) {
    count = value;
    countElement.textContent = String(value);
    updateLanguage();
  }

  function setStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function commentDetailUrl(id) {
    return apiUrl.replace(/\/$/, '') + '/' + id + '/';
  }

  function csrfToken() {
    var match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
  }

  function parseResponse(response, fallbackMessage) {
    return response.json().catch(function () {
      throw new Error(fallbackMessage);
    }).then(function (data) {
      if (!response.ok) throw new Error(data.error || fallbackMessage);
      return data;
    });
  }

  function findComment(id) {
    for (var i = 0; i < comments.length; i += 1) {
      if (comments[i].id === id) return comments[i];
      for (var j = 0; j < comments[i].replies.length; j += 1) {
        if (comments[i].replies[j].id === id) return comments[i].replies[j];
      }
    }
    return null;
  }

  function createActionMenu(comment) {
    var menu = document.createElement('details');
    menu.className = 'lesson-comment-menu';
    var summary = document.createElement('summary');
    summary.textContent = '⋮';
    summary.setAttribute('aria-label', currentLanguage().more);
    menu.appendChild(summary);

    var menuItems = document.createElement('div');
    menuItems.className = 'lesson-comment-menu-items';
    var editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.textContent = currentLanguage().edit;
    editButton.addEventListener('click', function () {
      menu.open = false;
      editingCommentId = comment.id;
      replyTarget = null;
      input.value = comment.content;
      replyBanner.hidden = false;
      updateLanguage();
      input.focus();
    });
    var deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.textContent = currentLanguage().delete;
    deleteButton.addEventListener('click', function () {
      menu.open = false;
      if (!window.confirm(currentLanguage().confirmDelete)) return;
      fetch(commentDetailUrl(comment.id), {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: { 'X-CSRFToken': csrfToken() }
      })
        .then(function (response) {
          return parseResponse(response, currentLanguage().deleteError);
        })
        .then(function (data) {
          setCount(data.count);
          loadComments();
        })
        .catch(function (error) {
          setStatus(error.message || currentLanguage().deleteError);
        });
    });
    menuItems.appendChild(editButton);
    menuItems.appendChild(deleteButton);
    menu.appendChild(menuItems);
    return menu;
  }

  function renderComment(comment, isReply) {
    var article = document.createElement('article');
    article.className = isReply
      ? 'lesson-comment lesson-comment-reply'
      : 'lesson-comment';
    var avatar = document.createElement('span');
    avatar.className = 'lesson-comment-avatar';
    avatar.textContent = comment.is_deleted
      ? '×'
      : comment.name.slice(0, 1).toUpperCase();
    var body = document.createElement('div');
    body.className = 'lesson-comment-body';
    var meta = document.createElement('div');
    meta.className = 'lesson-comment-meta';
    var author = document.createElement('strong');
    author.textContent = comment.is_deleted
      ? currentLanguage().deleted
      : comment.name;
    var time = document.createElement('time');
    time.textContent = comment.created_at;
    meta.appendChild(author);
    meta.appendChild(time);
    if (comment.is_owner && !comment.is_deleted) {
      meta.appendChild(createActionMenu(comment));
    }
    body.appendChild(meta);

    if (!comment.is_deleted) {
      var content = document.createElement('p');
      content.className = 'lesson-comment-content';
      content.textContent = comment.content;
      body.appendChild(content);

      if (!isReply) {
        var actions = document.createElement('div');
        actions.className = 'lesson-comment-actions';
        var replyButton = document.createElement('button');
        replyButton.type = 'button';
        replyButton.className = 'lesson-comment-reply-button';
        replyButton.textContent = currentLanguage().reply;
        replyButton.setAttribute(
          'aria-label',
          currentLanguage().replyLabel(comment.name),
        );
        replyButton.addEventListener('click', function () {
          replyTarget = comment.id;
          editingCommentId = null;
          input.value = '';
          replyBanner.hidden = false;
          updateLanguage();
          input.focus();
        });
        actions.appendChild(replyButton);
        body.appendChild(actions);
      }
    }

    if (!isReply && comment.replies.length) {
      var replies = document.createElement('div');
      replies.className = 'lesson-comment-replies';
      comment.replies.slice().sort(function (first, second) {
        return newestFirst ? second.id - first.id : first.id - second.id;
      }).forEach(function (reply) {
        replies.appendChild(renderComment(reply, true));
      });
      body.appendChild(replies);
    }

    article.appendChild(avatar);
    article.appendChild(body);
    return article;
  }

  function renderComments() {
    list.replaceChildren();
    comments.slice().sort(function (first, second) {
      return newestFirst ? second.id - first.id : first.id - second.id;
    }).forEach(function (comment) {
      list.appendChild(renderComment(comment, false));
    });
  }

  function loadComments() {
    comments = [];
    renderComments();
    setStatus(currentLanguage().loading);
    fetch(apiUrl, { credentials: 'same-origin' })
      .then(function (response) {
        return parseResponse(response, currentLanguage().loadError);
      })
      .then(function (data) {
        setCount(data.count);
        comments = data.comments;
        renderComments();
        setStatus(data.comments.length ? '' : currentLanguage().empty);
      })
      .catch(function (error) {
        setStatus(error.message || currentLanguage().loadError);
      });
  }

  function clearComposer() {
    replyTarget = null;
    editingCommentId = null;
    input.value = '';
    replyBanner.hidden = true;
    updateLanguage();
  }

  button.addEventListener('click', function () {
    dialog.showModal();
    loadComments();
  });
  closeButton.addEventListener('click', function () {
    dialog.close();
  });
  sortButton.addEventListener('click', function () {
    newestFirst = !newestFirst;
    updateLanguage();
    renderComments();
  });
  cancelReplyButton.addEventListener('click', clearComposer);
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var content = input.value.trim();
    if (!content) {
      setStatus(currentLanguage().required);
      input.focus();
      return;
    }

    var editing = editingCommentId !== null;
    var isReply = replyTarget !== null;
    var url = editing ? commentDetailUrl(editingCommentId) : apiUrl;
    var method = editing ? 'PATCH' : 'POST';
    var payload = { content: content };
    if (isReply) payload.reply_to = replyTarget;

    submitButton.disabled = true;
    fetch(url, {
      method: method,
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': csrfToken()
      },
      body: JSON.stringify(payload)
    })
      .then(function (response) {
        var fallback = editing
          ? currentLanguage().editError
          : currentLanguage().sendError;
        return parseResponse(response, fallback);
      })
      .then(function (data) {
        setCount(data.count);
        clearComposer();
        loadComments();
      })
      .catch(function (error) {
        setStatus(error.message || currentLanguage().sendError);
      })
      .then(function () {
        submitButton.disabled = false;
      });
  });
  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) dialog.close();
  });

  var app = document.getElementById('app');
  if (app && window.MutationObserver) {
    new MutationObserver(function () {
      updateLanguage();
      renderComments();
    }).observe(app, {
      attributes: true,
      attributeFilter: ['lang']
    });
  }
  updateLanguage();

  fetch(apiUrl, { credentials: 'same-origin' })
    .then(function (response) {
      return parseResponse(response, currentLanguage().loadError);
    })
    .then(function (data) {
      setCount(data.count);
    })
    .catch(function (error) {
      setStatus(error.message || currentLanguage().loadError);
    });
}());
