export function initializeProfilePage() {
const controller = new AbortController();
let toastTimer;
const pendingPostRequests = new Map();

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 2300);
}

const initialToast = document.getElementById('toast');
if (initialToast && initialToast.textContent.trim()) {
  showToast(initialToast.textContent.trim());
}

document.addEventListener('submit', event => {
  const form = event.target;
  if (!form.matches(
    'form.settings-row[method="post"], #profile-edit-form, '
    + '.lang-prog-form, .course-sheet, .lang-seg',
  )) {
    return;
  }
  if (form.dataset.nativeSubmitting === 'true') {
    event.preventDefault();
    event.stopImmediatePropagation();
    return;
  }
  form.dataset.nativeSubmitting = 'true';
  const submitter = event.submitter || form.querySelector('[type="submit"]');
  if (submitter) submitter.disabled = true;
}, { capture: true, signal: controller.signal });

function postProfileJson(url, payload) {
  const body = JSON.stringify(payload);
  const key = `${url}\n${body}`;
  if (pendingPostRequests.has(key)) return pendingPostRequests.get(key);

  const csrf = document.cookie
    .split('; ')
    .find(cookie => cookie.startsWith('csrftoken='))
    ?.slice('csrftoken='.length);
  const request = (async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': csrf ? decodeURIComponent(csrf) : '',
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

function updateSocialCounts() {
  ['followers', 'following'].forEach(section => {
    const count = document.querySelectorAll(
      `[data-social-list="${section}"] .user-row`,
    ).length;
    const counter = document.querySelector(`[data-social-counter="${section}"]`);
    if (counter) counter.textContent = count;
  });
  const title = document.querySelector('#social-modal [data-social-title]');
  if (title && title.dataset.section) {
    const section = title.dataset.section;
    const count = document.querySelectorAll(
      `[data-social-list="${section}"] .user-row`,
    ).length;
    title.textContent = `${title.dataset[`${section}Label`]} (${count})`;
  }
}

const courseDrawer = document.getElementById('course-drawer');
const courseToggle = document.getElementById('course-toggle');
let courseGlobePromise = null;
let courseDrawerCloseTimer = null;
let courseGlobeSyncAttached = false;

function setCourseFlag(containerId, countryCode, iso, showTag) {
  const flag = document.getElementById(containerId);
  let svg = flag.querySelector('.course-flag-svg');
  let use = svg?.querySelector('use');

  if (countryCode) {
    flag.querySelector('.course-language-option-globe')?.remove();
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.classList.add('course-flag-svg');
      svg.setAttribute('viewBox', '0 0 640 480');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      svg.setAttribute('aria-hidden', 'true');
      use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('width', '100%');
      use.setAttribute('height', '100%');
      svg.appendChild(use);
      flag.prepend(svg);
    }
    use.setAttribute('href', `${courseDrawer.dataset.flagsUrl}#${countryCode.toLowerCase()}`);
  } else {
    svg?.remove();
    if (!flag.querySelector('.course-language-option-globe')) {
      const globe = document.createElement('span');
      globe.className = 'course-language-option-globe';
      globe.setAttribute('aria-hidden', 'true');
      globe.textContent = '🌐';
      flag.prepend(globe);
    }
  }

  let code = flag.querySelector('.course-flag-code');
  if (showTag && !code) {
    code = document.createElement('span');
    code.className = 'course-flag-code';
    flag.appendChild(code);
  }
  if (showTag) code.textContent = iso.toUpperCase();
  else code?.remove();
}

function highlightCourseCountry(countryCode) {
  const normalizedCode = String(countryCode || '').toUpperCase();
  document.querySelectorAll('[data-course-option]').forEach(option => {
    option.classList.toggle(
      'globe-match',
      Boolean(normalizedCode) && option.dataset.countryCode.toUpperCase() === normalizedCode,
    );
  });
}

function selectCourseForCountry(countryCode, submitIfCurrent = false) {
  const matchingOptions = [...document.querySelectorAll('[data-course-option]')]
    .filter(option => option.dataset.countryCode.toUpperCase() === countryCode.toUpperCase());
  if (!matchingOptions.length) return false;

  const currentIso = document.getElementById('course-selection-value').value;
  const availableOption = matchingOptions.find(option => !option.disabled);
  const matchedOption = matchingOptions.find(option => option.dataset.courseIso === currentIso)
    || availableOption
    || matchingOptions[0];
  const picker = document.getElementById('course-language-picker');
  const search = document.getElementById('course-language-search');
  if (picker.hidden) {
    picker.hidden = false;
    document.getElementById('course-language-trigger').setAttribute('aria-expanded', 'true');
  }
  if (search.value) {
    search.value = '';
    renderCourseLanguageOptions('');
  }
  matchedOption.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });

  const courseAlreadySelected = matchedOption.dataset.courseIso === currentIso;
  if ((!submitIfCurrent && courseAlreadySelected) || !availableOption) return false;

  selectCourseOption(courseAlreadySelected ? matchedOption : availableOption);
  courseDrawer.querySelector('.course-sheet').requestSubmit();
  return true;
}

