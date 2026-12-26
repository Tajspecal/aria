(function () {
  'use strict';

  var nativeSetTimeout = window.setTimeout.bind(window);
  var nativeClearTimeout = window.clearTimeout.bind(window);
  var nativeSetInterval = window.setInterval.bind(window);
  var nativeClearInterval = window.clearInterval.bind(window);
  var timeoutIds = new Set();
  var intervalIds = new Set();

  window.setTimeout = function (handler, delay) {
    var args = Array.prototype.slice.call(arguments, 2);
    var id = nativeSetTimeout.apply(window, [function () {
      timeoutIds.delete(id);
      if (typeof handler === 'function') handler.apply(null, args);
      else (0, eval)(handler);
    }, delay]);
    timeoutIds.add(id);
    return id;
  };

  window.clearTimeout = function (id) {
    timeoutIds.delete(id);
    nativeClearTimeout(id);
  };

  window.setInterval = function (handler, delay) {
    var args = Array.prototype.slice.call(arguments, 2);
    var id = nativeSetInterval.apply(window, [function () {
      if (typeof handler === 'function') handler.apply(null, args);
      else (0, eval)(handler);
    }, delay]);
    intervalIds.add(id);
    return id;
  };

  window.clearInterval = function (id) {
    intervalIds.delete(id);
    nativeClearInterval(id);
  };

  function clearLessonTimers() {
    timeoutIds.forEach(function (id) { nativeClearTimeout(id); });
    intervalIds.forEach(function (id) { nativeClearInterval(id); });
    timeoutIds.clear();
    intervalIds.clear();
  }

  function closeLessonOverlays() {
    var overlay = document.getElementById('overlay');
    var modal = document.getElementById('modal');
    if (overlay) overlay.hidden = true;
    if (modal) modal.innerHTML = '';
  }

  function leaveLesson() {
    clearLessonTimers();
    closeLessonOverlays();
    window.location.assign('/app/?tab=lessons');
  }

  function confirmExit() {
    var overlay = document.getElementById('overlay');
    var modal = document.getElementById('modal');
    if (!overlay || !modal) {
      leaveLesson();
      return;
    }
    modal.innerHTML =
      '<h3>Выйти из урока?</h3>' +
      '<p>Прогресс текущей попытки не сохранится.</p>' +
      '<button class="cta-btn" data-act="close">Остаться</button>' +
      '<button class="ghost-btn" data-act="exitLesson">Выйти из урока</button>';
    overlay.hidden = false;
  }

  function normalizeString(value) {
    if (typeof value !== 'string') return value;
    var normalized = value;
    if (/[\u0400-\u04FF]/.test(normalized)) {
      normalized = normalized
        .replace(/[jJ]/g, function (match) { return match === 'J' ? 'Й' : 'й'; })
        .replace(/\bi\b/gi, function (match) { return match === 'I' ? 'И' : 'и'; })
        .replace(/\bī\b/gi, 'ӣ')
        .replace(/\bI\u0304\b/g, 'ӣ');
    }
    return normalized;
  }

  function normalizeShughniSteps(value, seen) {
    seen = seen || new Set();
    if (typeof value === 'string') return normalizeString(value);
    if (!value || typeof value !== 'object' || seen.has(value)) return value;
    seen.add(value);
    if (Array.isArray(value)) {
      value.forEach(function (item, index) {
        value[index] = normalizeShughniSteps(item, seen);
      });
      return value;
    }
    Object.keys(value).forEach(function (key) {
      value[key] = normalizeShughniSteps(value[key], seen);
    });
    return value;
  }

  document.addEventListener('click', function (event) {
    var target = event.target.closest ? event.target.closest('[data-act], #exitBtn') : null;
    if (!target) return;
    var act = target.getAttribute('data-act');
    if (target.id === 'exitBtn' || act === 'exit') {
      event.preventDefault();
      event.stopImmediatePropagation();
      confirmExit();
      return;
    }
    if (act === 'exitLesson' || act === 'leaveLesson' || act === 'toList') {
      event.preventDefault();
      event.stopImmediatePropagation();
      leaveLesson();
    }
  }, true);

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      var overlay = document.getElementById('overlay');
      if (overlay && !overlay.hidden) {
        overlay.hidden = true;
        var modal = document.getElementById('modal');
        if (modal) modal.innerHTML = '';
      }
    }
  });

  window.AriaLessonRuntime = {
    confirmExit: confirmExit,
    leaveLesson: leaveLesson,
    closeLessonOverlays: closeLessonOverlays,
    normalizeShughniSteps: normalizeShughniSteps
  };
})();
