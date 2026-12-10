    // 1. ТОЧНАЯ ВЕКТОРНАЯ SVG-ИКОНКА ARIA ПО ОБРАЗЦУ
    // 4 строго вписанных друг в друга ромба и квадрата (stroke-width="3.4") + векторная «A» и внутренняя светлая обводка
    const ARIA_ICON_SVG = `
      <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
        <defs>
          <linearGradient id="ariaBgGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#35BDF8"/>
            <stop offset="52%" stop-color="#5865F2"/>
            <stop offset="100%" stop-color="#7E42F5"/>
          </linearGradient>
        </defs>
        <!-- Скруглённый квадрат фона -->
        <rect width="120" height="120" rx="28" fill="url(#ariaBgGrad)"/>
        <!-- Тонкая полупрозрачная светлая внутренняя обводка по краю -->
        <rect x="2.2" y="2.2" width="115.6" height="115.6" rx="25.8" fill="none" stroke="#FFFFFF" stroke-opacity="0.34" stroke-width="4.4"/>
        <!-- Геометрическая композиция из 4 вписанных фигур -->
        <g fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">
          <!-- 1) Внешний ромб -->
          <polygon points="60,15 105,60 60,105 15,60"/>
          <!-- 2) Внешний прямой квадрат (углы на серединах сторон внешнего ромба) -->
          <rect x="37.5" y="37.5" width="45" height="45"/>
          <!-- 3) Внутренний ромб (вершины на серединах сторон внешнего квадрата) -->
          <polygon points="60,37.5 82.5,60 60,82.5 37.5,60"/>
          <!-- 4) Внутренний прямой квадрат (углы на серединах сторон внутреннего ромба) -->
          <rect x="48.75" y="48.75" width="22.5" height="22.5"/>
          <!-- 5) Центральная векторная буква «A» с округлыми концами -->
          <path d="M54.6 66.2 L59.7 53.8 L60.3 53.8 L65.4 66.2 M56.4 62.4 L63.6 62.4" stroke-width="3.2"/>
        </g>
      </svg>
    `;

    const ARIA_LOGO_URI = 'data:image/svg+xml;utf8,' + encodeURIComponent(ARIA_ICON_SVG.trim());
    document.getElementById('favicon-link').href = ARIA_LOGO_URI;

    function applyAriaLogos() {
      document.querySelectorAll('.aria-logo-img').forEach(img => {
        img.src = ARIA_LOGO_URI;
      });
    }

    // 2. ЛОКАЛИЗАЦИЯ ИНТЕРФЕЙСА (RU / TJ / EN / FA)
    const I18N = {
      ru: {
        tab_lessons: 'Уроки',
        tab_games: 'Игры',
        tab_dictionary: 'Словарь',
        tab_chats: 'Чаты',
        tab_profile: 'Профиль',
        search_ph: 'Поиск из 62 языков (sgh, yai, tgk, fas...)',
        active_course_label: 'Активный курс',
        stage_badge: 'Раздел готов к наполнению',
        stage_hint: 'Верхняя и нижняя панели работают. Содержимое этого раздела будет добавлено на следующем шаге.'
      },
      tg: {
        tab_lessons: 'Дарсҳо',
        tab_games: 'Бозиҳо',
        tab_dictionary: 'Луғат',
        tab_chats: 'Чатҳо',
        tab_profile: 'Профил',
        search_ph: 'Ҷустуҷӯ аз 62 забон (sgh, yai, tgk, fas...)',
        active_course_label: 'Курси фаъол',
        stage_badge: 'Бахш барои пур кардан омода аст',
        stage_hint: 'Панелҳои болоӣ ва поёнӣ фаъоланд. Муҳтавои ин бахш дар марҳилаи баъдӣ илова мешавад.'
      },
      en: {
        tab_lessons: 'Lessons',
        tab_games: 'Games',
        tab_dictionary: 'Dictionary',
        tab_chats: 'Chats',
        tab_profile: 'Profile',
        search_ph: 'Search 62 languages (sgh, yai, tgk, fas...)',
        active_course_label: 'Active course',
        stage_badge: 'Section shell ready',
        stage_hint: 'Top and bottom bars are active. Content for this section will be built in the next step.'
      },
      fa: {
        tab_lessons: 'درس‌ها',
        tab_games: 'بازی‌ها',
        tab_dictionary: 'لغت‌نامه',
        tab_chats: 'گفتگوها',
        tab_profile: 'پروفایل',
        search_ph: 'جستجو در ۶۲ زبان (sgh, yai, tgk, fas...)',
        active_course_label: 'دوره فعال',
        stage_badge: 'بخش آماده تکمیل است',
        stage_hint: 'نوارهای بالا و پایین فعال هستند. محتوای این بخش در مرحله بعدی اضافه می‌شود.'
      }
    };

    // 3. КАТАЛОГ 62 ИРАНСКИХ ЯЗЫКОВ
    const IRANIAN_62 = [
      { iso: 'sgh', native: 'Хуғнӯн зив', name: { ru: 'Шугнанский', tg: 'Шуғнонӣ', en: 'Shughni', fa: 'شغنانی' } },
      { iso: 'tgk', native: 'Тоҷикӣ', name: { ru: 'Таджикский', tg: 'Тоҷикӣ', en: 'Tajik', fa: 'تاجیکی' } },
      { iso: 'yai', native: 'Яғнобӣ зивок', name: { ru: 'Ягнобский', tg: 'Яғнобӣ', en: 'Yaghnobi', fa: 'یغنابی' } },
      { iso: 'fas', native: 'فارسی', name: { ru: 'Персидский', tg: 'Форсӣ', en: 'Persian', fa: 'فارسی' } },
      { iso: 'bal', native: 'بلوچی', name: { ru: 'Белуджский', tg: 'Балучӣ', en: 'Balochi', fa: 'بلوچی' } },
      { iso: 'wbl', native: 'Х̌иквор', name: { ru: 'Ваханский', tg: 'Вахонӣ', en: 'Wakhi', fa: 'وخی' } },
      { iso: 'rut', native: 'Рих̌ӯн зив', name: { ru: 'Рушанский', tg: 'Рӯшонӣ', en: 'Rushani', fa: 'روشانی' } },
      { iso: 'srh', native: 'Сариқули', name: { ru: 'Сарыкольский', tg: 'Сарикӯлӣ', en: 'Sarikoli', fa: 'سریکلی' } },
      { iso: 'yah', native: 'Йӯздомй', name: { ru: 'Язгулямский', tg: 'Язгуломӣ', en: 'Yazghulami', fa: 'یزغلامی' } },
      { iso: 'isk', native: 'Шкошми', name: { ru: 'Ишкашимский', tg: 'Ишкошимӣ', en: 'Ishkashimi', fa: 'اشکاشمی' } },
      { iso: 'mnj', native: 'منجانی', name: { ru: 'Мунджанский', tg: 'Мунҷонӣ', en: 'Munji', fa: 'منجانی' } },
      { iso: 'pus', native: 'پښتو', name: { ru: 'Пушту', tg: 'Пашту', en: 'Pashto', fa: 'پشتو' } },
      { iso: 'oss', native: 'Ирон æвзаг', name: { ru: 'Осетинский', tg: 'Осетинӣ', en: 'Ossetian', fa: 'آسی' } },
      { iso: 'kmr', native: 'Kurmancî', name: { ru: 'Курдский (Курманджи)', tg: 'Курдӣ', en: 'Kurdish (Kurmanji)', fa: 'کردی کرمانجی' } },
      { iso: 'ckb', native: 'سۆرانی', name: { ru: 'Курдский (Сорани)', tg: 'Соранӣ', en: 'Kurdish (Sorani)', fa: 'کردی سورانی' } },
      { iso: 'tly', native: 'Tolışi', name: { ru: 'Талышский', tg: 'Толишӣ', en: 'Talysh', fa: 'تالشی' } },
      { iso: 'glk', native: 'گیلکی', name: { ru: 'Гилянский', tg: 'Гилакӣ', en: 'Gilaki', fa: 'گیلکی' } },
      { iso: 'mzn', native: 'مازرونی', name: { ru: 'Мазандеранский', tg: 'Мозандаронӣ', en: 'Mazanderani', fa: 'مازندرانی' } },
      { iso: 'zza', native: 'Zazaki', name: { ru: 'Зазаки', tg: 'Зазакӣ', en: 'Zazaki', fa: 'زازاکی' } },
      { iso: 'prs', native: 'دری', name: { ru: 'Дари', tg: 'Дарӣ', en: 'Dari', fa: 'دری' } },
      { iso: 'ydg', native: 'ییدغا', name: { ru: 'Йидга', tg: 'Йидға', en: 'Yidgha', fa: 'یدغه' } },
      { iso: 'oru', native: 'اورمڑی', name: { ru: 'Ормури', tg: 'Ормурӣ', en: 'Ormuri', fa: 'ارموری' } },
      { iso: 'prc', native: 'پراچی', name: { ru: 'Парачи', tg: 'Парачӣ', en: 'Parachi', fa: 'پراچی' } },
      { iso: 'brt', native: 'Бартанги', name: { ru: 'Бартангский', tg: 'Бартангӣ', en: 'Bartangi', fa: 'برتنگی' } },
      { iso: 'khf', native: 'Хуфи', name: { ru: 'Хуфский', tg: 'Хуфӣ', en: 'Khufi', fa: 'خوفی' } },
      { iso: 'oro', native: 'Рошорви', name: { ru: 'Орошорский', tg: 'Орошорӣ', en: 'Oroshori', fa: 'روشوروی' } },
      { iso: 'sgl', native: 'سنگلیچی', name: { ru: 'Сангличский', tg: 'Сангличӣ', en: 'Sanglechi', fa: 'سنگلیچی' } },
      { iso: 'zeb', native: 'زیباکی', name: { ru: 'Зебакский', tg: 'Зебокӣ', en: 'Zebaki', fa: 'زیباکی' } },
      { iso: 'bgn', native: 'بلوچی رخشانی', name: { ru: 'Западнобелуджский', tg: 'Балучии ғарбӣ', en: 'Western Balochi', fa: 'بلوچی غربی' } },
      { iso: 'bcc', native: 'بلوچی مکرانی', name: { ru: 'Южнобелуджский', tg: 'Балучии ҷанубӣ', en: 'Southern Balochi', fa: 'بلوچی مکرانی' } },
      { iso: 'bgp', native: 'بلوچی سلیمانی', name: { ru: 'Восточнобелуджский', tg: 'Балучии шарқӣ', en: 'Eastern Balochi', fa: 'بلوچی شرقی' } },
      { iso: 'bsh', native: 'بشکردی', name: { ru: 'Башкарди', tg: 'Башкардӣ', en: 'Bashkardi', fa: 'بشکردی' } },
      { iso: 'kdz', native: 'کومزاری', name: { ru: 'Кумзари', tg: 'Кумзарӣ', en: 'Kumzari', fa: 'کمزاری' } },
      { iso: 'lri', native: 'لری', name: { ru: 'Севернолурский', tg: 'Лурии шимолӣ', en: 'Northern Luri', fa: 'لری شمالی' } },
      { iso: 'bqi', native: 'بختیاری', name: { ru: 'Бахтиарский', tg: 'Бахтиёрӣ', en: 'Bakhtiari', fa: 'بختیاری' } },
      { iso: 'luz', native: 'لری جنوبی', name: { ru: 'Южнолурский', tg: 'Лурии ҷанубӣ', en: 'Southern Luri', fa: 'لری جنوبی' } },
      { iso: 'sdh', native: 'کوردی خوارگ', name: { ru: 'Южнокурдский', tg: 'Курдии ҷанубӣ', en: 'Southern Kurdish', fa: 'کردی جنوبی' } },
      { iso: 'hac', native: 'هەورامی', name: { ru: 'Горани (Хаврами)', tg: 'Ҳаврамӣ', en: 'Gorani (Hawrami)', fa: 'هورامی' } },
      { iso: 'lki', native: 'لەکی', name: { ru: 'Лаки', tg: 'Лакӣ', en: 'Laki', fa: 'لکی' } },
      { iso: 'smy', native: 'سمنانی', name: { ru: 'Семнанский', tg: 'Семнонӣ', en: 'Semnani', fa: 'سمنانی' } },
      { iso: 'sgr', native: 'سنگسری', name: { ru: 'Сангсарский', tg: 'Сангсарӣ', en: 'Sangisari', fa: 'سنگسری' } },
      { iso: 'lsa', native: 'لاسگردی', name: { ru: 'Ласгерди', tg: 'Лосгирдӣ', en: 'Lasgerdi', fa: 'لاسگردی' } },
      { iso: 'soj', native: 'سوهی', name: { ru: 'Сои', tg: 'Соӣ', en: 'Soi', fa: 'سوهی' } },
      { iso: 'ntj', native: 'نطنزی', name: { ru: 'Натанзи', tg: 'Натанзӣ', en: 'Natanzi', fa: 'نطنزی' } },
      { iso: 'nyq', native: 'نایینی', name: { ru: 'Найини', tg: 'Ноинӣ', en: 'Nayini', fa: 'نایینی' } },
      { iso: 'kfm', native: 'خوانساری', name: { ru: 'Хунсари', tg: 'Хонсорӣ', en: 'Khunsari', fa: 'خوانساری' } },
      { iso: 'gzi', native: 'گزی', name: { ru: 'Гази', tg: 'Газӣ', en: 'Gazi', fa: 'گزی' } },
      { iso: 'vaf', native: 'وفسی', name: { ru: 'Вафси', tg: 'Вафсӣ', en: 'Vafsi', fa: 'وفسی' } },
      { iso: 'ats', native: 'آشتیانی', name: { ru: 'Аштиани', tg: 'Оштиёнӣ', en: 'Ashtiani', fa: 'آشتیانی' } },
      { iso: 'tks', native: 'تاکستانی', name: { ru: 'Такестани', tg: 'Токистонӣ', en: 'Takestani', fa: 'تاکستانی' } },
      { iso: 'rdb', native: 'رودباری', name: { ru: 'Рудбари', tg: 'Рӯдборӣ', en: 'Rudbari', fa: 'رودباری' } },
      { iso: 'goz', native: 'گوزرخانی', name: { ru: 'Гозархани', tg: 'Гузархонӣ', en: 'Gozarkhani', fa: 'گوزرخانی' } },
      { iso: 'ttt', native: 'Zuhun Tati', name: { ru: 'Татский', tg: 'Тотӣ', en: 'Tat', fa: 'تاتی' } },
      { iso: 'jpr', native: 'Бухорӣ', name: { ru: 'Еврейско-таджикский (бухори)', tg: 'Бухорӣ', en: 'Bukhori', fa: 'بخاری' } },
      { iso: 'haz', native: 'هزارگی', name: { ru: 'Хазараги', tg: 'Ҳазорагӣ', en: 'Hazaragi', fa: 'هزارگی' } },
      { iso: 'aiq', native: 'ایماقی', name: { ru: 'Аймакский', tg: 'Аймоқӣ', en: 'Aimaq', fa: 'ایماقی' } },
      { iso: 'phv', native: 'پهلوانی', name: { ru: 'Пехлеванийский', tg: 'Паҳлавонӣ', en: 'Pahlavani', fa: 'پهلوانی' } },
      { iso: 'deh', native: 'دهواری', name: { ru: 'Дехвари', tg: 'Деҳворӣ', en: 'Dehwari', fa: 'دهواری' } },
      { iso: 'lrl', native: 'اچمی', name: { ru: 'Ачоми (Ларестани)', tg: 'Лористонӣ', en: 'Achomi (Larestani)', fa: 'اچمی' } },
      { iso: 'fay', native: 'فارسی محلی', name: { ru: 'Юго-западный фарс', tg: 'Форсии ҷанубӣ', en: 'Southwestern Fars', fa: 'فارسی محلی' } },
      { iso: 'pbt', native: 'کندهاری پښتو', name: { ru: 'Южный пушту', tg: 'Паштуи ҷанубӣ', en: 'Southern Pashto', fa: 'پشتو جنوبی' } },
      { iso: 'wne', native: 'ونيڅي', name: { ru: 'Ванеци', tg: 'Ванетсӣ', en: 'Waneci', fa: 'ونتسی' } }
    ];

    const state = {
      uiLang: 'ru',
      activeTab: 'dictionary',
      activeCourseIso: document.body.dataset.activeCourse || 'sgh',
      drawerOpen: false,
      searchQuery: '',
      streak: 12,
      xp: 1240
    };

    const t = k => (I18N[state.uiLang] && I18N[state.uiLang][k]) || I18N.ru[k] || k;
    const getCourse = iso => IRANIAN_62.find(l => l.iso === iso) || IRANIAN_62[0];

    function renderCourseList() {
      const listEl = document.getElementById('course-list');
      const q = state.searchQuery.trim().toLowerCase();
      const filtered = IRANIAN_62.filter(l => {
        if (!q) return true;
        return (
          l.iso.includes(q) ||
          l.native.toLowerCase().includes(q) ||
          l.name.ru.toLowerCase().includes(q) ||
          l.name.tg.toLowerCase().includes(q) ||
          l.name.en.toLowerCase().includes(q) ||
          l.name.fa.toLowerCase().includes(q)
        );
      });

      listEl.innerHTML = filtered.map(l => {
        const isCurrent = l.iso === state.activeCourseIso;
        return `
          <button type="button" class="course-item ${isCurrent ? 'active' : ''}" data-pick-course="${l.iso}">
            <div class="course-item-main">
              <span class="course-iso">${l.iso}</span>
              <div>
                <div class="course-item-title">${l.name[state.uiLang]}</div>
                <div class="course-item-sub">${l.native}</div>
              </div>
            </div>
            ${isCurrent ? '<span style="color:#5865F2;font-weight:800;font-size:13px">✓</span>' : ''}
          </button>
        `;
      }).join('');
    }

    function renderStage() {
      const course = getCourse(state.activeCourseIso);
      const tabTitleKey = 'tab_' + state.activeTab;
      const mainStage = document.getElementById('main-stage');

      mainStage.innerHTML = `
        <section class="stage-card">
          <img class="stage-emblem aria-logo-img" alt="Aria">
          <span class="stage-pill">${t('stage_badge')}</span>
          <h1 class="stage-title">${t(tabTitleKey)}</h1>

          <div class="stage-course-box">
            <span style="color:var(--ink-2);font-weight:700">${t('active_course_label')}:</span>
            <span style="font-weight:800;color:var(--ink)">${course.name[state.uiLang]} (${course.iso})</span>
          </div>

          <p class="stage-hint">${t('stage_hint')}</p>
        </section>
      `;
      applyAriaLogos();
    }

    function renderAll() {
      // Язык интерфейса и направление текста
      document.documentElement.lang = state.uiLang;
      document.documentElement.dir = state.uiLang === 'fa' ? 'rtl' : 'ltr';

      document.querySelectorAll('.lang-seg button').forEach(btn => {
        btn.setAttribute('aria-pressed', String(btn.dataset.lang === state.uiLang));
      });

      document.querySelectorAll('[data-i]').forEach(el => {
        el.textContent = t(el.dataset.i);
      });

      // Верхняя панель: активный курс
      const course = getCourse(state.activeCourseIso);
      document.getElementById('active-course-iso').textContent = course.iso;
      document.getElementById('active-course-name').textContent = course.name[state.uiLang];
      document.getElementById('course-search').placeholder = t('search_ph');

      const drawer = document.getElementById('course-drawer');
      const toggleBtn = document.getElementById('course-toggle');
      drawer.hidden = !state.drawerOpen;
      toggleBtn.setAttribute('aria-expanded', String(state.drawerOpen));
      if (state.drawerOpen) renderCourseList();

      // Нижняя панель: активная вкладка
      document.querySelectorAll('.bnav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
      });

      // Центральная карточка-заглушка
      renderStage();
    }

    // События интерфейса
    document.addEventListener('click', e => {
      const langBtn = e.target.closest('.lang-seg button');
      if (langBtn) {
        state.uiLang = langBtn.dataset.lang;
        renderAll();
        return;
      }

      const toggleCourse = e.target.closest('#course-toggle');
      if (toggleCourse) {
        state.drawerOpen = !state.drawerOpen;
        renderAll();
        if (state.drawerOpen) document.getElementById('course-search').focus();
        return;
      }

      const pickCourse = e.target.closest('[data-pick-course]');
      if (pickCourse) {
        state.activeCourseIso = pickCourse.dataset.pickCourse;
        state.drawerOpen = false;
        state.searchQuery = '';
        document.getElementById('course-search').value = '';
        renderAll();
        return;
      }

      const tabBtn = e.target.closest('.bnav-btn');
      if (tabBtn) {
        state.activeTab = tabBtn.dataset.tab;
        state.drawerOpen = false;
        renderAll();
        return;
      }

      if (state.drawerOpen && !e.target.closest('#course-drawer')) {
        state.drawerOpen = false;
        renderAll();
      }
    });

    document.getElementById('course-search').addEventListener('input', e => {
      state.searchQuery = e.target.value;
      renderCourseList();
    });

    // Первый рендер
    renderAll();