function syncCourseFromGlobe() {
  const countries = window.GLOBE_DATA?.countries;
  if (!Array.isArray(countries)) return;

  const countryCard = document.getElementById('card-country');
  const regionCard = document.getElementById('card-region');
  const districtCard = document.getElementById('card-district');
  let countryCode = '';
  const countryAliases = {
    'Киргизия': 'kg',
    'Соединенные Штаты': 'us',
  };
  const findCountryCode = name => {
    const aliasCode = countryAliases[name];
    if (aliasCode) return aliasCode;
    return countries.find(country => country.name.ru === name)?.code || '';
  };

  if (!countryCard.hidden) {
    const name = document.getElementById('card-name').textContent.trim();
    countryCode = findCountryCode(name);
  } else if (!regionCard.hidden) {
    const name = document.getElementById('reg-country').textContent.trim();
    countryCode = findCountryCode(name);
  } else if (!districtCard.hidden) {
    countryCode = 'tj';
  }

  if (!countryCode) return;
  highlightCourseCountry(countryCode);
  selectCourseForCountry(countryCode);
}

function attachCourseGlobeSync() {
  if (courseGlobeSyncAttached) return;
  const globe = document.getElementById('globe-3d');
  if (!globe) return;
  globe.addEventListener('pointerup', syncCourseFromGlobe);
  courseGlobeSyncAttached = true;
}

function attachCourseGlobeSearch() {
  const query = document.getElementById('course-globe-query');
  if (!query || query.dataset.attached === 'true') return;
  query.dataset.attached = 'true';
  query.addEventListener('input', () => renderCourseGlobeResults(query.value));
  query.addEventListener('focus', () => renderCourseGlobeResults(query.value));
  document.addEventListener('click', event => {
    if (!event.target.closest('#course-globe-controls')) {
      const results = document.getElementById('course-globe-results');
      if (results) results.hidden = true;
    }
  }, { signal: controller.signal });
}

function renderCourseGlobeResults(query = '') {
  const normalizeSearch = value => String(value || '')
    .trim()
    .toLocaleLowerCase('ru')
    .replaceAll('ё', 'е');
  const normalized = normalizeSearch(query);
  const results = document.getElementById('course-globe-results');
  if (!results) return;

  const countryItems = (window.GLOBE_DATA?.countries || [])
    .filter(country => {
      if (!normalized) return true;
      return [country.name.ru, country.name.en, country.name.tg, country.code]
        .some(value => normalizeSearch(value).includes(normalized));
    })
    .map(country => ({
      label: country.name.ru,
      kind: 'country',
      code: country.code,
    }));

  const languageItems = [...document.querySelectorAll('[data-course-option]')]
    .filter(option => !option.disabled)
    .filter(option => {
      if (!normalized) return true;
      return normalizeSearch(option.dataset.courseSearch).includes(normalized);
    })
    .map(option => ({
      label: option.dataset.courseName,
      kind: 'language',
      option,
    }));

  const items = [...countryItems.slice(0, 5), ...languageItems.slice(0, 8)];
  results.replaceChildren();
  results.hidden = !normalized || items.length === 0;
  items.forEach(item => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'course-globe-result';
    const label = document.createElement('span');
    label.textContent = item.label;
    const kind = document.createElement('span');
    kind.className = 'course-globe-result-kind';
    kind.textContent = item.kind === 'country'
      ? results.dataset.countryLabel
      : results.dataset.languageLabel;
    button.append(label, kind);
    button.addEventListener('click', () => {
      if (item.kind === 'language') {
        selectCourseOption(item.option);
        courseDrawer.querySelector('.course-sheet').requestSubmit();
      } else {
        const courseSubmitted = selectCourseForCountry(item.code, true);
        if (!courseSubmitted && window.ariaGlobe) {
          window.ariaGlobe.select(item.code);
          highlightCourseCountry(item.code);
        }
      }
      results.hidden = true;
      document.getElementById('course-globe-query').value = '';
    });
    results.appendChild(button);
  });
}

