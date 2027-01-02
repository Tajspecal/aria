(function () {
  var match = window.location.pathname.match(/^\/lessons\/shughni\/(\d+)\/$/);
  var content = document.getElementById('content');
  var app = document.getElementById('app');
  if (!match || !content || !app) return;

  var lessonNumber = match[1];
  var editorMode = /[?&]visual_editor=1(?:&|$)/.test(window.location.search);
  var overrides = {};
  var currentEdit = null;
  var toolbar = null;
  var status = null;
  var saveButton = null;
  var previousButton = null;
  var nextButton = null;

  function getPath(node) {
    var parts = [];
    while (node && node !== content) {
      var parent = node.parentNode;
      if (!parent) return null;
      parts.unshift(Array.prototype.indexOf.call(parent.childNodes, node));
      node = parent;
    }
    return node === content ? parts.join('.') : null;
  }

  function getNode(path) {
    var node = content;
    var parts = path.split('.');
    for (var i = 0; i < parts.length; i += 1) {
      node = node.childNodes[Number(parts[i])];
      if (!node) return null;
    }
    return node.nodeType === Node.TEXT_NODE ? node : null;
  }

  function getOverrideKey(language, step, path) {
    return language + '|' + step + '|' + path;
  }

  function applyOverrides() {
    var language = app.getAttribute('lang') || 'ru';
    var step = content.getAttribute('data-key');
    if (!step) return;

    Array.prototype.forEach.call(
      content.querySelectorAll('.lesson-visual-paragraphs'),
      function (element) {
        element.classList.remove('lesson-visual-paragraphs');
      }
    );

    Object.keys(overrides).forEach(function (key) {
      var parts = key.split('|');
      if (parts.length !== 3 || parts[0] !== language || parts[1] !== step) {
        return;
      }
      var override = overrides[key];
      if (!override || typeof override.original !== 'string' ||
          typeof override.text !== 'string') {
        return;
      }
      var node = getNode(parts[2]);
      if (node && (node.nodeValue === override.original ||
          node.nodeValue === override.text)) {
        node.nodeValue = override.text;
        if (override.text.indexOf('\n') !== -1 && node.parentElement) {
          node.parentElement.classList.add('lesson-visual-paragraphs');
        }
      }
    });
  }

  function updateNavigationButtons() {
    if (!previousButton || !nextButton) return;
    var step = content.getAttribute('data-key') || '';
    var stepMatch = step.match(/^lesson:(\d+)$/);
    var progress = document.getElementById('progressTrack');
    previousButton.disabled = !stepMatch || Number(stepMatch[1]) === 0 ||
      app.classList.contains('is-list');
    nextButton.disabled = !stepMatch || !progress ||
      Number(progress.getAttribute('aria-valuenow')) >= 100 ||
      app.classList.contains('is-list');
  }

  function setStatus(message, isError) {
    if (!status) return;
    status.textContent = message;
    status.style.color = isError ? '#b91c1c' : '#334155';
  }

  function finishEdit(text) {
    var edit = currentEdit;
    if (!edit) return;
    edit.field.parentNode.replaceChild(document.createTextNode(text), edit.field);
    currentEdit = null;
    saveButton.disabled = false;
    applyOverrides();
  }

  function resizeEditField(field) {
    field.style.height = 'auto';
    field.style.height = Math.min(field.scrollHeight, 240) + 'px';
  }

  function csrfToken() {
    var token = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
    return token ? decodeURIComponent(token[1]) : '';
  }

  function saveEdit() {
    if (!currentEdit) return;
    var edit = currentEdit;
    var text = edit.field.value;
    saveButton.disabled = true;
    setStatus('Сохраняю...', false);

    fetch('/lessons/visual-overrides/' + lessonNumber + '/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': csrfToken(),
      },
      body: JSON.stringify({
        language: edit.language,
        step: edit.step,
        path: edit.path,
        original: edit.original,
        text: text,
      }),
    })
      .then(function (response) {
        return response.json().then(function (payload) {
          if (!response.ok) {
            throw new Error(payload.error || 'HTTP ' + response.status);
          }
          return payload;
        });
      })
      .then(function () {
        var key = getOverrideKey(edit.language, edit.step, edit.path);
        if (text === edit.original) {
          delete overrides[key];
        } else {
          overrides[key] = { original: edit.original, text: text };
        }
        finishEdit(text);
        setStatus('Сохранено', false);
      })
      .catch(function (error) {
        saveButton.disabled = false;
        setStatus('Не удалось сохранить. Проверьте соединение и повторите.', true);
        console.error('Unable to save visual lesson change.', error);
      });
  }

  function cancelEdit() {
    if (!currentEdit) return;
    finishEdit(currentEdit.visibleText);
    setStatus('Изменение отменено', false);
  }

  function createToolbar() {
    toolbar = document.createElement('div');
    toolbar.className = 'lesson-visual-toolbar';
    toolbar.innerHTML =
      '<span class="lesson-visual-toolbar__status" role="status"></span>' +
      '<button type="button" class="lesson-visual-toolbar__save">Сохранить</button>' +
      '<button type="button" class="lesson-visual-toolbar__cancel">Отмена</button>';
    document.body.appendChild(toolbar);
    status = toolbar.querySelector('.lesson-visual-toolbar__status');
    saveButton = toolbar.querySelector('.lesson-visual-toolbar__save');
    saveButton.addEventListener('click', saveEdit);
    toolbar.querySelector('.lesson-visual-toolbar__cancel')
      .addEventListener('click', cancelEdit);
    setStatus('Нажмите на текст урока, чтобы изменить его.', false);
  }

  function textNodeAtPoint(event) {
    var range = null;
    if (document.caretRangeFromPoint) {
      range = document.caretRangeFromPoint(event.clientX, event.clientY);
    } else if (document.caretPositionFromPoint) {
      var position = document.caretPositionFromPoint(
        event.clientX,
        event.clientY
      );
      if (position) {
        range = document.createRange();
        range.setStart(position.offsetNode, position.offset);
      }
    }
    if (range && range.startContainer.nodeType === Node.TEXT_NODE &&
        range.startContainer.nodeValue.trim()) {
      return range.startContainer;
    }

    var target = event.target;
    if (!target || target.nodeType !== Node.ELEMENT_NODE) return null;
    var walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue.trim()) return node;
    }
    return null;
  }

  function beginEdit(event) {
    if (!editorMode || !content.contains(event.target)) return;
    var interactive = event.target.closest(
      'button, a, input, select, textarea, [role="button"]'
    );
    if (interactive && !event.altKey) return;
    if (currentEdit) {
      event.stopImmediatePropagation();
      if (!currentEdit.field.contains(event.target)) event.preventDefault();
      return;
    }
    if (app.classList.contains('is-list')) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    var node = textNodeAtPoint(event);
    if (!node) return;

    var path = getPath(node);
    var step = content.getAttribute('data-key');
    if (!path || !step) return;

    var language = app.getAttribute('lang') || 'ru';
    var key = getOverrideKey(language, step, path);
    var existing = overrides[key];
    var field = document.createElement('textarea');
    field.className = 'lesson-visual-editing';
    field.value = node.nodeValue;
    field.rows = 1;
    field.setAttribute('aria-label', 'Редактирование текста урока');
    node.parentNode.replaceChild(field, node);
    currentEdit = {
      field: field,
      path: path,
      step: step,
      language: language,
      original: existing ? existing.original : node.nodeValue,
      visibleText: node.nodeValue,
    };
    saveButton.disabled = false;
    setStatus('Измените текст. Для нового абзаца нажмите Enter, затем «Сохранить».', false);
    field.addEventListener('input', function () {
      resizeEditField(field);
    });
    resizeEditField(field);
    field.focus();
    field.select();
  }

  function enableVisualEditing() {
    document.body.classList.add('lesson-visual-editor-mode');
    var backButton = document.getElementById('backBtn');
    if (backButton) backButton.hidden = true;

    var topRow = app.querySelector('.top-row');
    if (topRow) {
      var navigation = document.createElement('div');
      navigation.className = 'lesson-visual-navigation';
      previousButton = document.createElement('button');
      previousButton.type = 'button';
      previousButton.textContent = '‹';
      previousButton.setAttribute('data-act', 'back');
      previousButton.setAttribute('aria-label', 'Предыдущий слайд');
      nextButton = document.createElement('button');
      nextButton.type = 'button';
      nextButton.textContent = '›';
      nextButton.setAttribute('data-act', 'next');
      nextButton.setAttribute('aria-label', 'Следующий слайд');
      navigation.appendChild(previousButton);
      navigation.appendChild(nextButton);
      var hintButton = topRow.querySelector('#stuckBtn');
      topRow.insertBefore(navigation, hintButton);
      updateNavigationButtons();
    }
    createToolbar();
    content.addEventListener('click', beginEdit, true);
  }

  var style = document.createElement('style');
  style.textContent =
    '.lesson-visual-editor-mode #app{height:calc(100% - 76px)!important;' +
    'margin-top:0!important}' +
    '.lesson-visual-paragraphs{white-space:pre-wrap!important}' +
    '.lesson-visual-editor-mode #content *{cursor:text!important}' +
    '.lesson-visual-editor-mode #content button,' +
    '.lesson-visual-editor-mode #content a{' +
    'cursor:pointer!important}' +
    '.lesson-visual-editor-mode #bottom .action-row{display:none!important}' +
    '.lesson-visual-navigation{display:flex;align-items:center;gap:5px}' +
    '.lesson-visual-navigation button{width:34px;height:34px;' +
    'border:1px solid #dbe2ee;border-radius:10px;background:#fff;' +
    'color:#334155;font-size:24px;font-weight:800;line-height:1}' +
    '.lesson-visual-navigation button:disabled{opacity:.38;cursor:not-allowed}' +
    '.lesson-visual-toolbar{position:fixed;z-index:10000;left:50%;right:auto;' +
    'transform:translateX(-50%);width:calc(100% - 20px);max-width:420px;' +
    'bottom:10px;display:flex;align-items:center;gap:8px;padding:10px;' +
    'border:1px solid #cbd5e1;border-radius:12px;background:#fff;' +
    'box-shadow:0 8px 28px rgba(15,23,42,.25);font:13px system-ui,sans-serif}' +
    '.lesson-visual-toolbar__status{flex:1}' +
    '.lesson-visual-toolbar button{padding:7px 12px;border-radius:8px;' +
    'background:#5865f2;color:#fff;font-weight:700}' +
    '.lesson-visual-toolbar button:disabled{opacity:.6}' +
    '.lesson-visual-toolbar .lesson-visual-toolbar__cancel{background:#64748b}' +
    '.lesson-visual-editing{display:inline-block;width:min(100%,32rem);' +
    'max-width:100%;min-height:2.5em;max-height:240px;box-sizing:border-box;' +
    'margin:2px 0;padding:4px;border:1px solid #5865f2;border-radius:3px;' +
    'background:#eef2ff;color:inherit;font:inherit;line-height:inherit;' +
    'vertical-align:middle;white-space:pre-wrap;resize:vertical;overflow:auto;' +
    'user-select:text;-webkit-user-select:text}';
  document.head.appendChild(style);

  fetch('/lessons/visual-overrides/' + lessonNumber + '/', {
    headers: { Accept: 'application/json' },
  })
    .then(function (response) {
      if (!response.ok) {
        throw new Error('HTTP ' + response.status);
      }
      return response.json();
    })
    .then(function (payload) {
      if (!payload.overrides || typeof payload.overrides !== 'object' ||
          Array.isArray(payload.overrides)) {
        throw new TypeError('Lesson visual overrides must be an object.');
      }
      overrides = payload.overrides;
      new MutationObserver(function () {
        applyOverrides();
        updateNavigationButtons();
      }).observe(content, {
        childList: true,
        subtree: true,
      });
      applyOverrides();
      if (editorMode) enableVisualEditing();
    })
    .catch(function (error) {
      console.error('Unable to load visual lesson changes.', error);
      if (editorMode) {
        enableVisualEditing();
        setStatus('Не удалось загрузить правки урока.', true);
      }
    });
})();
