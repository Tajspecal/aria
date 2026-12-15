  // URL основного приложения Django, куда происходит переход после завершения загрузки
  const APP_URL = '/app/';

  // 1. Встроенный SVG логотип Aria
  const ARIA_LOGO_URI = "data:image/svg+xml;utf8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#34b6f5"/>
          <stop offset="100%" stop-color="#7a45f0"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="28" fill="url(#g)"/>
      <polygon points="60,16 104,60 60,104 16,60" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linejoin="round"/>
      <rect x="34" y="34" width="52" height="52" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="60,34 86,60 60,86 34,60" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linejoin="round"/>
      <rect x="47" y="47" width="26" height="26" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linejoin="round"/>
      <text x="60" y="67.5" text-anchor="middle" fill="#ffffff" font-family="Manrope, sans-serif" font-weight="700" font-size="21">A</text>
    </svg>
  `);
  document.querySelectorAll('.aria-logo-img').forEach(img => img.src = ARIA_LOGO_URI);

  // 5. Страны
  const COUNTRY_NAME_OVERRIDES = [
    ['TJ',    { ru: 'Таджикистан',    en: 'Tajikistan',    tg: 'Тоҷикистон',  fa: 'تاجیکستان' }],
    ['IR',    { ru: 'Иран',           en: 'Iran',          tg: 'Эрон',        fa: 'ایران' }],
    ['AF',    { ru: 'Афганистан',     en: 'Afghanistan',   tg: 'Афғонистон',  fa: 'افغانستان' }],
    ['RU',    { ru: 'Россия',         en: 'Russia',        tg: 'Русия',       fa: 'روسیه' }],
    ['UZ',    { ru: 'Узбекистан',     en: 'Uzbekistan',    tg: 'Ӯзбекистон',  fa: 'ازبکستان' }],
    ['KG',    { ru: 'Кыргызстан',     en: 'Kyrgyzstan',    tg: 'Қирғизистон', fa: 'قرقیزستان' }],
    ['KZ',    { ru: 'Казахстан',      en: 'Kazakhstan',    tg: 'Қазоқистон',  fa: 'قزاقستان' }],
    ['TR',    { ru: 'Турция',         en: 'Turkey',        tg: 'Туркия',      fa: 'ترکیه' }],
    ['DE',    { ru: 'Германия',       en: 'Germany',       tg: 'Олмон',       fa: 'آلمان' }],
    ['US',    { ru: 'США',            en: 'United States', tg: 'ИМА',         fa: 'ایالات متحده' }],
    ['OTHER', { ru: 'Другая',         en: 'Other',         tg: 'Дигар',       fa: 'دیگر' }]
  ];
  const OFFICIAL_COURSE_BY_COUNTRY = { TJ: 'tj', IR: 'pes' };
  let COUNTRIES = [];
  let countryCatalogLoaded = false;
  let countryCatalogLoadError = false;

  const BACK = { login: 'welcome', register: 'welcome', forgot: 'welcome', learn: 'register' };
  const USER_RE = /^[\p{L}\p{N}_]{3,}$/u;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  let LEARN = [];
  let catalogLoaded = false;
  let catalogLoadError = false;

  const state = {
    lang: 'ru',
    screen: 'welcome',
    flow: 'register', // 'register' или 'login'
    username: '',
    email: '',
    learn: document.querySelector('#learn-lang')?.dataset.selectedLanguage || '',
    country: document.querySelector('#learn-lang')?.dataset.selectedCountry || 'TJ'
  };

  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  const I18N = window.AUTH_TRANSLATIONS;
  const t = k => (I18N[state.lang] && I18N[state.lang][k]) || I18N.en[k] || k;

  const countryName = c => {
    const e = COUNTRIES.find(x => x[0] === c);
    return e
      ? (e[1][state.lang] || e[1].en)
      : (COUNTRY_NAME_OVERRIDES.find(x => x[0] === c)?.[1][state.lang] || c);
  };

  function updateLearnButton() {
    $('#learn-next').disabled = !catalogLoaded || !countryCatalogLoaded || !state.learn;
  }

  function countryFlag(code) {
    const normalized = String(code || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(normalized)) return '🌐';
    return String.fromCodePoint(...[...normalized].map(char => 127397 + char.charCodeAt()));
  }

  function setCountryFlag(element, code) {
    const normalized = String(code || '').toLowerCase();
    if (!/^[a-z]{2}$/.test(normalized)) {
      element.textContent = '🌐';
      return;
    }

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 640 480');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `${$('#learn-lang').dataset.flagsUrl}#${normalized}`);
    use.setAttribute('width', '100%');
    use.setAttribute('height', '100%');
    svg.appendChild(use);
    element.replaceChildren(svg);
  }

  function updateLanguageTrigger() {
    const language = LEARN.find(item => item.app_code === state.learn);
    if (!language) {
      if ($('#learn-language-name')) $('#learn-language-name').textContent = t('select_language');
      if ($('#learn-language-flag')) setCountryFlag($('#learn-language-flag'), '');
      return;
    }
    if ($('#learn-language-name')) $('#learn-language-name').textContent = language[`name_${state.lang}`] || language.name_ru || language.name_en;
    if ($('#learn-language-flag')) setCountryFlag($('#learn-language-flag'), language.country_code);
  }

  function renderLanguagePicker(query = '') {
    const grid = $('#learn-language-grid');
    if (!grid) return;
    const normalized = query.trim().toLowerCase();
    const otherLabel = t('other_language');
    const otherMatches = !normalized || otherLabel.toLowerCase().includes(normalized) || 'other другое другое'.includes(normalized);
    const languages = LEARN.filter(language => {
      if (!normalized) return true;
      return [language.app_code, language.native, language.name_ru, language.name_tg, language.name_en, language.name_fa]
        .some(value => String(value || '').toLowerCase().includes(normalized));
    });
    const cards = [];
    if (otherMatches) {
      const otherButton = document.createElement('button');
      otherButton.type = 'button';
      otherButton.className = `learn-language-card${state.learn === 'other' ? ' active' : ''}`;
      otherButton.setAttribute('aria-pressed', String(state.learn === 'other'));

      const radio = document.createElement('span');
      radio.className = 'learn-language-radio';
      radio.setAttribute('aria-hidden', 'true');
      radio.innerHTML = state.learn === 'other'
        ? '<svg width="18" height="18" viewBox="0 0 20 20" fill="none"><path d="M5.5 10.2l3 3L15 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        : '';

      const name = document.createElement('span');
      name.className = 'learn-language-card-name';
      name.textContent = otherLabel;

      const icon = document.createElement('span');
      icon.className = 'learn-language-card-flag';
      icon.textContent = '…';
      icon.style.display = 'grid';
      icon.style.placeItems = 'center';
      icon.style.fontSize = '24px';
      icon.style.fontWeight = '800';

      otherButton.append(radio, name, icon);
      otherButton.addEventListener('click', () => {
        state.learn = 'other';
        $('#learn-lang').value = 'other';
        updateLearnButton();
        renderLanguagePicker($('#learn-language-search').value);
        $('#learn-err').hidden = true;
      });
      cards.push(otherButton);
    }
    cards.push(...languages.map(language => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `learn-language-card${language.app_code === state.learn ? ' active' : ''}`;
      button.setAttribute('aria-pressed', String(language.app_code === state.learn));

      const radio = document.createElement('span');
      radio.className = 'learn-language-radio';
      radio.setAttribute('aria-hidden', 'true');
      radio.innerHTML = language.app_code === state.learn
        ? '<svg width="18" height="18" viewBox="0 0 20 20" fill="none"><path d="M5.5 10.2l3 3L15 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        : '';

      const flag = document.createElement('span');
      flag.className = 'learn-language-card-flag';
      const flagCode = String(language.country_code || '').toLowerCase();
      if (/^[a-z]{2}$/.test(flagCode)) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 640 480');
        svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
        svg.setAttribute('aria-hidden', 'true');
        const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
        use.setAttribute('href', `${$('#learn-lang').dataset.flagsUrl}#${flagCode}`);
        use.setAttribute('width', '100%');
        use.setAttribute('height', '100%');
        svg.appendChild(use);
        flag.appendChild(svg);
      } else {
        flag.textContent = '🌐';
      }
      const officialCourse = OFFICIAL_COURSE_BY_COUNTRY[flagCode.toUpperCase()];
      if (officialCourse && officialCourse !== language.app_code) {
        const code = document.createElement('span');
        code.className = 'learn-language-card-code';
        code.textContent = language.app_code.toUpperCase();
        flag.appendChild(code);
      }
      const name = document.createElement('span');
      name.className = 'learn-language-card-name';
      name.textContent = language[`name_${state.lang}`] || language.name_ru || language.name_en;

      button.append(radio, name, flag);
      button.addEventListener('click', () => selectLanguage(language));
      return button;
    }));
    grid.replaceChildren(...cards);
  }

  function selectLanguage(language) {
    state.learn = language.app_code;
    $('#learn-lang').value = language.app_code;
    $('#learn-err').hidden = true;
    updateLearnButton();
    updateLanguageTrigger();
    renderLanguagePicker($('#learn-language-search').value);
    if ($('#learn-language-picker')?.matches('.learn-language-picker[hidden]')) closeLanguagePicker();
    const country = mapCountry(language.country_code);
    updateGlobeCourseOptions(country);
    focusGlobe(language.country_code, language.app_code);
  }

  function openLanguagePicker() {
    const picker = $('#learn-language-picker');
    const trigger = $('#learn-language-trigger');
    picker.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    $('#learn-language-search').value = '';
    renderLanguagePicker();
    $('#learn-language-search').focus();
  }

  function closeLanguagePicker() {
    const picker = $('#learn-language-picker');
    if (picker?.hasAttribute('hidden')) picker.hidden = true;
    $('#learn-language-trigger')?.setAttribute('aria-expanded', 'false');
  }

  function setErr(id, msg) {
    const el = $('#' + id);
    el.textContent = msg || '';
    el.hidden = !msg;
  }

  function applyText() {
    $$('[data-i]').forEach(el => el.textContent = t(el.dataset.i));
    $$('[data-i-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.iAria)));
    $$('[data-i-placeholder]').forEach(el => el.setAttribute('placeholder', t(el.dataset.iPlaceholder)));
    $$('[data-toggle]').forEach(b => {
      const inp = document.getElementById(b.dataset.toggle);
      b.textContent = inp.type === 'text' ? t('hide') : t('show');
    });
    $$('.back-arrow').forEach(button => {
      button.textContent = state.lang === 'fa' ? '→' : '←';
    });

    const cs = $('#country');
    if (!countryCatalogLoaded) {
      cs.innerHTML = `<option value="">${t('countries_loading')}</option>`;
      cs.disabled = true;
    } else {
      cs.replaceChildren();
      COUNTRIES.forEach(([code]) => {
        const option = document.createElement('option');
        option.value = code;
        option.textContent = countryName(code);
        cs.appendChild(option);
      });
      cs.disabled = false;
      if (!COUNTRIES.some(([code]) => code === state.country)) {
        state.country = 'TJ';
      }
      cs.value = state.country;
    }

    const ls = $('#learn-lang');
    if (!catalogLoaded) {
      ls.innerHTML = `<option value="">${t('languages_loading')}</option>`;
      ls.disabled = true;
      $('#learn-next').disabled = true;
    } else {
      ls.innerHTML = '';
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = t('select_language');
      ls.appendChild(placeholder);
      const otherOption = document.createElement('option');
      otherOption.value = 'other';
      otherOption.textContent = t('other_language');
      ls.appendChild(otherOption);
      LEARN.forEach(language => {
        const localizedName = language[`name_${state.lang}`]
          || language.name_ru
          || language.name_en;
        const option = document.createElement('option');
        option.value = language.app_code;
        option.textContent = `${language.native} — ${localizedName}`;
        ls.appendChild(option);
      });
      ls.disabled = false;
      if (
        state.learn
        && state.learn !== 'other'
        && !LEARN.some(language => language.app_code === state.learn)
      ) {
        state.learn = 'other';
      }
      if (!state.learn) state.learn = 'other';
      ls.value = state.learn;
      updateLanguageTrigger();
      renderLanguagePicker();
      updateLearnButton();
    }
  }

  function setLang(l) {
    state.lang = l;
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'fa' ? 'rtl' : 'ltr';
    $$('.seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
    applyText();
    if (globeReady) updateGlobeCourseOptions(mapCountry(state.country));
  }

  async function loadLanguageCatalog() {
    const select = $('#learn-lang');
    try {
      const response = await fetch(select.dataset.catalogUrl, {
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) {
        throw new Error(`Language catalog request failed: ${response.status}`);
      }

      const catalog = await response.json();
      const languages = [];
      (catalog.families || []).forEach(family => {
        (family.branches || []).forEach(branch => {
          (branch.groups || []).forEach(group => {
            (group.languages || []).forEach(language => {
              if (language.course_available && !language.bridge) {
                languages.push(language);
              }
            });
          });
        });
      });
      languages.sort((a, b) => (a.course_order || 999) - (b.course_order || 999));
      if (!languages.length || languages.some(language => !language.app_code)) {
        throw new Error('Language catalog contains no selectable courses.');
      }

      LEARN = languages;
      if (
        state.learn
        && state.learn !== 'other'
        && !LEARN.some(language => language.app_code === state.learn)
      ) {
        state.learn = 'other';
      }
      if (!state.learn) state.learn = 'other';
      catalogLoaded = true;
      updateLearnButton();
      applyText();
      renderLanguagePicker();
      updateLanguageTrigger();
      if (globeReady) updateGlobeCourseOptions(mapCountry(state.country));
    } catch (error) {
      console.error('Unable to load the language catalog.', error);
      setErr('learn-err', t('catalog_load_error'));
      catalogLoadError = true;
      select.disabled = true;
      $('#learn-next').disabled = true;
    }
  }

  async function loadCountryCatalog() {
    const select = $('#country');
    try {
      const response = await fetch(select.dataset.catalogUrl, {
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) {
        throw new Error(`Country catalog request failed: ${response.status}`);
      }

      const catalog = await response.json();
      if (!Array.isArray(catalog.countries) || !catalog.countries.length) {
        throw new Error('Country catalog contains no countries.');
      }

      COUNTRIES = catalog.countries.map(country => {
        const code = country.code.toUpperCase();
        const override = COUNTRY_NAME_OVERRIDES.find(item => item[0] === code);
        return [
          code,
          {
            ...country.name,
            fa: country.name.fa || country.name.en,
            ...(override ? override[1] : {})
          }
        ];
      });
      const other = COUNTRY_NAME_OVERRIDES.find(item => item[0] === 'OTHER');
      if (other) COUNTRIES.push(other);
      countryCatalogLoaded = true;
      updateLearnButton();
      applyText();
      if (globeReady) updateGlobeCourseOptions(mapCountry(state.country));
    } catch (error) {
      console.error('Unable to load the country catalog.', error);
      countryCatalogLoadError = true;
      setErr('globe-err', t('country_catalog_load_error'));
      updateLearnButton();
    }
  }

  function appendScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Unable to load ${url}`));
      document.body.appendChild(script);
    });
  }

  function waitForGlobeApi() {
    return new Promise((resolve, reject) => {
      let elapsed = 0;
      const timer = setInterval(() => {
        if (window.ariaGlobe) {
          clearInterval(timer);
          resolve();
          return;
        }
        const message = $('#globe-loading')?.textContent || '';
        if (message.includes('Не удалось')) {
          clearInterval(timer);
          reject(new Error(message));
          return;
        }
        elapsed += 100;
        if (elapsed >= 30000) {
          clearInterval(timer);
          reject(new Error('Timed out while initializing the globe.'));
        }
      }, 100);
    });
  }

  function mapCountry(code) {
    if (!window.GLOBE_DATA || !code) return undefined;
    return window.GLOBE_DATA.countries.find(
      country => country.code === code.toLowerCase(),
    );
  }

  let globeReady = false;
  let globeLoading = null;
  let globeLoadError = false;
  let suppressCountrySync = false;
  let pendingGlobeCountry = null;
  let pendingGlobeLanguage = null;

  function focusGlobe(code, languageCode = null) {
    if (!code) return;
    const country = mapCountry(code);
    if (!country) {
      if (!window.GLOBE_DATA) pendingGlobeCountry = code.toLowerCase();
      pendingGlobeLanguage = languageCode;
      return;
    }
    if (!globeReady) {
      pendingGlobeCountry = country.code;
      pendingGlobeLanguage = languageCode;
      return;
    }
    suppressCountrySync = true;
    pendingGlobeLanguage = null;
    const focused = languageCode && window.ariaGlobe.focusLanguage?.(languageCode);
    if (!focused) {
      window.ariaGlobe.select(country.code);
    }
    window.setTimeout(() => { suppressCountrySync = false; }, 0);
  }

  function updateGlobeCourseOptions(country) {
    const status = $('#globe-country-status');
    const options = $('#globe-course-options');
    if (!status || !options) return;
    options.replaceChildren();

    if (!country) {
      status.textContent = t('globe_country_prompt');
      return;
    }

    const code = country.code.toUpperCase();
    const availableCourses = LEARN.filter(
      language => language.country_code?.toUpperCase() === code,
    );
    if (!availableCourses.length) {
      status.textContent = t('globe_no_country_courses').replace(
        '{country}',
        countryName(code),
      );
      return;
    }

    status.textContent = t('globe_available_courses').replace(
      '{country}',
      countryName(code),
    );
    availableCourses.forEach(language => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `${language.native} — ${language[`name_${state.lang}`] || language.name_en}`;
      button.setAttribute('aria-pressed', String(language.app_code === state.learn));
      button.addEventListener('click', () => {
        state.learn = language.app_code;
        $('#learn-lang').value = language.app_code;
        updateGlobeCourseOptions(country);
        focusGlobe(language.country_code, language.app_code);
      });
      options.appendChild(button);
    });
  }

  function syncCountryFromGlobe() {
    const card = $('#globe-card');
    const countryCard = $('#card-country');
    if (suppressCountrySync || card.hidden || countryCard.hidden) return;

    const name = $('#card-name').textContent.trim();
    const country = window.GLOBE_DATA.countries.find(
      item => item.name.ru === name,
    );
    if (!country) return;

    const code = country.code.toUpperCase();
    const countrySelect = $('#country');
    if (Array.from(countrySelect.options).some(option => option.value === code)) {
      state.country = code;
      countrySelect.value = code;
    }
    updateGlobeCourseOptions(country);
  }

  function observeGlobeSelection() {
    const observer = new MutationObserver(syncCountryFromGlobe);
    observer.observe($('#globe-card'), {
      attributes: true,
      attributeFilter: ['hidden']
    });
    observer.observe($('#card-country'), {
      attributes: true,
      attributeFilter: ['hidden']
    });
    observer.observe($('#card-name'), {
      childList: true,
      characterData: true,
      subtree: true
    });
  }

  function loadGlobe() {
    if (globeLoading) return globeLoading;
    const section = $('#auth-globe-section');
    if (!section) return Promise.resolve();
    globeLoading = (async () => {
      try {
        await appendScript(section.dataset.mapDataUrl);
        if (!window.GLOBE_DATA) {
          throw new Error('Map data did not initialize.');
        }
        await appendScript(section.dataset.mapScriptUrl);
        await waitForGlobeApi();
        globeReady = true;
        observeGlobeSelection();

        const initialCountry = (
          mapCountry(pendingGlobeCountry)
          || mapCountry(state.country)
        );
        if (initialCountry) {
          updateGlobeCourseOptions(initialCountry);
          focusGlobe(initialCountry.code, pendingGlobeLanguage);
        }
      } catch (error) {
        console.error('Unable to initialize the interactive globe.', error);
        globeLoadError = true;
        setErr('globe-err', t('globe_load_error'));
      }
    })();
    return globeLoading;
  }

  // Управление 3-шаговым индикатором регистрации
  const STEP_OF = { register: 0, learn: 1, loading: 2 };
  function renderStepper(name) {
    const box = $('#stepper');
    // Показываем степпер только в потоке регистрации (не при обычном входе)
    if (state.flow !== 'register' && name === 'loading') {
      box.hidden = true;
      return;
    }
    const cur = name === 'done' ? 3 : STEP_OF[name];
    box.hidden = cur === undefined;
    if (cur === undefined) return;

    const steps = $$('#stepper .st');
    steps.forEach((el, i) => {
      el.classList.toggle('done', i < cur);
      el.classList.toggle('active', i === cur);
      el.querySelector('.dot').innerHTML = i < cur
        ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
        : String(i + 1);
    });
    $$('#stepper .bar').forEach((b, i) => b.classList.toggle('full', i < cur));
  }

  // Шаг 3: Только загрузка и подготовка перехода во внешнее приложение
  let loadTimer = null;
  function runLoading() {
    const isLogin = state.flow === 'login';
    const msgs = isLogin ? I18N[state.lang].load_login_msgs : I18N[state.lang].load_msgs;
    const fill = $('#load-fill');
    const pct = $('#load-pct');
    const bar = document.querySelector('.loadbar');
    const handoff = $('#handoff-card');

    $('#load-title').textContent = isLogin ? t('load_login_title') : t('load_title');
    handoff.hidden = true;
    clearInterval(loadTimer);

    let p = 0;
    fill.style.width = '0%';
    pct.textContent = '0%';

    loadTimer = setInterval(() => {
      p += 4;
      if (p > 100) p = 100;
      fill.style.width = p + '%';
      pct.textContent = p + '%';
      bar.setAttribute('aria-valuenow', p);
      $('#load-msg').textContent = msgs[Math.min(msgs.length - 1, Math.floor(p / (100 / msgs.length)))];

      if (p >= 100) {
        clearInterval(loadTimer);
        if (!isLogin) renderStepper('done'); // Отмечаем 3-й шаг галочкой

        // Показываем готовую карточку передачи во внешнее приложение (в проде: window.location.href = APP_URL)
        const payload = isLogin
          ? { action: 'login', user: state.username, ui_lang: state.lang, redirect_to: APP_URL }
          : { action: 'register', username: state.username, email: state.email, target_lang: state.learn, country: state.country, ui_lang: state.lang, redirect_to: APP_URL };

        $('#handoff-badge').textContent = t('handoff_badge');
        $('#handoff-desc').textContent = t('handoff_desc').replace('{app_url}', APP_URL);
        $('#handoff-payload').textContent = JSON.stringify(payload, null, 2);
        $('#restart-btn').textContent = t('restart_btn');
        handoff.hidden = false;
      }
    }, 45);
  }

  function go(name, clearErrors = true) {
    state.screen = name;
    $$('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
    $('#topbar').hidden = !BACK[name] || name === 'login';
    $('#back').dataset.target = BACK[name] || 'welcome';
    if (clearErrors) {
      ['l-err', 'r-err', 'f-err', 'learn-err', 'globe-err'].forEach(id => setErr(id, ''));
      $('#f-ok').hidden = true;
    }
    if (catalogLoadError && name === 'learn') {
      setErr('learn-err', t('catalog_load_error'));
    }
    if (countryCatalogLoadError && name === 'learn') {
      setErr('globe-err', t('country_catalog_load_error'));
    }
    if (globeLoadError && name === 'learn') {
      setErr('globe-err', t('globe_load_error'));
    }
    renderStepper(name);
    if (name !== 'loading') clearInterval(loadTimer);
    if (name === 'loading') runLoading();
    if (name === 'learn') loadGlobe();
    window.scrollTo(0, 0);
  }

  // Глобальная обработка кликов
  document.addEventListener('click', e => {
    const back = e.target.closest('#back');
    if (back) { go(back.dataset.target || 'welcome'); return; }

    const seg = e.target.closest('.seg button');
    if (seg) { setLang(seg.dataset.lang); return; }

    const toggle = e.target.closest('[data-toggle]');
    if (toggle) {
      const inp = document.getElementById(toggle.dataset.toggle);
      inp.type = inp.type === 'password' ? 'text' : 'password';
      toggle.textContent = inp.type === 'text' ? t('hide') : t('show');
      return;
    }

    const goBtn = e.target.closest('[data-go]');
    if (goBtn) {
      if (goBtn.dataset.go === 'welcome') {
        state.username = '';
        state.email = '';
        state.flow = 'register';
      } else if (goBtn.dataset.go === 'login') {
        state.flow = 'login';
      } else if (goBtn.dataset.go === 'register') {
        state.flow = 'register';
      }
      go(goBtn.dataset.go);
    }
  });

  document.addEventListener('change', e => {
    if (e.target.matches('#learn-lang')) {
      state.learn = e.target.value;
      const language = LEARN.find(item => item.app_code === state.learn);
      if (language) {
        const country = mapCountry(language.country_code);
        updateGlobeCourseOptions(country);
        focusGlobe(language.country_code, language.app_code);
        updateLanguageTrigger();
        renderLanguagePicker();
      }
    }
    if (e.target.matches('#country')) {
      state.country = e.target.value;
      const country = mapCountry(state.country);
      updateGlobeCourseOptions(country);
      focusGlobe(state.country);
    }
  });

  $('#learn-language-trigger')?.addEventListener('click', () => {
    if ($('#learn-language-picker').hidden) openLanguagePicker();
    else closeLanguagePicker();
  });
  $('#learn-language-search')?.addEventListener('input', event => renderLanguagePicker(event.target.value));
  document.addEventListener('click', event => {
    if (!event.target.closest('#learn-language-picker') && !event.target.closest('#learn-language-trigger')) {
      closeLanguagePicker();
    }
  });

  // Инициализация
  setLang('ru');
  const activeScreen = document.querySelector('.screen.active');
  if (activeScreen) go(activeScreen.dataset.screen, false);
  loadLanguageCatalog();
  loadCountryCatalog();