function focusCourseOnGlobe(option) {
  if (!window.ariaGlobe) return;
  const focused = window.ariaGlobe.focusLanguage?.(option.dataset.appCode);
  if (!focused && option.dataset.countryCode) {
    window.ariaGlobe.select(option.dataset.countryCode.toLowerCase());
  }
}

function selectCourseOption(option) {
  const { courseIso, appCode, countryCode, courseName, showTag } = option.dataset;
  document.getElementById('course-selection-value').value = courseIso;
  document.getElementById('active-course-name').textContent = courseName;
  document.getElementById('drawer-course-name').textContent = courseName;
  setCourseFlag('active-course-flag', countryCode, courseIso, showTag === 'true');
  setCourseFlag('drawer-course-flag', countryCode, courseIso, showTag === 'true');
  document.querySelectorAll('[data-course-option]').forEach(button => {
    const active = button === option;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.getElementById('course-language-picker').hidden = true;
  document.getElementById('course-language-trigger').setAttribute('aria-expanded', 'false');
}

function appendCourseScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Unable to load ${url}`));
    document.body.appendChild(script);
  });
}

async function loadCourseGlobe() {
  if (window.ariaGlobe) return;
  if (courseGlobePromise) return courseGlobePromise;

  const section = document.getElementById('auth-globe-section');
  courseGlobePromise = (async () => {
    if (!window.GLOBE_DATA) {
      await appendCourseScript(section.dataset.mapDataUrl);
    }
    if (!window.GLOBE_DATA) throw new Error('Map data did not initialize.');
    await appendCourseScript(section.dataset.mapScriptUrl);

    await new Promise((resolve, reject) => {
      let elapsed = 0;
      const timer = setInterval(() => {
        if (window.ariaGlobe) {
          clearInterval(timer);
          resolve();
          return;
        }
        if (document.getElementById('globe-loading').textContent.includes('Не удалось')) {
          clearInterval(timer);
          reject(new Error('Globe initialization failed.'));
          return;
        }
        elapsed += 100;
        if (elapsed >= 30000) {
          clearInterval(timer);
          reject(new Error('Timed out while initializing the globe.'));
        }
      }, 100);
    });
  })();

  return courseGlobePromise;
}

function reportCourseGlobeError(error) {
  console.error('Unable to initialize the course selection globe.', error);
  const errorMessage = document.getElementById('globe-err');
  errorMessage.textContent = courseDrawer.dataset.globeError;
  errorMessage.hidden = false;
}

function setCourseDrawerOpen(open) {
  if (!courseDrawer || !courseToggle) return;
  const sheet = courseDrawer.querySelector('.course-sheet');
  clearTimeout(courseDrawerCloseTimer);

  if (open) {
    courseDrawer.hidden = false;
    courseDrawer.classList.remove('is-closing');
    sheet.classList.remove('is-closing');
  } else {
    courseDrawer.classList.add('is-closing');
    sheet.classList.add('is-closing');
    courseDrawerCloseTimer = setTimeout(() => {
      courseDrawer.hidden = true;
      courseDrawer.classList.remove('is-closing');
      sheet.classList.remove('is-closing');
    }, 180);
  }

  courseToggle.setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('course-picker-open', open);

  if (open) {
    document.getElementById('course-language-trigger').focus();
    loadCourseGlobe()
      .then(() => {
        attachCourseGlobeSync();
        attachCourseGlobeSearch();
        const activeIso = document.getElementById('course-selection-value').value;
        const selected = [...document.querySelectorAll('[data-course-select]')]
          .find(option => option.dataset.courseIso === activeIso);
        if (selected) focusCourseOnGlobe(selected);
      })
      .catch(reportCourseGlobeError);
  } else {
    document.getElementById('course-language-picker').hidden = true;
    document.getElementById('course-language-trigger').setAttribute('aria-expanded', 'false');
    courseToggle.focus();
  }
}

document.addEventListener('click', async event => {
  if (event.target.closest('#course-toggle')) {
    setCourseDrawerOpen(courseDrawer.hidden);
    return;
  }

  if (event.target.closest('[data-course-drawer-close]')) {
    setCourseDrawerOpen(false);
    return;
  }

  if (event.target.closest('#course-language-trigger')) {
    const trigger = document.getElementById('course-language-trigger');
    const picker = document.getElementById('course-language-picker');
    picker.hidden = !picker.hidden;
    trigger.setAttribute('aria-expanded', String(!picker.hidden));
    if (!picker.hidden) {
      const search = document.getElementById('course-language-search');
      search.value = '';
      renderCourseLanguageOptions('');
      search.focus();
    }
    return;
  }

  const courseOption = event.target.closest('[data-course-select]');
  if (courseOption) {
    selectCourseOption(courseOption);
    courseDrawer.querySelector('.course-sheet').requestSubmit();
    return;
  }

  const socialOpen = event.target.closest('[data-social-open]');
  if (socialOpen) {
    const section = socialOpen.dataset.socialOpen;
    const modal = document.getElementById('social-modal');
    const title = modal.querySelector('[data-social-title]');
    title.dataset.section = section;
    title.textContent = `${title.dataset[`${section}Label`]} (${document.querySelectorAll(`[data-social-list="${section}"] .user-row`).length})`;
    document.querySelectorAll('[data-social-list]').forEach(list => {
      list.hidden = list.dataset.socialList !== section;
    });
    modal.hidden = false;
    return;
  }

  const followButton = event.target.closest('[data-social-follow-user]');
  if (followButton) {
    followButton.disabled = true;
    try {
      const result = await postProfileJson(followButton.dataset.url, {
        user_id: followButton.dataset.socialFollowUser,
      });
      followButton.classList.toggle('is-following', result.following);
      followButton.setAttribute('aria-pressed', String(result.following));
      followButton.textContent = result.following
        ? followButton.dataset.followingLabel
        : followButton.dataset.followLabel;
      const personRow = followButton.closest('.user-row');
      const followingList = document.querySelector('[data-social-list="following"]');
      const followingEntry = followingList.querySelector(
        `[data-social-follow-user="${followButton.dataset.socialFollowUser}"]`,
      );
      if (result.following && !followingEntry) {
        const clone = personRow.cloneNode(true);
        const cloneButton = clone.querySelector('[data-social-follow-user]');
        cloneButton.classList.add('is-following');
        cloneButton.setAttribute('aria-pressed', 'true');
        cloneButton.textContent = cloneButton.dataset.followingLabel;
        followingList.append(clone);
      } else if (!result.following && followingEntry) {
        followingEntry.closest('.user-row').remove();
      }
      updateSocialCounts();
    } catch (error) {
      showToast(error.message);
    } finally {
      followButton.disabled = false;
    }
    return;
  }

  const channelUnsubscribe = event.target.closest('[data-channel-unsubscribe]');
  if (channelUnsubscribe) {
    channelUnsubscribe.disabled = true;
    try {
      await postProfileJson(channelUnsubscribe.dataset.url, {});
      channelUnsubscribe.closest('.user-row').remove();
      updateSocialCounts();
    } catch (error) {
      showToast(error.message);
      channelUnsubscribe.disabled = false;
    }
    return;
  }

  const openButton = event.target.closest('[data-open-modal]');
  if (openButton) {
    const modal = document.getElementById(openButton.dataset.openModal);
    if (modal) modal.hidden = false;
    return;
  }

  const closeButton = event.target.closest('[data-close-modal]');
  if (closeButton) {
    closeButton.closest('.modal-backdrop').hidden = true;
    return;
  }

  const backdrop = event.target.closest('.modal-backdrop');
  if (backdrop && event.target === backdrop) {
    backdrop.hidden = true;
    return;
  }

  const expandButton = event.target.closest('#toggle-langs-btn');
  if (expandButton) {
    const showAll = expandButton.getAttribute('aria-expanded') !== 'true';
    document.querySelectorAll('.extra-language').forEach(language => {
      language.hidden = !showAll;
    });

    expandButton.setAttribute('aria-expanded', String(showAll));
    expandButton.textContent = showAll
      ? expandButton.dataset.showLess
      : expandButton.dataset.showAll;
    return;
  }

  if (event.target.closest('#clear-cache-row')) {
    document.querySelectorAll('.extra-language').forEach(language => {
      language.hidden = true;
    });
    const expandButton = document.getElementById('toggle-langs-btn');
    if (expandButton) {
      expandButton.setAttribute('aria-expanded', 'false');
      expandButton.textContent = expandButton.dataset.showAll;
    }
    showToast(event.target.closest('#clear-cache-row').dataset.toast);
    return;
  }

  if (courseDrawer && !courseDrawer.hidden && !event.target.closest('#course-drawer')) {
    setCourseDrawerOpen(false);
  }
}, { signal: controller.signal });

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    document.querySelectorAll('.modal-backdrop:not([hidden])').forEach(modal => {
      modal.hidden = true;
    });
    if (courseDrawer && !courseDrawer.hidden) setCourseDrawerOpen(false);
  }
  if (event.key === 'Enter' && event.target.id === 'course-language-search') {
    event.preventDefault();
  }
}, { signal: controller.signal });

function renderCourseLanguageOptions(query) {
  const normalized = query.trim().toLocaleLowerCase();
  let visibleCount = 0;
  document.querySelectorAll('[data-course-option]').forEach(option => {
    const matches = option.dataset.courseSearch.toLocaleLowerCase().includes(normalized);
    option.hidden = !matches;
    if (matches) visibleCount += 1;
  });
  document.getElementById('course-language-empty').hidden = visibleCount > 0;
}

document.addEventListener('input', event => {
  if (event.target.id === 'bio-input') {
    document.getElementById('bio-count').textContent = `${event.target.value.length}/160`;
  }
  if (event.target.id === 'course-language-search') {
    renderCourseLanguageOptions(event.target.value);
  }
}, { signal: controller.signal });

document.addEventListener('change', event => {
  if (event.target.matches('input[name="theme_idx"]')) {
    document.querySelectorAll('.swatch-btn').forEach(swatch => {
      swatch.classList.toggle('active', swatch.contains(event.target));
    });
  }
}, { signal: controller.signal });

document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id !== 'password-form') return;

  event.preventDefault();
  if (form.dataset.submitting === 'true') return;
  form.dataset.submitting = 'true';
  const submitButton = form.querySelector('[type="submit"]');
  submitButton.disabled = true;
  const values = new FormData(form);
  const errorBox = document.getElementById('password-error');
  errorBox.hidden = true;

  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': values.get('csrfmiddlewaretoken')
      },
      body: JSON.stringify({
        current_password: values.get('current_password'),
        new_password: values.get('new_password'),
        confirm_password: values.get('confirm_password')
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || form.dataset.errorFallback);

    form.reset();
    form.closest('.modal-backdrop').hidden = true;
    showToast(form.dataset.successMessage);
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.hidden = false;
  } finally {
    form.dataset.submitting = 'false';
    submitButton.disabled = false;
  }
}, { signal: controller.signal });

return () => {
  controller.abort();
  clearTimeout(toastTimer);
  clearTimeout(courseDrawerCloseTimer);
};
}
