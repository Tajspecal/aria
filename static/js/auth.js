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
  const COUNTRIES = [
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
    learn: document.querySelector('#learn-lang')?.dataset.selectedLanguage || 'sgh',
    country: document.querySelector('#learn-lang')?.dataset.selectedCountry || 'TJ'
  };

  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  const I18N = window.AUTH_TRANSLATIONS;
  const t = k => (I18N[state.lang] && I18N[state.lang][k]) || I18N.en[k] || k;

  const countryName = c => {
    const e = COUNTRIES.find(x => x[0] === c);
    return e ? (e[1][state.lang] || e[1].en) : c;
  };

  function setErr(id, msg) {
    const el = $('#' + id);
    el.textContent = msg || '';
    el.hidden = !msg;
  }

  function applyText() {
    $$('[data-i]').forEach(el => el.textContent = t(el.dataset.i));
    $$('[data-i-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.iAria)));
    $$('[data-toggle]').forEach(b => {
      const inp = document.getElementById(b.dataset.toggle);
      b.textContent = inp.type === 'text' ? t('hide') : t('show');
    });
    $('#back').textContent = state.lang === 'fa' ? '→' : '←';

    const cs = $('#country');
    cs.innerHTML = COUNTRIES.map(([c]) => `<option value="${c}">${countryName(c)}</option>`).join('');
    cs.value = state.country;

    const ls = $('#learn-lang');
    if (!catalogLoaded) {
      ls.innerHTML = `<option value="">${t('languages_loading')}</option>`;
      ls.disabled = true;
      $('#learn-next').disabled = true;
    } else {
      ls.innerHTML = '';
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
      if (!LEARN.some(language => language.app_code === state.learn)) {
        state.learn = LEARN[0]?.app_code || '';
      }
      ls.value = state.learn;
    }
  }

  function setLang(l) {
    state.lang = l;
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'fa' ? 'rtl' : 'ltr';
    $$('.seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
    applyText();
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
      catalogLoaded = true;
      $('#learn-next').disabled = false;
      applyText();
    } catch (error) {
      console.error('Unable to load the language catalog.', error);
      setErr('learn-err', t('catalog_load_error'));
      catalogLoadError = true;
      select.disabled = true;
      $('#learn-next').disabled = true;
    }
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
    $('#topbar').hidden = !BACK[name];
    $('#back').dataset.target = BACK[name] || 'welcome';
    if (clearErrors) {
      ['l-err', 'r-err', 'f-err', 'learn-err'].forEach(id => setErr(id, ''));
      $('#f-ok').hidden = true;
    }
    if (catalogLoadError && name === 'learn') {
      setErr('learn-err', t('catalog_load_error'));
    }
    renderStepper(name);
    if (name !== 'loading') clearInterval(loadTimer);
    if (name === 'loading') runLoading();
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
    if (e.target.matches('#learn-lang')) state.learn = e.target.value;
    if (e.target.matches('#country')) state.country = e.target.value;
  });

  // Инициализация
  setLang('ru');
  const activeScreen = document.querySelector('.screen.active');
  if (activeScreen) go(activeScreen.dataset.screen, false);
  loadLanguageCatalog();
