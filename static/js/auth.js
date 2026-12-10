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

  // 2. Официальная SVG-иконка Google
  // 3. Локализация интерфейса (RU, TJ, EN, FA)
  const I18N = {
    ru: {
      lang_label: 'Язык интерфейса', or_word: 'или',
      load_title: 'Готовим переход в Aria',
      load_msgs: ['Настраиваем профиль', 'Подбираем материалы', 'Переход в приложение...'],
      load_login_title: 'Выполняем вход',
      load_login_msgs: ['Проверяем данные', 'Загружаем ваш курс', 'Переход в приложение...'],
      step_reg: 'Регистрация', step_lang: 'Язык', step_done: 'Готово',
      next_btn: 'Далее',
      login: 'Войти', register: 'Регистрация', forgot: 'Забыли пароль?',
      login_title: 'Войти', login_id: 'Логин или Email', password: 'Пароль', show: 'Показать', hide: 'Скрыть',
      register_title: 'Регистрация', username: 'Юзернейм', email: 'Эмайл', password_repeat: 'Пароль ещё раз',
      forgot_title: 'Восстановление пароля', send_link: 'Отправить ссылку',
      sent_msg: 'Если аккаунт есть, письмо уже в пути.',
      learn_title: 'Какой язык хотите изучать?', learn_lang: 'Язык', country: 'Ваша страна', err_pick: 'Выберите язык, который хотите изучать',
      handoff_badge: '✓ Загрузка завершена',
      handoff_desc: 'Профиль готов. Далее выполняется переход во внешнее приложение (' + APP_URL + ') с параметрами:',
      restart_btn: 'Вернуться в начало',
      err_required: 'Заполните это поле', err_username: 'Юзернейм: от 3 символов, буквы, цифры и _',
      err_email: 'Проверьте адрес почты', err_short: 'Пароль — минимум 6 символов', err_match: 'Пароли не совпадают'
    },
    tg: {
      lang_label: 'Забони интерфейс', or_word: 'ё',
      load_title: 'Гузариш ба Aria омода мешавад',
      load_msgs: ['Профилро танзим мекунем', 'Маводҳоро интихоб мекунем', 'Гузариш ба барнома...'],
      load_login_title: 'Воридшавӣ ба барнома',
      load_login_msgs: ['Маълумотро месанҷем', 'Курси шумо бор мешавад', 'Гузариш ба барнома...'],
      step_reg: 'Бақайдгирӣ', step_lang: 'Забон', step_done: 'Тайёр',
      next_btn: 'Идома',
      login: 'Ворид шудан', register: 'Бақайдгирӣ', forgot: 'Паролро фаромӯш кардед?',
      login_title: 'Ворид шудан', login_id: 'Ном ё Почта', password: 'Парол', show: 'Нишон', hide: 'Пинҳон',
      register_title: 'Бақайдгирӣ', username: 'Юзернейм', email: 'Почта', password_repeat: 'Парол боз',
      forgot_title: 'Барқарорсозии парол', send_link: 'Пайванд фиристодан',
      sent_msg: 'Агар ҳисоб мавҷуд бошад, мактуб фиристода шуд.',
      learn_title: 'Кадом забонро меомӯзед?', learn_lang: 'Забон', country: 'Кишвари шумо', err_pick: 'Забонеро интихоб кунед, ки мехоҳед омӯзед',
      handoff_badge: '✓ Боргузорӣ анҷом ёфт',
      handoff_desc: 'Профил тайёр аст. Минбаъд гузариш ба барномаи асосӣ (' + APP_URL + ') иҷро мешавад:',
      restart_btn: 'Бозгашт ба аввал',
      err_required: 'Ин майдонро пур кунед', err_username: 'Юзернейм: аз 3 аломат, ҳарф, рақам ва _',
      err_email: 'Суроғаи почтаро санҷед', err_short: 'Парол на кам аз 6 аломат бошад', err_match: 'Паролҳо мувофиқ нестанд'
    },
    en: {
      lang_label: 'Interface language', or_word: 'or',
      load_title: 'Preparing Aria workspace',
      load_msgs: ['Setting up your profile', 'Selecting materials', 'Redirecting to app...'],
      load_login_title: 'Signing you in',
      load_login_msgs: ['Verifying credentials', 'Loading your course', 'Redirecting to app...'],
      step_reg: 'Sign up', step_lang: 'Language', step_done: 'Done',
      next_btn: 'Next',
      login: 'Log in', register: 'Sign up', forgot: 'Forgot password?',
      login_title: 'Log in', login_id: 'Username or Email', password: 'Password', show: 'Show', hide: 'Hide',
      register_title: 'Sign up', username: 'Username', email: 'Email', password_repeat: 'Repeat password',
      forgot_title: 'Reset password', send_link: 'Send link',
      sent_msg: 'If an account exists, the email is on its way.',
      learn_title: 'Which language do you want to learn?', learn_lang: 'Language', country: 'Your country', err_pick: 'Choose the language you want to learn',
      handoff_badge: '✓ Loading complete',
      handoff_desc: 'Profile is ready. Handing off to the main application (' + APP_URL + ') with payload:',
      restart_btn: 'Back to start',
      err_required: 'Please fill in this field', err_username: 'Username: at least 3 characters, letters, numbers or _',
      err_email: 'Please check the email address', err_short: 'Password must be at least 6 characters', err_match: 'Passwords do not match'
    },
    fa: {
      lang_label: 'زبان رابط کاربری', or_word: 'یا',
      load_title: 'آماده‌سازی ورود به Aria',
      load_msgs: ['تنظیم پروفایل شما', 'انتخاب محتوای آموزشی', 'در حال انتقال به برنامه...'],
      load_login_title: 'در حال ورود',
      load_login_msgs: ['بررسی اطلاعات', 'بارگذاری دوره شما', 'در حال انتقال به برنامه...'],
      step_reg: 'ثبت‌نام', step_lang: 'زبان', step_done: 'آماده',
      next_btn: 'ادامه',
      login: 'ورود', register: 'ثبت‌نام', forgot: 'گذرواژه را فراموش کرده‌اید؟',
      login_title: 'ورود', login_id: 'نام کاربری یا ایمیل', password: 'گذرواژه', show: 'نمایش', hide: 'پنهان',
      register_title: 'ثبت‌نام', username: 'نام کاربری', email: 'ایمیل', password_repeat: 'تکرار گذرواژه',
      forgot_title: 'بازیابی گذرواژه', send_link: 'ارسال پیوند',
      sent_msg: 'اگر حسابی با این ایمیل وجود داشته باشد، نامه ارسال شد.',
      learn_title: 'کدام زبان را یاد می‌گیرید؟', learn_lang: 'زبان', country: 'کشور شما', err_pick: 'زبانی را که می‌خواهید یاد بگیرید انتخاب کنید',
      handoff_badge: '✓ بارگذاری تکمیل شد',
      handoff_desc: 'پروفایل آماده است. انتقال به برنامه اصلی (' + APP_URL + ') با اطلاعات زیر انجام می‌شود:',
      restart_btn: 'بازگشت به ابتدا',
      err_required: 'لطفاً این فیلد را پر کنید', err_username: 'نام کاربری: حداقل ۳ نویسه، حروف، عدد و _',
      err_email: 'ایمیل را بررسی کنید', err_short: 'گذرواژه حداقل ۶ نویسه باشد', err_match: 'گذرواژه‌ها یکسان نیستند'
    }
  };

  // 4. Целевые памирские и иранские языки
  const LEARN = [
    { code: 'sgh',  name: 'Xuɣ̌nůnī (Хуғнӯнӣ)', tag: 'Шугнанский', enTag: 'Shughni' },
    { code: 'yai',  name: 'Yaγnobī (Яғнобӣ)',  tag: 'Ягнобский',   enTag: 'Yaghnobi' },
    { code: 'tg',   name: 'Тоҷикӣ',            tag: 'Таджикский',  enTag: 'Tajik' },
    { code: 'fa',   name: 'فارسی',             tag: 'Персидский',  enTag: 'Persian' },
    { code: 'rush', name: 'Rux̌ōnī (Рухшонӣ)',  tag: 'Рушанский',   enTag: 'Rushani' },
    { code: 'wbl',  name: 'X̌ikwor (Х̌иквор)',   tag: 'Ваханский',   enTag: 'Wakhi' }
  ];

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

  const state = {
    lang: 'ru',
    screen: 'welcome',
    flow: 'register', // 'register' или 'login'
    username: '',
    email: '',
    learn: 'sgh',
    country: 'TJ'
  };

  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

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
    ls.innerHTML = LEARN.map(l => `<option value="${l.code}">${l.name} — ${state.lang === 'en' ? l.enTag : l.tag}</option>`).join('');
    ls.value = state.learn;
  }

  function setLang(l) {
    state.lang = l;
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'fa' ? 'rtl' : 'ltr';
    $$('.seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
    applyText();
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
        $('#handoff-desc').textContent = t('handoff_desc');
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

  // Инициализация
  setLang('ru');
  const activeScreen = document.querySelector('.screen.active');
  if (activeScreen) go(activeScreen.dataset.screen, false);
