export function initializeDictionaryPage() {
    const controller = new AbortController();
    // =========================================================================
    // 1. EXACT VECTOR SVG ARIA LOGO (4 NESTED GEOMETRIC OUTLINES + CENTRAL 'A')
    // =========================================================================
    const ARIA_ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">' +
      '<defs><linearGradient id="ariaBgGrad" x1="0%" y1="0%" x2="0%" y2="100%">' +
      '<stop offset="0%" stop-color="#35BDF8"/><stop offset="52%" stop-color="#5865F2"/><stop offset="100%" stop-color="#7E42F5"/>' +
      '</linearGradient></defs>' +
      '<rect width="120" height="120" rx="28" fill="url(#ariaBgGrad)"/>' +
      '<rect x="2.2" y="2.2" width="115.6" height="115.6" rx="25.8" fill="none" stroke="#FFFFFF" stroke-opacity="0.34" stroke-width="4.4"/>' +
      '<g fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">' +
      '<polygon points="60,15 105,60 60,105 15,60"/>' +
      '<rect x="37.5" y="37.5" width="45" height="45"/>' +
      '<polygon points="60,37.5 82.5,60 60,82.5 37.5,60"/>' +
      '<rect x="48.75" y="48.75" width="22.5" height="22.5"/>' +
      '<path d="M54.6 66.2 L59.7 53.8 L60.3 53.8 L65.4 66.2 M56.4 62.4 L63.6 62.4" stroke-width="3.2"/>' +
      '</g></svg>';

    const ARIA_LOGO_URI = 'data:image/svg+xml;utf8,' + encodeURIComponent(ARIA_ICON_SVG);
    const faviconLink = document.getElementById('favicon-link');
    if (faviconLink) faviconLink.href = ARIA_LOGO_URI;

    function applyAriaLogos() {
      document.querySelectorAll('.aria-logo-img').forEach(function (img) {
        img.src = ARIA_LOGO_URI;
      });
    }

    function escapeHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    // =========================================================================
    // 2. INTERFACE LOCALIZATION (RU / TJ / EN / FA)
    // =========================================================================
    const I18N = {
      ru: {
        ui_lang_name: 'Русский', ui_lang_code: 'RU',
        tab_lessons: 'Уроки', tab_dictionary: 'Словарь', tab_chats: 'Чаты', tab_profile: 'Профиль',
        search_62_ph: 'Поиск из 62 языков (sgh, yai, tj, fas...)',
        dict_heading: 'Словарь и когнаты', dict_subheading: 'Сравнение родственных иранских языков',
        dict_language_label: 'Язык словаря',
        btn_add_word: '+ Слово', btn_review_words: 'Проверка', search_target_ph: 'Поиск на языке', search_ui_ph: 'Поиск на русском…',
        dict_back_to_dictionary: '← К словарю',
        search_help_button: 'Подсказка по поиску', search_help_title: 'Поиск по части слова',
        search_help_direction: 'Операции применяются к языку, выбранному переключателем направления.',
        search_help_prefix: 'Слова, которые начинаются с A',
        search_help_suffix: 'Слова, которые заканчиваются на A',
        search_help_contains: 'Слова, в которых есть abe',
        search_help_plain: 'Без знаков — обычный поиск по части слова',
        review_title: 'Проверка новых слов', review_empty: 'Пока нет слов на проверке.',
        review_loading: 'Загружаем слова…', review_correct: 'Верно', review_incorrect: 'Неверно',
        review_your_submission: 'Это ваше слово — голосовать нельзя.', review_voted: 'Ваш голос учтён.',
        review_author: 'Автор', review_edit: 'Редактировать', review_save: 'Сохранить', review_cancel: 'Отмена',
        review_anonymous: 'Анонимный автор', review_show_my_author: 'Разрешить показ моего имени',
        review_hide_my_author: 'Скрыть имя во всех моих предложениях',
        review_word_label: 'Слово', review_word_alt_label: 'Кириллица', review_translation_label: 'Перевод',
        review_edit_locked: 'Редактирование недоступно после начала голосования.',
        review_error: 'Не удалось выполнить действие. Попробуйте ещё раз.',
        word_submitted: 'Слово отправлено на проверку. После голосования решение примет администратор.',
        sub_all: 'Все слова', sub_likes: 'Мои лайки', sub_mydicts: 'Мои словари',
        cat_all: 'Все', cat_basic: 'Базовые', cat_family: 'Семья', cat_nature: 'Природа', cat_food: 'Еда', cat_home: 'Дом', cat_verbs: 'Глаголы',
        pos_noun: 'существительное', pos_pron: 'местоимение', pos_verb: 'глагол', pos_phrase: 'фраза',
        pos_adjective: 'прилагательное', pos_adverb: 'наречие', pos_numeral: 'числительное', pos_conjunction: 'союз',
        btn_cognates: 'Когнаты', cog_panel_title: 'Показывать когнаты на языках:', cog_select_all: 'Все', cog_clear_all: 'Сбросить',
        found_words: 'Найдено слов', active_dir_hint: 'Сменить направление поиска',
        like_label: 'Нравится', more_actions: 'Действия со словом',
        act_save_dict: 'Добавить в мой словарь', act_save_dict_sub: 'Сохранить в личную подборку для изучения',
        act_remove_dict: 'Убрать из этого словаря', act_remove_dict_sub: 'Удалить слово из текущей подборки',
        act_report: 'Пожаловаться на слово', act_report_sub: 'Сообщить об ошибке в слове или переводе',
        save_dict_title: 'Сохранить в мой словарь', new_dict_ph: 'Название нового словаря (напр. Базовые фразы)…',
        create_btn: 'Создать', words_unit: 'слов', back_btn: '← Все словари',
        saved_to_dict: 'Сохранено в словарь', removed_from_dict: 'Убрано из словаря', dict_created: 'Словарь создан ✓',
        empty_likes: 'Вы ещё не поставили лайк ни одному слову. Нажмите ♥ на понравившейся карточке!',
        empty_custom_dict: 'В этом словаре пока пусто. Нажмите «⋮» на любом слове, чтобы добавить его сюда.',
        report_title: 'Пожаловаться на слово', report_sub: 'Укажите причину, чтобы модераторы исправили карточку',
        rep_r1: 'Неверный перевод', rep_r2: 'Ошибка в слове / транскрипции', rep_r3: 'Дубликат', rep_r4: 'Другое',
        rep_comment_ph: 'Уточните, что именно нужно исправить (необязательно)…',
        rep_send: 'Отправить жалобу', rep_sent_toast: 'Спасибо! Жалоба отправлена ✓',
        empty_list: 'Слова не найдены. Попробуйте изменить запрос, направление поиска или категорию.',
        modal_title: 'Добавить слово',
        lbl_lat: 'Слово (латиница) *', ph_lat: 'Например: x̌ac',
        lbl_cyr: 'Слово (кириллица)', ph_cyr: 'Необязательно: хац',
        lbl_tr: 'Перевод (Русский) *', ph_tr: 'Перевод на русский язык…',
        add_word_note: 'Часть речи, транскрипцию и когнаты мы определим автоматически.',
        btn_submit: 'Добавить в словарь', toast_added: 'Слово добавлено с меткой «New» ✓', toast_req: 'Заполните слово на латинице и перевод',
        placeholder_badge: 'Раздел в разработке', placeholder_hint: 'Сейчас мы фокусируемся на разделе «Словарь и когнаты». Переключитесь на вкладку «Словарь» внизу.'
      },
      tg: {
        ui_lang_name: 'Тоҷикӣ', ui_lang_code: 'TJ',
        tab_lessons: 'Дарсҳо', tab_dictionary: 'Луғат', tab_chats: 'Чатҳо', tab_profile: 'Профил',
        search_62_ph: 'Ҷустуҷӯ аз 62 забон (sgh, yai, tj, fas...)',
        dict_heading: 'Луғат ва когнатҳо', dict_subheading: 'Муқоисаи забонҳои ҳамрешаи эронӣ',
        dict_language_label: 'Забони луғат',
        btn_add_word: '+ Вожа', btn_review_words: 'Санҷиш', search_target_ph: 'Ҷустуҷӯ бо забони', search_ui_ph: 'Ҷустуҷӯ бо тоҷикӣ…',
        dict_back_to_dictionary: '← Ба луғат',
        search_help_button: 'Роҳнамои ҷустуҷӯ', search_help_title: 'Ҷустуҷӯ аз рӯи қисми вожа',
        search_help_direction: 'Ҷустуҷӯ аз рӯи забоне анҷом мешавад, ки бо тугмаи самт интихоб шудааст.',
        search_help_prefix: 'Вожаҳо бо ҳарфи A оғоз мешаванд',
        search_help_suffix: 'Вожаҳо бо ҳарфи A анҷом меёбанд',
        search_help_contains: 'Вожаҳо дорои abe мебошанд',
        search_help_plain: 'Бе аломат — ҷустуҷӯи оддӣ аз рӯи қисми вожа',
        review_title: 'Санҷиши вожаҳои нав', review_empty: 'Ҳоло вожаи интизори санҷиш нест.',
        review_loading: 'Вожаҳо бор шуда истодаанд…', review_correct: 'Дуруст', review_incorrect: 'Нодуруст',
        review_your_submission: 'Ин вожаи шумост — овоз дода наметавонед.', review_voted: 'Овози шумо қабул шуд.',
        review_author: 'Муаллиф', review_edit: 'Таҳрир кардан', review_save: 'Нигоҳ доштан', review_cancel: 'Бекор кардан',
        review_anonymous: 'Муаллифи беном', review_show_my_author: 'Иҷозати нишон додани номи ман',
        review_hide_my_author: 'Пинҳон кардани ном дар ҳамаи пешниҳодҳои ман',
        review_word_label: 'Вожа', review_word_alt_label: 'Кириллӣ', review_translation_label: 'Тарҷума',
        review_edit_locked: 'Пас аз оғози овоздиҳӣ таҳрир кардан мумкин нест.',
        review_error: 'Амалиёт иҷро нашуд. Бори дигар кӯшиш кунед.',
        word_submitted: 'Вожа барои санҷиш фиристода шуд. Баъд аз овоздиҳӣ маъмур қарор қабул мекунад.',
        sub_all: 'Ҳама вожаҳо', sub_likes: 'Мои лайки', sub_mydicts: 'Луғатҳоям',
        cat_all: 'Ҳама', cat_basic: 'Асосӣ', cat_family: 'Оила', cat_nature: 'Табиат', cat_food: 'Хӯрок', cat_home: 'Хона', cat_verbs: 'Феълҳо',
        pos_noun: 'исм', pos_pron: 'ҷонишин', pos_verb: 'феъл', pos_phrase: 'ибора',
        pos_adjective: 'сифат', pos_adverb: 'зарф', pos_numeral: 'шумора', pos_conjunction: 'пайвандак',
        btn_cognates: 'Когнатҳо', cog_panel_title: 'Нишон додани когнатҳо бо забонҳои:', cog_select_all: 'Ҳама', cog_clear_all: 'Тоза кардан',
        found_words: 'Вожаҳо ёфт шуд', active_dir_hint: 'Иваз кардани самти ҷустуҷӯ',
        like_label: 'Писанд', more_actions: 'Амалҳо бо вожа',
        act_save_dict: 'Ба луғати худ илова кардан', act_save_dict_sub: 'Нигоҳ доштан дар рӯйхати шахсӣ',
        act_remove_dict: 'Аз ин луғат гирифтан', act_remove_dict_sub: 'Хориҷ кардан аз рӯйхати ҷорӣ',
        act_report: 'Шикоят кардан', act_report_sub: 'Хабар додан дар бораи хатои вожа ё тарҷума',
        save_dict_title: 'Ба луғати худ илова кунед', new_dict_ph: 'Номи луғати нав (мас. Барои муошират)…',
        create_btn: 'Сохтан', words_unit: 'вожа', back_btn: '← Ҳама луғатҳо',
        saved_to_dict: 'Ба луғат илова шуд', removed_from_dict: 'Аз луғат гирифта шуд', dict_created: 'Луғат сохта шуд ✓',
        empty_likes: 'Шумо ҳоло ба ягон вожа лайк намондаед. Тугмаи ♥-ро пахш кунед!',
        empty_custom_dict: 'Дар ин луғат ҳоло вожае нест. Тугмаи «⋮»-ро дар вожа пахш кунед.',
        report_title: 'Шикоят дар бораи вожа', report_sub: 'Сабаби хаторо интихоб кунед',
        rep_r1: 'Тарҷумаи нодуруст', rep_r2: 'Хато дар вожа / транскрипсия', rep_r3: 'Такрорӣ (дубликат)', rep_r4: 'Дигар',
        rep_comment_ph: 'Тавзеҳ нависед (ихтиёрӣ)…',
        rep_send: 'Фиристодани шикоят', rep_sent_toast: 'Ташаккур! Шикоят фиристода шуд ✓',
        empty_list: 'Вожа ёфт нашуд. Самти ҷустуҷӯ ё бахшро иваз кунед.',
        modal_title: 'Илова кардани вожа',
        lbl_lat: 'Вожа (лотинӣ) *', ph_lat: 'Масалан: x̌ac',
        lbl_cyr: 'Вожа (кириллӣ)', ph_cyr: 'Ихтиёрӣ: хац',
        lbl_tr: 'Тарҷума (Тоҷикӣ) *', ph_tr: 'Тарҷума бо забони тоҷикӣ…',
        add_word_note: 'Ҳиссаи нутқ, транскрипсия ва когнатҳоро мо худкор муайян мекунем.',
        btn_submit: 'Илова ба луғат', toast_added: 'Вожа бо нишони «New» илова шуд ✓', toast_req: 'Вожаи лотинӣ ва тарҷумаро пур кунед',
        placeholder_badge: 'Бахш дар ҳоли омодасозӣ', placeholder_hint: 'Ҳоло мо ба бахши «Луғат ва когнатҳо» диққат медиҳем. Ба «Луғат» гузаред.'
      },
      en: {
        ui_lang_name: 'English', ui_lang_code: 'EN',
        tab_lessons: 'Lessons', tab_dictionary: 'Dictionary', tab_chats: 'Chats', tab_profile: 'Profile',
        search_62_ph: 'Search 62 languages (sgh, yai, tj, fas...)',
        dict_heading: 'Dictionary & Cognates', dict_subheading: 'Cross-Iranian cognate comparison',
        dict_language_label: 'Dictionary language',
        btn_add_word: '+ Word', btn_review_words: 'Review', search_target_ph: 'Search in', search_ui_ph: 'Search in English…',
        dict_back_to_dictionary: '← Back to dictionary',
        search_help_button: 'Search help', search_help_title: 'Search by word part',
        search_help_direction: 'Patterns apply to the language selected by the direction switch.',
        search_help_prefix: 'Words that begin with A',
        search_help_suffix: 'Words that end with A',
        search_help_contains: 'Words containing abe',
        search_help_plain: 'Without markers, search normally matches part of a word',
        review_title: 'Review new words', review_empty: 'There are no words awaiting review.',
        review_loading: 'Loading submissions…', review_correct: 'Correct', review_incorrect: 'Incorrect',
        review_your_submission: 'This is your submission; you cannot vote on it.', review_voted: 'Your vote was recorded.',
        review_author: 'Author', review_edit: 'Edit', review_save: 'Save changes', review_cancel: 'Cancel',
        review_anonymous: 'Anonymous author', review_show_my_author: 'Show my name on my submissions',
        review_hide_my_author: 'Hide my name on all my submissions',
        review_word_label: 'Word', review_word_alt_label: 'Cyrillic spelling', review_translation_label: 'Translation',
        review_edit_locked: 'Editing is unavailable after voting starts.',
        review_error: 'The action failed. Please try again.',
        word_submitted: 'Word submitted for review. An administrator will decide after votes are collected.',
        sub_all: 'All words', sub_likes: 'Liked', sub_mydicts: 'My lists',
        cat_all: 'All', cat_basic: 'Basic', cat_family: 'Family', cat_nature: 'Nature', cat_food: 'Food', cat_home: 'Home', cat_verbs: 'Verbs',
        pos_noun: 'noun', pos_pron: 'pronoun', pos_verb: 'verb', pos_phrase: 'phrase',
        pos_adjective: 'adjective', pos_adverb: 'adverb', pos_numeral: 'numeral', pos_conjunction: 'conjunction',
        btn_cognates: 'Cognates', cog_panel_title: 'Show cognates in languages:', cog_select_all: 'All', cog_clear_all: 'Clear',
        found_words: 'Words found', active_dir_hint: 'Swap search direction',
        like_label: 'Like', more_actions: 'Word options',
        act_save_dict: 'Add to my dictionary', act_save_dict_sub: 'Save to a personal study list',
        act_remove_dict: 'Remove from this list', act_remove_dict_sub: 'Remove word from the current list',
        act_report: 'Report word', act_report_sub: 'Flag an incorrect translation or spelling',
        save_dict_title: 'Save to my dictionary', new_dict_ph: 'New list name (e.g. Basic phrases)…',
        create_btn: 'Create', words_unit: 'words', back_btn: '← All lists',
        saved_to_dict: 'Saved to list', removed_from_dict: 'Removed from list', dict_created: 'List created ✓',
        empty_likes: 'You haven’t liked any words yet. Tap ♥ on any card to save it here!',
        empty_custom_dict: 'This dictionary is empty. Tap “⋮” on any word card to add it here.',
        report_title: 'Report word', report_sub: 'Choose a reason so moderators can fix this entry',
        rep_r1: 'Wrong translation', rep_r2: 'Spelling / transcription error', rep_r3: 'Duplicate', rep_r4: 'Other',
        rep_comment_ph: 'Add details about what should be fixed (optional)…',
        rep_send: 'Submit report', rep_sent_toast: 'Thanks! Report submitted ✓',
        empty_list: 'No words found. Try changing the search direction or category.',
        modal_title: 'Add a word',
        lbl_lat: 'Word (Latin) *', ph_lat: 'e.g. x̌ac',
        lbl_cyr: 'Word (Cyrillic)', ph_cyr: 'Optional: хац',
        lbl_tr: 'Translation (English) *', ph_tr: 'Translation in English…',
        add_word_note: 'Part of speech, transcription, and cognates will be detected automatically.',
        btn_submit: 'Add to dictionary', toast_added: 'Word added with "New" badge ✓', toast_req: 'Please enter the Latin word and translation',
        placeholder_badge: 'Section under construction', placeholder_hint: 'We are currently building the Dictionary & Cognates module. Switch to Dictionary below.'
      },
      fa: {
        ui_lang_name: 'فارسی', ui_lang_code: 'FA',
        tab_lessons: 'درس‌ها', tab_dictionary: 'لغت‌نامه', tab_chats: 'گفتگوها', tab_profile: 'پروفایل',
        search_62_ph: 'جستجو در ۶۲ زبان (sgh, yai, tj, fas...)',
        dict_heading: 'لغت‌نامه و هم‌ریشه‌ها', dict_subheading: 'مقایسه واژگان زبان‌های ایرانی',
        dict_language_label: 'زبان لغت‌نامه',
        btn_add_word: '+ واژه', btn_review_words: 'بررسی', search_target_ph: 'جستجو به زبان', search_ui_ph: 'جستجو به فارسی…',
        dict_back_to_dictionary: '← بازگشت به لغت‌نامه',
        search_help_button: 'راهنمای جستجو', search_help_title: 'جستجو بر اساس بخشی از واژه',
        search_help_direction: 'الگوها برای زبانی اعمال می‌شوند که با دکمه جهت انتخاب شده است.',
        search_help_prefix: 'واژه‌هایی که با A شروع می‌شوند',
        search_help_suffix: 'واژه‌هایی که به A ختم می‌شوند',
        search_help_contains: 'واژه‌هایی که abe در آن‌ها وجود دارد',
        search_help_plain: 'بدون نشانه، جستجوی معمولی بخشی از واژه را پیدا می‌کند',
        review_title: 'بررسی واژه‌های جدید', review_empty: 'واژه‌ای در انتظار بررسی نیست.',
        review_loading: 'در حال بارگذاری…', review_correct: 'درست', review_incorrect: 'نادرست',
        review_your_submission: 'این واژه را شما فرستاده‌اید و نمی‌توانید رأی دهید.', review_voted: 'رأی شما ثبت شد.',
        review_author: 'نویسنده', review_edit: 'ویرایش', review_save: 'ذخیره تغییرات', review_cancel: 'لغو',
        review_anonymous: 'نویسنده ناشناس', review_show_my_author: 'نمایش نام من در پیشنهادها',
        review_hide_my_author: 'پنهان کردن نام من در همه پیشنهادها',
        review_word_label: 'واژه', review_word_alt_label: 'نوشتار سیریلیک', review_translation_label: 'ترجمه',
        review_edit_locked: 'پس از شروع رأی‌گیری امکان ویرایش وجود ندارد.',
        review_error: 'انجام عملیات ناموفق بود. دوباره تلاش کنید.',
        word_submitted: 'واژه برای بررسی فرستاده شد. پس از رأی‌گیری مدیر تصمیم می‌گیرد.',
        sub_all: 'همه واژه‌ها', sub_likes: 'پسندها', sub_mydicts: 'لغت‌نامه‌های من',
        cat_all: 'همه', cat_basic: 'پایه', cat_family: 'خانواده', cat_nature: 'طبیعت', cat_food: 'غذا', cat_home: 'خانه', cat_verbs: 'فعل‌ها',
        pos_noun: 'اسم', pos_pron: 'ضمیر', pos_verb: 'فعل', pos_phrase: 'عبارت',
        pos_adjective: 'صفت', pos_adverb: 'قید', pos_numeral: 'عدد', pos_conjunction: 'حرف ربط',
        btn_cognates: 'هم‌ریشه‌ها', cog_panel_title: 'نمایش هم‌ریشه‌ها به زبان‌های:', cog_select_all: 'همه', cog_clear_all: 'پاک کردن',
        found_words: 'واژه پیدا شد', active_dir_hint: 'تغییر جهت جستجو',
        like_label: 'پسند', more_actions: 'گزینه‌های واژه',
        act_save_dict: 'افزودن به لغت‌نامه من', act_save_dict_sub: 'ذخیره در فهرست شخصی برای مرور',
        act_remove_dict: 'حذف از این لغت‌نامه', act_remove_dict_sub: 'پاک کردن واژه از فهرست فعلی',
        act_report: 'گزارش خطای واژه', act_report_sub: 'اعلام نادرستی در ترجمه یا نگارش',
        save_dict_title: 'ذخیره در لغت‌نامه من', new_dict_ph: 'نام لغت‌نامه جدید…',
        create_btn: 'ساختن', words_unit: 'واژه', back_btn: '← همه لغت‌نامه‌ها',
        saved_to_dict: 'در لغت‌نامه ذخیره شد', removed_from_dict: 'از لغت‌نامه حذف شد', dict_created: 'لغت‌نامه ساخته شد ✓',
        empty_likes: 'هنوز هیچ واژه‌ای را پسند نکرده‌اید. روی ♥ بزنید!',
        empty_custom_dict: 'این لغت‌نامه خالی است. روی «⋮» بزنید تا واژه اضافه کنید.',
        report_title: 'گزارش خطای واژه', report_sub: 'دلیل گزارش را انتخاب کنید',
        rep_r1: 'ترجمه نادرست', rep_r2: 'خطا در نگارش / آوانگاری', rep_r3: 'تکراری', rep_r4: 'سایر موارد',
        rep_comment_ph: 'توضیحات بیشتر (اختیاری)…',
        rep_send: 'ارسال گزارش', rep_sent_toast: 'ممنون! گزارش شما ثبت شد ✓',
        empty_list: 'واژه‌ای پیدا نشد. جهت جستجو یا دسته را تغییر دهید.',
        modal_title: 'افزودن واژه',
        lbl_lat: 'واژه (لاتین) *', ph_lat: 'مثلاً: x̌ac',
        lbl_cyr: 'واژه (سیریلیک)', ph_cyr: 'اختیاری: хац',
        lbl_tr: 'ترجمه (فارسی) *', ph_tr: 'ترجمه به فارسی…',
        add_word_note: 'نقش دستوری، آوانگاری و هم‌ریشه‌ها به‌طور خودکار تشخیص داده می‌شوند.',
        btn_submit: 'افزودن به لغت‌نامه', toast_added: 'واژه با برچسب New اضافه شد ✓', toast_req: 'لطفاً واژه لاتین و ترجمه را وارد کنید',
        placeholder_badge: 'بخش در حال ساخت', placeholder_hint: 'در حال حاضر روی بخش «لغت‌نامه و هم‌ریشه‌ها» کار می‌کنیم.'
      }
    };

    // =========================================================================
    // 3. 62 IRANIAN LANGUAGES CATALOG + DUAL-SCRIPT (60/40) SET
    // =========================================================================
    const DUAL_SCRIPT_ISOS = new Set(['sgh', 'wbl', 'rut', 'yah', 'isk', 'srh', 'brt']);
    const COGNATE_LANG_ISOS = ['sgh', 'tgk', 'wbl', 'rut', 'yah', 'yai', 'fas', 'pus', 'kmr', 'oss'];
    const ENGLISH_COGNATE = {
      iso: 'en',
      native: 'English',
      name: { ru: 'Английский', tg: 'Англисӣ', en: 'English', fa: 'انگلیسی' }
    };
    const RUSSIAN_COGNATE = {
      iso: 'ru',
      native: 'Русский',
      name: { ru: 'Русский', tg: 'Русӣ', en: 'Russian', fa: 'روسی' }
    };
    const COGNATE_FLAG_COUNTRY_CODES = {
      sgh: 'tj',
      en: 'gb',
      ru: 'ru',
      tgk: 'tj',
      wbl: 'tj',
      rut: 'tj',
      yah: 'tj',
      yai: 'tj',
      fas: 'ir',
      pus: 'af',
      kmr: 'tr',
      oss: 'ru'
    };
    const COUNTRY_FLAGS_URL = document.documentElement.dataset.countryFlagsUrl || '/static/interface/img/country-flags.svg';
    const DICTIONARY_SUBMISSIONS_URL = document.documentElement.dataset.dictionarySubmissionsUrl;
    const DICTIONARY_AUTHOR_VISIBILITY_URL = document.documentElement.dataset.dictionaryAuthorVisibilityUrl;
    const DICTIONARY_REVIEW_URL = document.documentElement.dataset.dictionaryReviewUrl;
    const DICTIONARY_HOME_URL = document.documentElement.dataset.dictionaryHomeUrl || '/app/?tab=dictionary';

    const IRANIAN_62 = [
      { iso: 'sgh', native: 'Хуғнӯн зив', name: { ru: 'Шугнанский', tg: 'Шуғнонӣ', en: 'Shughni', fa: 'شغنانی' } },
      { iso: 'tgk', native: 'Тоҷикӣ', name: { ru: 'Таджикский', tg: 'Тоҷикӣ', en: 'Tajik', fa: 'تاجیکی' } },
      { iso: 'yai', native: 'Яғнобӣ зивок', name: { ru: 'Ягнобский', tg: 'Яғнобӣ', en: 'Yaghnobi', fa: 'یغنابی' } },
      { iso: 'fas', native: 'فارسی', name: { ru: 'Персидский', tg: 'Форсӣ', en: 'Persian', fa: 'فارسی' } },
      { iso: 'wbl', native: 'Х̌иквор', name: { ru: 'Ваханский', tg: 'Вахонӣ', en: 'Wakhi', fa: 'وخی' } },
      { iso: 'rut', native: 'Рих̌ӯн зив', name: { ru: 'Рушанский', tg: 'Рӯшонӣ', en: 'Rushani', fa: 'روشانی' } },
      { iso: 'srh', native: 'Сариқули', name: { ru: 'Сарыкольский', tg: 'Сарикӯлӣ', en: 'Sarikoli', fa: 'سریکلی' } },
      { iso: 'yah', native: 'Йӯздомй', name: { ru: 'Язгулямский', tg: 'Язгуломӣ', en: 'Yazghulami', fa: 'یزغلامی' } },
      { iso: 'isk', native: 'Шкошми', name: { ru: 'Ишкашимский', tg: 'Ишкошимӣ', en: 'Ishkashimi', fa: 'اشکاشمی' } },
      { iso: 'mnj', native: 'منجانی', name: { ru: 'Мунджанский', tg: 'Мунҷонӣ', en: 'Munji', fa: 'منجانی' } },
      { iso: 'pus', native: 'پښتو', name: { ru: 'Пушту', tg: 'Пашту', en: 'Pashto', fa: 'پشتو' } },
      { iso: 'oss', native: 'Ирон æвзаг', name: { ru: 'Осетинский', tg: 'Осетинӣ', en: 'Ossetian', fa: 'آسی' } },
      { iso: 'kmr', native: 'Kurmancî', name: { ru: 'Курдский', tg: 'Курдӣ', en: 'Kurdish', fa: 'کردی' } },
      { iso: 'ckb', native: 'سۆرانی', name: { ru: 'Сорани', tg: 'Соранӣ', en: 'Sorani', fa: 'سورانی' } },
      { iso: 'bal', native: 'بلوچی', name: { ru: 'Белуджский', tg: 'Балучӣ', en: 'Balochi', fa: 'بلوچی' } },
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
      { iso: 'hac', native: 'هەورامی', name: { ru: 'Горани', tg: 'Ҳаврамӣ', en: 'Gorani', fa: 'هورامی' } },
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
      { iso: 'jpr', native: 'Бухорӣ', name: { ru: 'Бухори', tg: 'Бухорӣ', en: 'Bukhori', fa: 'بخاری' } },
      { iso: 'haz', native: 'هزارگی', name: { ru: 'Хазараги', tg: 'Ҳазорагӣ', en: 'Hazaragi', fa: 'هزارگی' } },
      { iso: 'aiq', native: 'ایماقی', name: { ru: 'Аймакский', tg: 'Аймоқӣ', en: 'Aimaq', fa: 'ایماقی' } },
      { iso: 'phv', native: 'پهلوانی', name: { ru: 'Пехлеванийский', tg: 'Паҳлавонӣ', en: 'Pahlavani', fa: 'پهلوانی' } },
      { iso: 'deh', native: 'دهواری', name: { ru: 'Дехвари', tg: 'Деҳворӣ', en: 'Dehwari', fa: 'دهواری' } },
      { iso: 'lrl', native: 'اچمی', name: { ru: 'Ачоми', tg: 'Лористонӣ', en: 'Achomi', fa: 'اچمی' } },
      { iso: 'fay', native: 'فارسی محلی', name: { ru: 'Юго-западный фарс', tg: 'Форсии ҷанубӣ', en: 'Southwestern Fars', fa: 'فارسی محلی' } },
      { iso: 'pbt', native: 'کندهاری پښتو', name: { ru: 'Южный пушту', tg: 'Паштуи ҷанубӣ', en: 'Southern Pashto', fa: 'پشتو جنوبی' } },
      { iso: 'wne', native: 'ونيڅي', name: { ru: 'Ванеци', tg: 'Ванетсӣ', en: 'Waneci', fa: 'ونتسی' } }
    ];

    // =========================================================================
    // 4. APPLICATION STATE & LOCALSTORAGE
    // =========================================================================
    const DICT_COLORS = [
      { id: 'violet', c: '#7E42F5', bg: '#f1eafe' },
      { id: 'blue',   c: '#3B82F6', bg: '#e6f0ff' },
      { id: 'teal',   c: '#0EA5A4', bg: '#dff6f4' },
      { id: 'green',  c: '#22A559', bg: '#e3f6e9' },
      { id: 'amber',  c: '#E39A07', bg: '#fef3d9' },
      { id: 'orange', c: '#F97316', bg: '#ffe9da' },
      { id: 'rose',   c: '#EC4899', bg: '#fde5f1' },
      { id: 'red',    c: '#E11D48', bg: '#fde4ea' },
      { id: 'slate',  c: '#64748B', bg: '#e9edf2' }
    ];
    const DICT_ICONS = ['📚', '💬', '👨‍👩‍👧', '🏠', '🍲', '🏔️', '✈️', '⭐'];
    const STORE_KEY = 'aria_dict_v10';
    const databaseEntriesElement = document.getElementById('dictionary-entries-data');
    const databaseEntries = databaseEntriesElement
      ? JSON.parse(databaseEntriesElement.textContent)
      : null;
    const availableDatabaseCourses = databaseEntriesElement
      ? IRANIAN_62.filter(function (language) {
          return databaseEntries.some(function (entry) {
            return entry.course === language.iso;
          });
        })
      : IRANIAN_62;
    const serverDictionaryCourse = document.documentElement.dataset.dictionaryCourse || 'sgh';
    const initialDictionaryCourse = availableDatabaseCourses.some(function (language) {
      return language.iso === serverDictionaryCourse;
    })
      ? serverDictionaryCourse
      : (availableDatabaseCourses[0] ? availableDatabaseCourses[0].iso : 'sgh');
    const WORDS_PER_BATCH = 50;
    const SEARCH_DEBOUNCE_MS = 1500;
    let visibleWordCount = WORDS_PER_BATCH;
    let renderedWordListKey = '';
    let wordListObserver = null;
    let wordListScrollHandler = null;
    let searchDebounceTimer = null;
    let pendingSearchQuery = null;
    let pendingSearchCursor = 0;

    const DEFAULT_CUSTOM_DICTS = [
      { id: 'cd-1', name: 'Базовые фразы', color: 'blue', icon: '💬', wordIds: ['sgh-14', 'sgh-3', 'sgh-4', 'sgh-1'] },
      { id: 'cd-2', name: 'Семья и дом', color: 'rose', icon: '🏠', wordIds: ['sgh-2', 'sgh-5', 'sgh-6', 'sgh-7', 'sgh-8'] }
    ];

    const hasServerUiLanguage = document.documentElement.hasAttribute('data-ui-language');
    const state = {
      uiLang: document.documentElement.dataset.uiLanguage || document.documentElement.lang || 'ru',
      activeTab: 'dictionary',
      dictSubTab: 'all',
      selectedCustomDictId: null,
      activeCourseIso: initialDictionaryCourse,
      dictionaryLanguagePickerOpen: false,
      searchQuery: '',
      searchDir: 'target_to_ui',
      catFilter: 'all',
      posFilter: 'all',
      filterPanelOpen: false,
      cogPanelOpen: false,
      enabledCognates: ['en', 'tgk', 'wbl', 'fas'],
      likes: {},
      customDicts: DEFAULT_CUSTOM_DICTS,
      reports: [],
      userWords: [],
      streak: 12,
      xp: 1240
    };

    let migrateEnglishCognate = false;
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (saved) {
        if (Array.isArray(saved.enabledCognates)) state.enabledCognates = saved.enabledCognates;
        migrateEnglishCognate = saved.cognateSelectionVersion !== 1;
        if (migrateEnglishCognate && state.enabledCognates.indexOf('en') === -1) state.enabledCognates.push('en');
        if (saved.likes && typeof saved.likes === 'object') state.likes = saved.likes;
        if (Array.isArray(saved.customDicts)) state.customDicts = saved.customDicts;
        if (Array.isArray(saved.reports)) state.reports = saved.reports;
        if (Array.isArray(saved.userWords)) state.userWords = saved.userWords;
        if (typeof saved.xp === 'number') state.xp = saved.xp;
        if (!hasServerUiLanguage && ['ru', 'tg', 'en', 'fa'].indexOf(saved.uiLang) !== -1) state.uiLang = saved.uiLang;
        if (typeof saved.activeCourseIso === 'string' && availableDatabaseCourses.some(function (language) {
          return language.iso === saved.activeCourseIso;
        })) state.activeCourseIso = saved.activeCourseIso;
        if (saved.searchDir === 'ui_to_target' || saved.searchDir === 'target_to_ui') state.searchDir = saved.searchDir;
      }
    } catch (e) {}

    // --- duplicate protection helpers ---
    function normText(v) { return String(v || '').normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' '); }
    function entryKey(w) {
      const tr = (w.trMap && (w.trMap.ru || w.trMap.en || w.trMap.tg || w.trMap.fa)) || '';
      return normText(w.course) + '|' + normText(w.latin) + '|' + normText(tr);
    }
    function dedupeEntries(list) {
      const seen = new Set();
      return list.filter(function (w) {
        const k = entryKey(w);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    }
    function findDuplicateWord(latin, translation, course) {
      const l = normText(latin), tr = normText(translation);
      return BASE_ENTRIES.concat(state.userWords).find(function (w) {
        if (w.course !== course || normText(w.latin) !== l) return false;
        return Object.keys(w.trMap || {}).some(function (k) { return normText(w.trMap[k]) === tr; });
      });
    }
    function findDictByName(name) {
      const n = normText(name);
      return state.customDicts.find(function (d) { return normText(d.name) === n; });
    }
    (function sanitizeSaved() {
      state.enabledCognates = Array.from(new Set(state.enabledCognates));
      const byName = new Map();
      state.customDicts.forEach(function (d) {
        const k = normText(d.name);
        const ids = Array.from(new Set(d.wordIds || []));
        if (byName.has(k)) {
          const ex = byName.get(k);
          ex.wordIds = Array.from(new Set(ex.wordIds.concat(ids)));
        } else {
          byName.set(k, { id: d.id, name: d.name, color: d.color, icon: d.icon, wordIds: ids });
        }
      });
      state.customDicts = Array.from(byName.values());
      state.customDicts.forEach(function (d, i) {
        if (!DICT_COLORS.some(function (c) { return c.id === d.color; })) d.color = DICT_COLORS[i % DICT_COLORS.length].id;
        if (!d.icon) d.icon = '📚';
      });
      state.userWords = dedupeEntries(state.userWords);
    })();

    function persist() {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify({
          enabledCognates: state.enabledCognates,
          likes: state.likes,
          customDicts: state.customDicts,
          reports: state.reports,
          userWords: state.userWords,
          xp: state.xp,
          uiLang: state.uiLang,
          activeCourseIso: state.activeCourseIso,
          searchDir: state.searchDir,
          cognateSelectionVersion: 1
        }));
      } catch (e) {}
    }
    if (migrateEnglishCognate) persist();

    // =========================================================================
    // 5. Legacy entries for the standalone HTML preview.
    // =========================================================================
    const DEMO_ENTRIES = [
      {
        id: 'sgh-1', course: 'sgh', cat: 'nature', pos: 'noun', isNew: false,
        latin: 'x̌ac', cyrillic: 'хац', ipa: '[χaʦ]',
        trMap: { ru: 'вода', tg: 'об', en: 'water', fa: 'آب' },
        likes: 18,
        cognates: {
          tgk: { lat: 'об', cyr: '' }, wbl: { lat: 'yupk', cyr: 'йупк' }, rut: { lat: 'x̌ac', cyr: 'хац' },
          yah: { lat: 'x̌ac', cyr: 'хац' }, yai: { lat: 'óp', cyr: 'оп' }, fas: { lat: 'آب', cyr: '' },
          pus: { lat: 'اوبه (obə)', cyr: '' }, oss: { lat: 'дон', cyr: '' }, kmr: { lat: 'av', cyr: '' }
        }
      },
      {
        id: 'sgh-2', course: 'sgh', cat: 'home', pos: 'noun', isNew: false,
        latin: 'cīd', cyrillic: 'цӣд', ipa: '[t͡sīd]',
        trMap: { ru: 'дом (памирский дом)', tg: 'хона', en: 'house, Pamiri home', fa: 'خانه' },
        likes: 24,
        cognates: {
          tgk: { lat: 'хона', cyr: '' }, wbl: { lat: 'x̌un', cyr: 'х̌ун' }, rut: { lat: 'cīd', cyr: 'цӣд' },
          fas: { lat: 'خانه', cyr: '' }, kmr: { lat: 'xanî', cyr: '' }, oss: { lat: 'хæдзар', cyr: '' }
        }
      },
      {
        id: 'sgh-3', course: 'sgh', cat: 'basic', pos: 'pron', isNew: false,
        latin: 'wuz', cyrillic: 'вуз', ipa: '[wuz]',
        trMap: { ru: 'я', tg: 'ман', en: 'I / me', fa: 'من' },
        likes: 15,
        cognates: {
          tgk: { lat: 'ман', cyr: '' }, wbl: { lat: 'wuz', cyr: 'вуз' }, rut: { lat: 'az / wuz', cyr: 'аз / вуз' },
          yai: { lat: 'man', cyr: 'ман' }, fas: { lat: 'من', cyr: '' }, pus: { lat: 'زه (zə)', cyr: '' },
          oss: { lat: 'æз', cyr: '' }, kmr: { lat: 'ez', cyr: '' }
        }
      },
      {
        id: 'sgh-4', course: 'sgh', cat: 'basic', pos: 'pron', isNew: false,
        latin: 'tu', cyrillic: 'ту', ipa: '[tu]',
        trMap: { ru: 'ты', tg: 'ту', en: 'you (singular)', fa: 'تو' },
        likes: 12,
        cognates: {
          tgk: { lat: 'ту', cyr: '' }, wbl: { lat: 'tu', cyr: 'ту' }, rut: { lat: 'tu', cyr: 'ту' },
          yai: { lat: 'tu', cyr: 'ту' }, fas: { lat: 'تو', cyr: '' }, kmr: { lat: 'tu', cyr: '' },
          oss: { lat: 'ды', cyr: '' }, pus: { lat: 'ته (tə)', cyr: '' }
        }
      },
      {
        id: 'sgh-5', course: 'sgh', cat: 'family', pos: 'noun', isNew: false,
        latin: 'nan', cyrillic: 'нан', ipa: '[nān]',
        trMap: { ru: 'мать, мама', tg: 'модар, нан', en: 'mother, mom', fa: 'مادر' },
        likes: 21,
        cognates: {
          tgk: { lat: 'модар / нан', cyr: '' }, wbl: { lat: 'nan', cyr: 'нан' }, rut: { lat: 'nan', cyr: 'нан' },
          fas: { lat: 'مادر', cyr: '' }, pus: { lat: 'مور (mor)', cyr: '' }, oss: { lat: 'мад', cyr: '' },
          kmr: { lat: 'dayik', cyr: '' }
        }
      },
      {
        id: 'sgh-6', course: 'sgh', cat: 'family', pos: 'noun', isNew: false,
        latin: 'tat', cyrillic: 'тат', ipa: '[tāt]',
        trMap: { ru: 'отец, папа', tg: 'падар, дада', en: 'father, dad', fa: 'پدر' },
        likes: 19,
        cognates: {
          tgk: { lat: 'падар / дада', cyr: '' }, wbl: { lat: 'tat', cyr: 'тат' }, rut: { lat: 'tat', cyr: 'тат' },
          fas: { lat: 'پدر', cyr: '' }, pus: { lat: 'پلار (plār)', cyr: '' }, oss: { lat: 'фыд', cyr: '' },
          kmr: { lat: 'bav', cyr: '' }
        }
      },
      {
        id: 'sgh-7', course: 'sgh', cat: 'family', pos: 'noun', isNew: false,
        latin: 'virōd', cyrillic: 'вирод', ipa: '[wīˈrōd]',
        trMap: { ru: 'брат', tg: 'бародар', en: 'brother', fa: 'برادر' },
        likes: 11,
        cognates: {
          tgk: { lat: 'бародар', cyr: '' }, wbl: { lat: 'vrūt', cyr: 'врӯт' }, rut: { lat: 'virōd', cyr: 'вирод' },
          yai: { lat: 'virōt', cyr: 'вирот' }, fas: { lat: 'برادر', cyr: '' }, kmr: { lat: 'bira', cyr: '' },
          oss: { lat: 'æфсымæр', cyr: '' }
        }
      },
      {
        id: 'sgh-8', course: 'sgh', cat: 'family', pos: 'noun', isNew: false,
        latin: 'yāx̌', cyrillic: 'ях̌', ipa: '[yāx̌]',
        trMap: { ru: 'сестра', tg: 'хоҳар', en: 'sister', fa: 'خواهر' },
        likes: 14,
        cognates: {
          tgk: { lat: 'хоҳар', cyr: '' }, wbl: { lat: 'x̌ūy', cyr: 'х̌ӯй' }, rut: { lat: 'yāx̌', cyr: 'ях̌' },
          fas: { lat: 'خواهر', cyr: '' }, kmr: { lat: 'xwişk', cyr: '' }
        }
      },
      {
        id: 'sgh-9', course: 'sgh', cat: 'nature', pos: 'noun', isNew: false,
        latin: 'kūh', cyrillic: 'кӯҳ', ipa: '[kū]',
        trMap: { ru: 'гора', tg: 'кӯҳ', en: 'mountain', fa: 'کوه' },
        likes: 16,
        cognates: {
          tgk: { lat: 'кӯҳ', cyr: '' }, wbl: { lat: 'kūh / koh', cyr: 'кӯҳ' }, yai: { lat: 'ɣar', cyr: 'ғар' },
          fas: { lat: 'کوه', cyr: '' }, pus: { lat: 'غر (ğar)', cyr: '' }, oss: { lat: 'хох', cyr: '' }
        }
      },
      {
        id: 'sgh-10', course: 'sgh', cat: 'nature', pos: 'noun', isNew: false,
        latin: 'daryō', cyrillic: 'дарё', ipa: '[darˈyō]',
        trMap: { ru: 'река', tg: 'дарё', en: 'river', fa: 'رودخانه' },
        likes: 17,
        cognates: {
          tgk: { lat: 'дарё', cyr: '' }, wbl: { lat: 'daryō', cyr: 'дарё' }, rut: { lat: 'daryō', cyr: 'дарё' },
          fas: { lat: 'دریا / رود', cyr: '' }, pus: { lat: 'سیند (sīnd)', cyr: '' }
        }
      },
      {
        id: 'sgh-11', course: 'sgh', cat: 'food', pos: 'noun', isNew: false,
        latin: 'gārδa', cyrillic: 'гарδа', ipa: '[ˈgārδa]',
        trMap: { ru: 'лепёшка, хлеб', tg: 'нон', en: 'flatbread, bread', fa: 'نان' },
        likes: 26,
        cognates: {
          tgk: { lat: 'нон', cyr: '' }, wbl: { lat: 'x̌ec', cyr: 'х̌ец' }, rut: { lat: 'gārδa', cyr: 'гарδа' },
          fas: { lat: 'نان', cyr: '' }, kmr: { lat: 'nan', cyr: '' }
        }
      },
      {
        id: 'sgh-12', course: 'sgh', cat: 'food', pos: 'noun', isNew: false,
        latin: 'čōy', cyrillic: 'чой', ipa: '[čōy]',
        trMap: { ru: 'чай', tg: 'чой', en: 'tea', fa: 'چای' },
        likes: 22,
        cognates: {
          tgk: { lat: 'чой', cyr: '' }, wbl: { lat: 'čōy', cyr: 'чой' }, rut: { lat: 'čōy', cyr: 'чой' },
          fas: { lat: 'چای', cyr: '' }, pus: { lat: 'چای (čāy)', cyr: '' }, kmr: { lat: 'çay', cyr: '' }
        }
      },
      {
        id: 'sgh-13', course: 'sgh', cat: 'food', pos: 'noun', isNew: false,
        latin: 'šir', cyrillic: 'шир', ipa: '[šīr]',
        trMap: { ru: 'молоко', tg: 'шир', en: 'milk', fa: 'شیر' },
        likes: 20,
        cognates: {
          tgk: { lat: 'шир', cyr: '' }, wbl: { lat: 'žarž', cyr: 'жарж' }, rut: { lat: 'šir', cyr: 'шир' },
          fas: { lat: 'شیر', cyr: '' }, pus: { lat: 'شیدې (šīde)', cyr: '' }, kmr: { lat: 'şîr', cyr: '' },
          oss: { lat: 'æхсыр', cyr: '' }
        }
      },
      {
        id: 'sgh-14', course: 'sgh', cat: 'basic', pos: 'phrase', isNew: true,
        latin: 'assalōm alaykum', cyrillic: 'ассалом алайкум', ipa: '[asˈsalōm aˈlaykum]',
        trMap: { ru: 'здравствуйте, мир вам', tg: 'ассалому алайкум', en: 'hello, peace be upon you', fa: 'سلام علیکم' },
        likes: 28,
        cognates: {
          tgk: { lat: 'ассалому алайкум', cyr: '' }, wbl: { lat: 'assalōm alaykum', cyr: 'ассалом алайкум' },
          fas: { lat: 'سلام علیکم', cyr: '' }
        }
      },
      {
        id: 'sgh-15', course: 'sgh', cat: 'verbs', pos: 'verb', isNew: false,
        latin: 'tīdōw', cyrillic: 'тӣдов', ipa: '[tīˈdōw]',
        trMap: { ru: 'идти, уходить', tg: 'рафтан', en: 'to go, to leave', fa: 'رفتن' },
        likes: 15,
        cognates: {
          tgk: { lat: 'рафтан', cyr: '' }, wbl: { lat: 'rəčən', cyr: 'рәчән' }, rut: { lat: 'tīdōw', cyr: 'тӣдов' },
          fas: { lat: 'رفتن', cyr: '' }, kmr: { lat: 'çûn', cyr: '' }, oss: { lat: 'цæуын', cyr: '' }
        }
      },
      {
        id: 'sgh-16', course: 'sgh', cat: 'verbs', pos: 'verb', isNew: false,
        latin: 'x̌īdōw', cyrillic: 'х̌ӣдов', ipa: '[χīˈdōw]',
        trMap: { ru: 'есть, кушать', tg: 'хӯрдан', en: 'to eat', fa: 'خوردن' },
        likes: 13,
        cognates: {
          tgk: { lat: 'хӯрдан', cyr: '' }, wbl: { lat: 'x̌ak-', cyr: 'х̌ак-' }, rut: { lat: 'x̌īdōw', cyr: 'х̌ӣдов' },
          fas: { lat: 'خوردن', cyr: '' }, kmr: { lat: 'xwarin', cyr: '' }, oss: { lat: 'хæрын', cyr: '' }
        }
      }
    ];
    const BASE_ENTRIES = databaseEntries || DEMO_ENTRIES;

    Object.assign(I18N.ru, { toast_dup: 'Такое слово уже есть — показываю его', dict_dup: 'Подборка с таким названием уже есть' });
    Object.assign(I18N.tg, { toast_dup: 'Ин вожа аллакай ҳаст — нишон медиҳам', dict_dup: 'Маҷмӯа бо чунин ном аллакай ҳаст' });
    Object.assign(I18N.en, { toast_dup: 'This word already exists — showing it', dict_dup: 'A collection with this name already exists' });
    Object.assign(I18N.fa, { toast_dup: 'این واژه از قبل وجود دارد — نمایش داده شد', dict_dup: 'مجموعه‌ای با این نام از قبل وجود دارد' });

    Object.assign(I18N.ru, { btn_filters: 'Фильтры', flt_topic: 'Тема', flt_pos: 'Часть речи', flt_reset: 'Сбросить фильтры' });
    Object.assign(I18N.tg, { btn_filters: 'Филтрҳо', flt_topic: 'Мавзӯъ', flt_pos: 'Қисми нутқ', flt_reset: 'Тоза кардани филтрҳо' });
    Object.assign(I18N.en, { btn_filters: 'Filters', flt_topic: 'Topic', flt_pos: 'Part of speech', flt_reset: 'Reset filters' });
    Object.assign(I18N.fa, { btn_filters: 'فیلترها', flt_topic: 'موضوع', flt_pos: 'بخش گفتار', flt_reset: 'بازنشانی فیلترها' });

    Object.assign(I18N.ru, { dict_color: 'Цвет', dict_icon: 'Значок', dict_edit: 'Изменить подборку', dict_rename: 'Название', dict_save: 'Сохранить', dict_delete: 'Удалить подборку', dict_delete_q: 'Удалить эту подборку? Сами слова останутся в словаре.', dict_delete_yes: 'Да, удалить', dict_cancel: 'Отмена', dict_add_words: 'Добавить слова', dict_pick_words: 'Выберите слова', dict_done: 'Готово', dict_new_word: '+ Новое слово', dict_save_to: 'Сохранить в подборку', dict_none: 'Никуда', dict_updated: 'Подборка обновлена ✓', dict_deleted: 'Подборка удалена', dict_find_ph: 'Найти слово…' });
    Object.assign(I18N.tg, { dict_color: 'Ранг', dict_icon: 'Нишона', dict_edit: 'Тағйири маҷмӯа', dict_rename: 'Ном', dict_save: 'Нигоҳ доштан', dict_delete: 'Нест кардани маҷмӯа', dict_delete_q: 'Ин маҷмӯаро нест кунед? Вожаҳо дар луғат мемонанд.', dict_delete_yes: 'Ҳа, нест кун', dict_cancel: 'Бекор кардан', dict_add_words: 'Илова кардани вожаҳо', dict_pick_words: 'Вожаҳоро интихоб кунед', dict_done: 'Тайёр', dict_new_word: '+ Вожаи нав', dict_save_to: 'Нигоҳ доштан дар маҷмӯа', dict_none: 'Ҳеҷ ҷо', dict_updated: 'Маҷмӯа навсозӣ шуд ✓', dict_deleted: 'Маҷмӯа нест шуд', dict_find_ph: 'Ҷустуҷӯи вожа…' });
    Object.assign(I18N.en, { dict_color: 'Color', dict_icon: 'Icon', dict_edit: 'Edit collection', dict_rename: 'Name', dict_save: 'Save', dict_delete: 'Delete collection', dict_delete_q: 'Delete this collection? The words themselves stay in the dictionary.', dict_delete_yes: 'Yes, delete', dict_cancel: 'Cancel', dict_add_words: 'Add words', dict_pick_words: 'Pick words', dict_done: 'Done', dict_new_word: '+ New word', dict_save_to: 'Save to collection', dict_none: 'None', dict_updated: 'Collection updated ✓', dict_deleted: 'Collection deleted', dict_find_ph: 'Find a word…' });
    Object.assign(I18N.fa, { dict_color: 'رنگ', dict_icon: 'نماد', dict_edit: 'ویرایش مجموعه', dict_rename: 'نام', dict_save: 'ذخیره', dict_delete: 'حذف مجموعه', dict_delete_q: 'این مجموعه حذف شود؟ خود واژه‌ها در لغت‌نامه می‌مانند.', dict_delete_yes: 'بله، حذف شود', dict_cancel: 'لغو', dict_add_words: 'افزودن واژه', dict_pick_words: 'انتخاب واژه‌ها', dict_done: 'تمام', dict_new_word: '+ واژه جدید', dict_save_to: 'ذخیره در مجموعه', dict_none: 'هیچ‌کدام', dict_updated: 'مجموعه به‌روز شد ✓', dict_deleted: 'مجموعه حذف شد', dict_find_ph: 'جستجوی واژه…' });

    function t(k) {
      return (I18N[state.uiLang] && I18N[state.uiLang][k]) || I18N.ru[k] || k;
    }

    function getCourse(iso) {
      return IRANIAN_62.find(function (l) { return l.iso === iso; }) || IRANIAN_62[0];
    }

    function getLanguageDisplayCode(iso) {
      return iso === 'tgk' ? 'tj' : iso;
    }

    function getCognateLanguage(iso) {
      if (iso === 'en') return ENGLISH_COGNATE;
      if (iso === 'ru') return RUSSIAN_COGNATE;
      return getCourse(iso);
    }

    function isDualScript(iso) {
      return DUAL_SCRIPT_ISOS.has(iso);
    }

    function showToast(msg) {
      document.querySelectorAll('.toast').forEach(function (x) { x.remove(); });
      const el = document.createElement('div');
      el.className = 'toast';
      el.textContent = msg;
      document.body.appendChild(el);
      setTimeout(function () { el.remove(); }, 2200);
    }

    function getCsrfToken() {
      const input = document.querySelector('#dictionary-csrf-form [name="csrfmiddlewaretoken"]');
      if (input) return input.value;
      const cookie = document.cookie.split(';')
        .map(function (value) { return value.trim(); })
        .find(function (value) { return value.indexOf('csrftoken=') === 0; });
      return cookie ? decodeURIComponent(cookie.slice('csrftoken='.length)) : '';
    }

    async function requestDictionaryJson(url, options) {
      const response = await fetch(url, Object.assign({
        credentials: 'same-origin',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-CSRFToken': getCsrfToken()
        }
      }, options || {}));
      let payload;
      try {
        payload = await response.json();
      } catch (error) {
        throw new Error(t('review_error'));
      }
      if (!response.ok) throw new Error(payload.error || t('review_error'));
      return payload;
    }

    function setPendingSubmissionCount(count) {
      document.documentElement.dataset.dictionaryPendingCount = String(count);
      const badge = document.getElementById('review-pending-count');
      if (badge) {
        badge.textContent = String(count);
        badge.hidden = count < 1;
      }
    }

    function dictionaryScreenHeader(title) {
      return '<div class="dict-screen-header">' +
        '<a class="dict-screen-back" href="' + escapeHtml(DICTIONARY_HOME_URL) + '">' + escapeHtml(t('dict_back_to_dictionary')) + '</a>' +
        '<div class="dict-screen-heading-row"><h1 class="dict-title">' + escapeHtml(title) + '</h1>' +
          '<button type="button" class="review-settings-btn" id="review-author-toggle" aria-pressed="false" disabled>' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>' +
            '<span>' + escapeHtml(t('review_show_my_author')) + '</span>' +
          '</button></div>' +
      '</div>';
    }

    function renderWordReviewScreen(mainStage) {
      document.getElementById('topbar-subnav').innerHTML = '';
      mainStage.classList.remove('centered-view');
      mainStage.innerHTML = dictionaryScreenHeader(t('review_title')) +
        '<div class="review-submissions" id="review-submissions" aria-live="polite">' +
          '<div class="review-empty">' + escapeHtml(t('review_loading')) + '</div>' +
        '</div>';
      const list = mainStage.querySelector('#review-submissions');
      const authorToggle = mainStage.querySelector('#review-author-toggle');
      let submissions = [];
      let showMyAuthor = false;
      const updateAuthorToggle = function () {
        authorToggle.setAttribute('aria-pressed', String(showMyAuthor));
        authorToggle.querySelector('span').textContent = t(
          showMyAuthor ? 'review_hide_my_author' : 'review_show_my_author',
        );
      };
      const renderSubmissions = function () {
        setPendingSubmissionCount(submissions.length);
        if (!submissions.length) {
          list.innerHTML = '<div class="review-empty">' + escapeHtml(t('review_empty')) + '</div>';
          return;
        }
        list.innerHTML = submissions.map(function (submission) {
          const editButton = submission.can_edit && !submission.editing
            ? '<button type="button" class="review-edit-btn" data-review-edit="' + submission.id + '" aria-label="' +
                escapeHtml(t('review_edit')) + '" title="' + escapeHtml(t('review_edit')) + '">' +
                '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>' +
              '</button>'
            : '';
          const author = '<div class="review-author"><span>' + escapeHtml(t('review_author')) +
            ':</span> <strong>' + escapeHtml(submission.submitted_by || t('review_anonymous')) + '</strong></div>';
          const voteButtons = '<div class="review-vote-actions">' +
            '<button type="button" class="review-vote-btn correct" data-review-vote="true" data-submission-id="' + submission.id + '"' +
              (submission.can_vote ? '' : ' disabled') + '>' +
              escapeHtml(t('review_correct')) + ' <span>' + submission.correct_votes + '</span></button>' +
            '<button type="button" class="review-vote-btn incorrect" data-review-vote="false" data-submission-id="' + submission.id + '"' +
              (submission.can_vote ? '' : ' disabled') + '>' +
              escapeHtml(t('review_incorrect')) + ' <span>' + submission.incorrect_votes + '</span></button>' +
          '</div>';
          const voteActions = submission.is_own
            ? voteButtons + '<div class="review-vote-note">' + escapeHtml(t('review_your_submission')) + '</div>'
            : submission.can_vote
              ? voteButtons
              : '<div class="review-vote-note">' + escapeHtml(t('review_voted')) + '</div>';
          return '<article class="review-submission">' +
            '<div class="review-card-header"><div class="review-card-main"><div class="review-word">' + escapeHtml(submission.word) +
                (submission.word_alt ? '<span>' + escapeHtml(submission.word_alt) + '</span>' : '') +
              '</div></div>' +
              '<div class="review-card-tools">' + editButton + author + '</div>' +
            '</div>' +
            (submission.editing
              ? '<form class="review-edit-form" data-review-edit-form data-submission-id="' + submission.id + '">' +
                  '<label class="review-edit-field"><span>' + escapeHtml(t('review_word_label')) + '</span>' +
                    '<input name="word" required maxlength="200" value="' + escapeHtml(submission.word) + '"></label>' +
                  '<label class="review-edit-field"><span>' + escapeHtml(t('review_word_alt_label')) + '</span>' +
                    '<input name="word_alt" maxlength="200" value="' + escapeHtml(submission.word_alt || '') + '"></label>' +
                  '<label class="review-edit-field"><span>' + escapeHtml(t('review_translation_label')) + '</span>' +
                    '<input name="translation" required maxlength="500" value="' + escapeHtml(submission.translation) + '"></label>' +
                  '<div class="review-edit-actions">' +
                    '<button type="submit" class="review-edit-save">' + escapeHtml(t('review_save')) + '</button>' +
                    '<button type="button" class="review-edit-cancel" data-review-cancel="' + submission.id + '">' +
                      escapeHtml(t('review_cancel')) + '</button>' +
                  '</div></form>'
              : '<div class="review-translation">' + escapeHtml(submission.translation) +
                  '<span>' + escapeHtml(submission.language) + '</span></div>') +
            '<div class="review-vote-counts"><span>' + escapeHtml(t('review_correct')) + ': ' + submission.correct_votes +
              '</span><span>' + escapeHtml(t('review_incorrect')) + ': ' + submission.incorrect_votes + '</span></div>' +
            (submission.is_own && !submission.can_edit
              ? '<div class="review-vote-note">' + escapeHtml(t('review_edit_locked')) + '</div>'
              : '') +
            voteActions +
          '</article>';
        }).join('');
      };

      authorToggle.addEventListener('click', async function () {
        authorToggle.disabled = true;
        try {
          const result = await requestDictionaryJson(DICTIONARY_AUTHOR_VISIBILITY_URL, {
            method: 'PATCH',
            body: JSON.stringify({ show_author: !showMyAuthor })
          });
          showMyAuthor = result.show_author;
          submissions.forEach(function (submission) {
            if (submission.is_own) {
              submission.show_author = showMyAuthor;
              submission.submitted_by = showMyAuthor ? result.username : '';
            }
          });
          updateAuthorToggle();
          renderSubmissions();
        } catch (error) {
          showToast(error.message || t('review_error'));
        } finally {
          authorToggle.disabled = false;
        }
      });

      list.addEventListener('click', async function (event) {
        const cancelButton = event.target.closest('[data-review-cancel]');
        if (cancelButton) {
          const submission = submissions.find(function (item) {
            return item.id === Number(cancelButton.dataset.reviewCancel);
          });
          if (submission) {
            submission.editing = false;
            renderSubmissions();
          }
          return;
        }
        const editButton = event.target.closest('[data-review-edit]');
        if (editButton) {
          const submission = submissions.find(function (item) {
            return item.id === Number(editButton.dataset.reviewEdit);
          });
          if (submission && submission.can_edit) {
            submission.editing = true;
            renderSubmissions();
            const input = list.querySelector('[data-submission-id="' + submission.id + '"] [name="word"]');
            if (input) input.focus();
          }
          return;
        }
        const voteButton = event.target.closest('[data-review-vote]');
        if (!voteButton || voteButton.disabled) return;
        const submission = submissions.find(function (item) {
          return item.id === Number(voteButton.dataset.submissionId);
        });
        if (!submission) return;
        list.querySelectorAll('[data-submission-id="' + submission.id + '"]').forEach(function (button) {
          button.disabled = true;
        });
        try {
          const result = await requestDictionaryJson(
            DICTIONARY_SUBMISSIONS_URL + submission.id + '/vote/',
            {
              method: 'POST',
              body: JSON.stringify({ is_correct: voteButton.dataset.reviewVote === 'true' })
            }
          );
          submission.correct_votes = result.correct_votes;
          submission.incorrect_votes = result.incorrect_votes;
          submission.can_vote = false;
          submission.my_vote = result.my_vote;
          renderSubmissions();
        } catch (error) {
          showToast(error.message || t('review_error'));
          list.querySelectorAll('[data-submission-id="' + submission.id + '"]').forEach(function (button) {
            button.disabled = false;
          });
        }
      });

      list.addEventListener('submit', async function (event) {
        const form = event.target.closest('[data-review-edit-form]');
        if (!form) return;
        event.preventDefault();
        const submission = submissions.find(function (item) {
          return item.id === Number(form.dataset.submissionId);
        });
        if (!submission || !submission.can_edit) return;
        const values = new FormData(form);
        const saveButton = form.querySelector('[type="submit"]');
        saveButton.disabled = true;
        try {
          const result = await requestDictionaryJson(
            DICTIONARY_SUBMISSIONS_URL + submission.id + '/',
            {
              method: 'PATCH',
              body: JSON.stringify({
                word: String(values.get('word') || '').trim(),
                word_alt: String(values.get('word_alt') || '').trim(),
                translation: String(values.get('translation') || '').trim()
              })
            }
          );
          submission.word = result.word;
          submission.word_alt = result.word_alt;
          submission.translation = result.translation;
          submission.editing = false;
          renderSubmissions();
        } catch (error) {
          showToast(error.message || t('review_error'));
          saveButton.disabled = false;
        }
      });

      requestDictionaryJson(DICTIONARY_SUBMISSIONS_URL, { headers: { Accept: 'application/json' } })
        .then(function (result) {
          submissions = result.submissions || [];
          showMyAuthor = result.show_my_author;
          updateAuthorToggle();
          authorToggle.disabled = false;
          renderSubmissions();
        })
        .catch(function (error) {
          list.innerHTML = '<div class="review-error">' + escapeHtml(error.message || t('review_error')) + '</div>';
        });
    }

    function speakEntry(entry, btnEl) {
      if (btnEl) {
        btnEl.classList.add('pulsing');
        setTimeout(function () { btnEl.classList.remove('pulsing'); }, 380);
      }
      try {
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(entry.cyrillic || entry.latin);
          u.lang = entry.course === 'fas' ? 'fa-IR' : 'ru-RU';
          u.rate = 0.9;
          window.speechSynthesis.speak(u);
        }
      } catch (e) {}
      showToast('🔊 ' + entry.latin + (entry.cyrillic ? ' · ' + entry.cyrillic : ''));
    }

    // =========================================================================
    // 6. DATA QUERIES
    // =========================================================================
    function getCourseEntries() {
      const iso = state.activeCourseIso;
      const customForCourse = state.userWords.filter(function (w) { return w.course === iso; });
      const baseForCourse = BASE_ENTRIES.filter(function (w) { return w.course === iso; });

      if (customForCourse.length > 0 || baseForCourse.length > 0) {
        return dedupeEntries(customForCourse.concat(baseForCourse));
      }

      const projected = [];
      BASE_ENTRIES.forEach(function (item) {
        if (item.cognates && item.cognates[iso]) {
          const cg = item.cognates[iso];
          projected.push({
            id: item.id + '-' + iso,
            course: iso,
            cat: item.cat,
            pos: item.pos,
            isNew: false,
            latin: cg.lat,
            cyrillic: cg.cyr || '',
            ipa: '',
            trMap: item.trMap,
            likes: Math.max(3, Math.floor((item.likes || 10) / 2)),
            cognates: Object.assign({}, item.cognates, {
              sgh: { lat: item.latin, cyr: item.cyrillic || '' }
            })
          });
        }
      });
      return dedupeEntries(projected);
    }

    function getAvailableCognateLangs(courseIso) {
      const entries = getCourseEntries();
      const availableLanguages = entries.some(function (item) {
        return Boolean(item.trMap && String(item.trMap.en || '').trim());
      }) ? ['en'] : [];
      if (entries.some(function (item) {
        return Boolean(item.trMap && String(item.trMap.ru || '').trim());
      })) availableLanguages.push('ru');
      return availableLanguages.concat(COGNATE_LANG_ISOS.filter(function (iso) {
        return iso !== courseIso && entries.some(function (item) {
          return Boolean(item.cognates && item.cognates[iso]);
        });
      }));
    }

    function getAllKnownEntries() {
      const map = new Map();
      getCourseEntries().forEach(function (item) { map.set(item.id, item); });
      state.userWords.forEach(function (item) { if (!map.has(item.id)) map.set(item.id, item); });
      BASE_ENTRIES.forEach(function (item) { if (!map.has(item.id)) map.set(item.id, item); });
      return dedupeEntries(Array.from(map.values()));
    }

    function parseSearchPattern(query) {
      const value = String(query || '').trim().toLowerCase();
      if (value.length > 2 && value[0] === '>' && value[value.length - 1] === '<') {
        return { mode: 'contains', value: value.slice(1, -1) };
      }
      if (value.length > 1 && value[value.length - 1] === '<') {
        return { mode: 'prefix', value: value.slice(0, -1) };
      }
      if (value.length > 1 && value[0] === '>') {
        return { mode: 'suffix', value: value.slice(1) };
      }
      return { mode: 'plain', value: value };
    }

    function matchesSearchValues(values, pattern) {
      const normalizedValues = values.map(function (value) {
        return String(value || '').toLowerCase();
      });
      if (pattern.mode === 'plain') {
        return normalizedValues.join(' ').includes(pattern.value);
      }
      return normalizedValues.some(function (value) {
        if (pattern.mode === 'prefix') return value.startsWith(pattern.value);
        if (pattern.mode === 'suffix') return value.endsWith(pattern.value);
        return value.includes(pattern.value);
      });
    }

    function getFilteredEntries() {
      const searchPattern = parseSearchPattern(state.searchQuery);
      let list = getCourseEntries();

      if (state.dictSubTab === 'likes') {
        list = getAllKnownEntries().filter(function (item) { return Boolean(state.likes[item.id]); });
      } else if (state.dictSubTab === 'mydicts' && state.selectedCustomDictId) {
        const dictObj = state.customDicts.find(function (d) { return d.id === state.selectedCustomDictId; });
        const ids = dictObj ? dictObj.wordIds : [];
        const all = getAllKnownEntries();
        list = ids.map(function (id) {
          return all.find(function (x) { return x.id === id; });
        }).filter(Boolean);
      }

      return list.filter(function (item) {
        if (state.dictSubTab === 'all' && state.catFilter !== 'all' && item.cat !== state.catFilter) {
          return false;
        }
        if (state.dictSubTab === 'all' && state.posFilter !== 'all' && item.pos !== state.posFilter) {
          return false;
        }
        if (!searchPattern.value) return true;
        if (state.searchDir === 'target_to_ui') {
          return matchesSearchValues([item.latin, item.cyrillic, item.ipa], searchPattern);
        }
        const uiText = (item.trMap && (item.trMap[state.uiLang] || item.trMap.ru || item.trMap.en)) || item.meaning || '';
        return matchesSearchValues([uiText], searchPattern);
      });
    }

    function commitPendingSearch() {
      if (searchDebounceTimer !== null) {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = null;
      }
      if (pendingSearchQuery !== null) {
        state.searchQuery = pendingSearchQuery;
        pendingSearchQuery = null;
      }
    }

    function disconnectWordListLoader() {
      if (wordListObserver) {
        wordListObserver.disconnect();
        wordListObserver = null;
      }
      if (wordListScrollHandler) {
        window.removeEventListener('scroll', wordListScrollHandler);
        wordListScrollHandler = null;
      }
    }

    function observeWordListEnd(mainStage, totalEntries) {
      disconnectWordListLoader();
      const sentinel = mainStage.querySelector('.word-list-sentinel');
      if (!sentinel) return;

      const loadNextBatch = function () {
        disconnectWordListLoader();
        visibleWordCount = Math.min(visibleWordCount + WORDS_PER_BATCH, totalEntries);
        renderDictionary(mainStage);
      };

      if ('IntersectionObserver' in window) {
        wordListObserver = new IntersectionObserver(function (observedEntries) {
          if (observedEntries.some(function (entry) { return entry.isIntersecting; })) {
            loadNextBatch();
          }
        }, { rootMargin: '0px 0px 120px 0px' });
        wordListObserver.observe(sentinel);
        return;
      }

      wordListScrollHandler = function () {
        if (sentinel.getBoundingClientRect().top <= window.innerHeight + 120) {
          loadNextBatch();
        }
      };
      window.addEventListener('scroll', wordListScrollHandler, {
        passive: true,
        signal: controller.signal,
      });
      wordListScrollHandler();
    }

    // =========================================================================
    // 7. RENDERING FUNCTIONS
    // =========================================================================
    // ---------- My collections: colors, icons, editing ----------
    function dictColor(d) { return DICT_COLORS.find(function (c) { return c.id === d.color; }) || DICT_COLORS[0]; }
    function dictStyle(d) { const c = dictColor(d); return '--dc:' + c.c + ';--dbg:' + c.bg; }
    function nextFreeColor() {
      const used = state.customDicts.map(function (d) { return d.color; });
      const free = DICT_COLORS.find(function (c) { return used.indexOf(c.id) === -1; });
      return (free || DICT_COLORS[state.customDicts.length % DICT_COLORS.length]).id;
    }
    function swatchRow(attr, selected) {
      return DICT_COLORS.map(function (c) {
        return '<button type="button" class="swatch ' + (c.id === selected ? 'on' : '') + '" ' + attr + '="' + c.id + '" style="background:' + c.c + '" aria-label="' + c.id + '"></button>';
      }).join('');
    }
    function wordsLabel(n) {
      if (state.uiLang !== 'ru') return n + ' ' + t('words_unit');
      const m100 = n % 100, m10 = n % 10;
      const w = (m100 > 10 && m100 < 20) ? 'слов' : (m10 === 1 ? 'слово' : (m10 >= 2 && m10 <= 4 ? 'слова' : 'слов'));
      return n + ' ' + w;
    }
    function entryTr(item) { return (item.trMap && (item.trMap[state.uiLang] || item.trMap.ru || item.trMap.en)) || item.meaning || ''; }

    function formatTranscription(value) {
      const transcription = String(value || '').trim();
      if (!transcription) return '';
      return transcription[0] === '[' && transcription[transcription.length - 1] === ']'
        ? transcription
        : '[' + transcription + ']';
    }

    function openDictEditSheet(dictId) {
      const d = state.customDicts.find(function (x) { return x.id === dictId; });
      if (!d) return;
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      let view = 'edit';
      let color = d.color;
      let icon = d.icon || '📚';
      const head = function (title) {
        return '<div class="sheet-grab"></div><div class="sheet-head"><h2 class="sheet-title">' + escapeHtml(title) + '</h2>' +
          '<button type="button" class="close-icon-btn" data-close-modal aria-label="Close">✕</button></div>';
      };
      function render() {
        if (view === 'edit') {
          backdrop.innerHTML = '<div class="modal-sheet">' + head(t('dict_edit')) +
            '<form class="form-stack" id="cd-edit-form">' +
              '<div><label class="field-label">' + escapeHtml(t('dict_rename')) + '</label><input class="field-input" name="name" required autocomplete="off" value="' + escapeHtml(d.name) + '"></div>' +
              '<div><label class="field-label">' + escapeHtml(t('dict_color')) + '</label><div class="swatch-row">' + swatchRow('data-edit-color', color) + '</div></div>' +
              '<div><label class="field-label">' + escapeHtml(t('dict_icon')) + '</label><div class="icon-row">' +
                DICT_ICONS.map(function (ic) { return '<button type="button" class="icon-pick ' + (ic === icon ? 'on' : '') + '" data-edit-icon="' + ic + '">' + ic + '</button>'; }).join('') +
              '</div></div>' +
              '<button type="submit" class="btn-submit-word" id="cd-save-btn" style="background:' + dictColor({ color: color }).c + '">' + escapeHtml(t('dict_save')) + '</button>' +
              '<button type="button" class="btn-danger-ghost" id="cd-delete">' + escapeHtml(t('dict_delete')) + '</button>' +
            '</form></div>';
          backdrop.querySelectorAll('[data-edit-color]').forEach(function (b) {
            b.addEventListener('click', function () {
              color = b.dataset.editColor;
              backdrop.querySelectorAll('[data-edit-color]').forEach(function (x) { x.classList.toggle('on', x === b); });
              backdrop.querySelector('#cd-save-btn').style.background = dictColor({ color: color }).c;
            });
          });
          backdrop.querySelectorAll('[data-edit-icon]').forEach(function (b) {
            b.addEventListener('click', function () {
              icon = b.dataset.editIcon;
              backdrop.querySelectorAll('[data-edit-icon]').forEach(function (x) { x.classList.toggle('on', x === b); });
            });
          });
          backdrop.querySelector('#cd-delete').addEventListener('click', function () { view = 'confirm'; render(); });
          backdrop.querySelector('#cd-edit-form').addEventListener('submit', function (e) {
            e.preventDefault();
            const name = String(new FormData(e.target).get('name') || '').trim();
            if (!name) return;
            const same = findDictByName(name);
            if (same && same.id !== d.id) { showToast(t('dict_dup')); return; }
            d.name = name; d.color = color; d.icon = icon;
            persist();
            backdrop.remove();
            renderDictionary(document.getElementById('main-stage'));
            showToast(t('dict_updated'));
          });
        } else {
          backdrop.innerHTML = '<div class="modal-sheet">' + head(d.name) +
            '<div class="confirm-text">' + escapeHtml(t('dict_delete_q')) + '</div>' +
            '<button type="button" class="btn-danger-solid" id="cd-confirm-del">' + escapeHtml(t('dict_delete_yes')) + '</button>' +
            '<button type="button" class="btn-danger-ghost" id="cd-cancel-del" style="color:var(--ink)">' + escapeHtml(t('dict_cancel')) + '</button></div>';
          backdrop.querySelector('#cd-cancel-del').addEventListener('click', function () { view = 'edit'; render(); });
          backdrop.querySelector('#cd-confirm-del').addEventListener('click', function () {
            state.customDicts = state.customDicts.filter(function (x) { return x.id !== d.id; });
            if (state.selectedCustomDictId === d.id) state.selectedCustomDictId = null;
            persist();
            backdrop.remove();
            renderDictionary(document.getElementById('main-stage'));
            showToast(t('dict_deleted'));
          });
        }
      }
      render();
      document.body.appendChild(backdrop);
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop || e.target.closest('[data-close-modal]')) backdrop.remove();
      });
    }

    function openWordPicker(dictId) {
      const d = state.customDicts.find(function (x) { return x.id === dictId; });
      if (!d) return;
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      backdrop.innerHTML = '<div class="modal-sheet" style="' + dictStyle(d) + '">' +
        '<div class="sheet-grab"></div><div class="sheet-head"><h2 class="sheet-title">' + escapeHtml(d.icon + ' ' + d.name) + '</h2>' +
        '<button type="button" class="close-icon-btn" data-close-modal aria-label="Close">✕</button></div>' +
        '<input type="search" class="field-input" id="pk-q" placeholder="' + escapeHtml(t('dict_find_ph')) + '" autocomplete="off" enterkeyhint="search">' +
        '<div class="pk-list" id="pk-list"></div>' +
        '<div class="pk-footer"><button type="button" class="pk-new" id="pk-new">' + escapeHtml(t('dict_new_word')) + '</button>' +
        '<button type="button" class="btn-submit-word" data-close-modal style="background:var(--dc);flex:1">' + escapeHtml(t('dict_done')) + '</button></div></div>';
      document.body.appendChild(backdrop);
      const listEl = backdrop.querySelector('#pk-list');
      function renderList() {
        const q = normText(backdrop.querySelector('#pk-q').value);
        const items = getAllKnownEntries().filter(function (w) {
          return !q || normText([w.latin, w.cyrillic, entryTr(w)].join(' ')).indexOf(q) !== -1;
        });
        listEl.innerHTML = items.map(function (w) {
          const on = d.wordIds.indexOf(w.id) !== -1;
          return '<button type="button" class="pk-row ' + (on ? 'on' : '') + '" data-pk="' + escapeHtml(w.id) + '">' +
            '<span class="pk-check">' + (on ? '✓' : '') + '</span>' +
            '<span class="pk-word"><b>' + escapeHtml(w.latin) + '</b>' + (w.cyrillic ? ' <i>' + escapeHtml(w.cyrillic) + '</i>' : '') + '</span>' +
            '<span class="pk-tr">' + escapeHtml(entryTr(w)) + '</span></button>';
        }).join('');
      }
      renderList();
      backdrop.querySelector('#pk-q').addEventListener('input', renderList);
      listEl.addEventListener('click', function (e) {
        const row = e.target.closest('[data-pk]');
        if (!row) return;
        const id = row.dataset.pk;
        if (d.wordIds.indexOf(id) !== -1) d.wordIds = d.wordIds.filter(function (x) { return x !== id; });
        else d.wordIds.unshift(id);
        persist();
        renderList();
        renderDictionary(document.getElementById('main-stage'));
      });
      backdrop.querySelector('#pk-new').addEventListener('click', function () { backdrop.remove(); openAddWordModal(); });
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop || e.target.closest('[data-close-modal]')) backdrop.remove();
      });
    }

    function renderDictionary(mainStage) {
      const dictionaryScreen = document.documentElement.dataset.dictionaryScreen;
      if (dictionaryScreen === 'review') {
        renderWordReviewScreen(mainStage);
        return;
      }

      const course = getCourse(state.activeCourseIso);
      const courseName = course.name[state.uiLang];
      const courseCode = getLanguageDisplayCode(course.iso).toUpperCase();
      const courseFlagCountryCode = COGNATE_FLAG_COUNTRY_CODES[course.iso];
      const courseFlagHtml = courseFlagCountryCode
        ? '<span class="dictionary-language-flag" aria-hidden="true"><svg viewBox="0 0 640 480"><use href="' + escapeHtml(COUNTRY_FLAGS_URL) + '#' + escapeHtml(courseFlagCountryCode) + '"></use></svg><span class="course-iso">' + escapeHtml(courseCode) + '</span></span>'
        : '<span class="dictionary-language-flag dictionary-language-flag-globe" aria-hidden="true">🌐<span class="course-iso">' + escapeHtml(courseCode) + '</span></span>';
      const dictionaryLanguageOptions = availableDatabaseCourses;
      const uiLangCode = t('ui_lang_code');
      const dual = isDualScript(course.iso);
      const entries = getFilteredEntries();
      const wordListKey = JSON.stringify([
        state.activeCourseIso,
        state.dictSubTab,
        state.selectedCustomDictId,
        state.searchQuery.trim().toLowerCase(),
        state.searchDir,
        state.catFilter,
        state.posFilter,
        state.uiLang
      ]);
      if (wordListKey !== renderedWordListKey) {
        renderedWordListKey = wordListKey;
        visibleWordCount = WORDS_PER_BATCH;
      }
      const visibleEntries = entries.slice(0, visibleWordCount);
      const hasMoreEntries = entries.length > visibleEntries.length;
      const searchInputValue = pendingSearchQuery === null ? state.searchQuery : pendingSearchQuery;
      const isTargetFirst = state.searchDir === 'target_to_ui';
      const searchPlaceholder = isTargetFirst ? (t('search_target_ph') + ': ' + courseName + '…') : t('search_ui_ph');
      const availableCogLangs = getAvailableCognateLangs(course.iso);
      const activeCogCount = state.enabledCognates.filter(function (iso) {
        return iso !== course.iso && availableCogLangs.indexOf(iso) !== -1;
      }).length;
      const totalSavedInDicts = state.customDicts.length;

      const categories = [
        { id: 'all', label: t('cat_all') },
        { id: 'basic', label: t('cat_basic') },
        { id: 'family', label: t('cat_family') },
        { id: 'nature', label: t('cat_nature') },
        { id: 'food', label: t('cat_food') },
        { id: 'home', label: t('cat_home') },
        { id: 'verbs', label: t('cat_verbs') }
      ];
      const posList = [
        { id: 'all', label: t('cat_all') },
        { id: 'noun', label: t('pos_noun') },
        { id: 'verb', label: t('pos_verb') },
        { id: 'pron', label: t('pos_pron') },
        { id: 'phrase', label: t('pos_phrase') },
        { id: 'adjective', label: t('pos_adjective') },
        { id: 'adverb', label: t('pos_adverb') },
        { id: 'numeral', label: t('pos_numeral') },
        { id: 'conjunction', label: t('pos_conjunction') }
      ];
      const filterCount = (state.catFilter !== 'all' ? 1 : 0) + (state.posFilter !== 'all' ? 1 : 0);
      const chip = function (attr, id, label, on) {
        return '<button type="button" class="cat-pill-btn ' + (on ? 'active' : '') + '" ' + attr + '="' + escapeHtml(id) + '">' + escapeHtml(label) + '</button>';
      };

      let bodyHtml = '';

      if (state.dictSubTab === 'mydicts' && !state.selectedCustomDictId) {
        if (!state.newDictColor) state.newDictColor = nextFreeColor();
        bodyHtml = '<div class="my-dicts-wrap">' +
          '<form class="cd-create" id="inline-create-dict-form">' +
            '<div class="cd-create-top">' +
              '<input type="text" name="dictName" placeholder="' + escapeHtml(t('new_dict_ph')) + '" required autocomplete="off">' +
              '<button type="submit" class="create-dict-btn">+ ' + escapeHtml(t('create_btn')) + '</button>' +
            '</div>' +
            '<div class="swatch-row" id="new-dict-swatches">' + swatchRow('data-new-color', state.newDictColor) + '</div>' +
          '</form>' +
          state.customDicts.map(function (d) {
            const preview = d.wordIds.slice(0, 3).map(function (id) {
              const w = getAllKnownEntries().find(function (x) { return x.id === id; });
              return w ? '<span class="cd-chip">' + escapeHtml(w.latin) + '</span>' : '';
            }).join('');
            return '<div class="cd-card" data-open-cdict="' + escapeHtml(d.id) + '" style="' + dictStyle(d) + '">' +
              '<div class="cd-icon">' + escapeHtml(d.icon || '📚') + '</div>' +
              '<div class="cd-main">' +
                '<div class="cd-name">' + escapeHtml(d.name) + '</div>' +
                '<div class="cd-count">' + escapeHtml(wordsLabel(d.wordIds.length)) + '</div>' +
                (preview ? '<div class="cd-preview">' + preview + (d.wordIds.length > 3 ? '<span class="cd-chip cd-more-chip">+' + (d.wordIds.length - 3) + '</span>' : '') + '</div>' : '') +
              '</div>' +
              '<button type="button" class="cd-more" data-edit-cdict="' + escapeHtml(d.id) + '" aria-label="' + escapeHtml(t('dict_edit')) + '">' +
                '<svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>' +
              '</button>' +
            '</div>';
          }).join('') +
        '</div>';
      } else {
        const activeCustomDict = state.dictSubTab === 'mydicts'
          ? state.customDicts.find(function (d) { return d.id === state.selectedCustomDictId; })
          : null;

        const emptyMsg = state.dictSubTab === 'likes'
          ? t('empty_likes')
          : (state.dictSubTab === 'mydicts' ? t('empty_custom_dict') : t('empty_list'));

        bodyHtml =
          (activeCustomDict ? (
            '<div class="cd-hero" style="' + dictStyle(activeCustomDict) + '">' +
              '<button type="button" class="back-dicts-btn" id="back-to-cdicts">' + escapeHtml(t('back_btn')) + '</button>' +
              '<div class="cd-hero-main"><span class="cd-hero-icon">' + escapeHtml(activeCustomDict.icon || '📚') + '</span>' +
                '<div style="min-width:0"><div class="cd-hero-name">' + escapeHtml(activeCustomDict.name) + '</div>' +
                '<div class="cd-hero-count">' + escapeHtml(wordsLabel(activeCustomDict.wordIds.length)) + '</div></div></div>' +
              '<button type="button" class="cd-hero-edit" id="cd-edit-current" aria-label="' + escapeHtml(t('dict_edit')) + '">✎</button>' +
            '</div>' +
            '<button type="button" class="cd-add-words-btn" id="cd-add-words" style="' + dictStyle(activeCustomDict) + '">+ ' + escapeHtml(t('dict_add_words')) + '</button>'
          ) : '') +

          '<div class="search-controls">' +
            '<div class="search-box-wrap' + (searchInputValue ? ' has-clear' : '') + '">' +
              '<span class="search-icon">' +
                '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">' +
                  '<circle cx="11" cy="11" r="7"/><path stroke-linecap="round" d="M20 20l-3.5-3.5"/>' +
                '</svg>' +
              '</span>' +
              '<input type="text" class="dict-search-input" id="dict-search-input" type="search" enterkeyhint="search" autocapitalize="off" spellcheck="false" value="' + escapeHtml(searchInputValue) + '" placeholder="' + escapeHtml(searchPlaceholder) + '" autocomplete="off">' +
              '<button type="button" class="search-help-btn" id="search-help-toggle" aria-label="' + escapeHtml(t('search_help_button')) + '" aria-expanded="false" aria-controls="search-help-panel">i</button>' +
              '<div class="search-help-panel" id="search-help-panel" role="dialog" aria-labelledby="search-help-title" hidden>' +
                '<div class="search-help-title" id="search-help-title">' + escapeHtml(t('search_help_title')) + '</div>' +
                '<div class="search-help-direction">' + escapeHtml(t('search_help_direction')) + '</div>' +
                '<div class="search-help-example"><code>A&lt;</code><span>' + escapeHtml(t('search_help_prefix')) + '</span></div>' +
                '<div class="search-help-example"><code>&gt;A</code><span>' + escapeHtml(t('search_help_suffix')) + '</span></div>' +
                '<div class="search-help-example"><code>&gt;abe&lt;</code><span>' + escapeHtml(t('search_help_contains')) + '</span></div>' +
                '<div class="search-help-example"><code>abe</code><span>' + escapeHtml(t('search_help_plain')) + '</span></div>' +
              '</div>' +
              (searchInputValue ? '<button type="button" class="clear-search-btn" id="clear-search-btn" aria-label="Clear">✕</button>' : '') +
              '<button type="button" class="dir-switch-btn" id="toggle-search-dir" title="' + escapeHtml(t('active_dir_hint')) + '">' +
                '<span class="dir-code">' + escapeHtml(isTargetFirst ? courseCode : uiLangCode) + '</span>' +
                '<span class="dir-swap-badge">⇄</span>' +
                '<span class="dir-code">' + escapeHtml(isTargetFirst ? uiLangCode : courseCode) + '</span>' +
              '</button>' +
            '</div>' +
          '</div>' +

          '<div class="filter-toolbar">' +
            (state.dictSubTab === 'all' ? (
              '<button type="button" class="btn-cognates-toggle btn-filter-toggle ' + (filterCount > 0 ? 'active' : '') + '" id="toggle-filter-panel" aria-expanded="' + state.filterPanelOpen + '">' +
                '<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 5h18l-7 8v6l-4-2v-4L3 5z"/></svg>' +
                '<span>' + escapeHtml(t('btn_filters')) + '</span>' +
                (filterCount > 0 ? '<span class="cog-count-dot">' + filterCount + '</span>' : '') +
                '<svg class="picker-toggle-chevron" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>' +
              '</button>'
            ) : '') +
            '<button type="button" class="btn-cognates-toggle ' + (activeCogCount > 0 ? 'active' : '') + '" id="toggle-cog-panel" aria-expanded="' + state.cogPanelOpen + '">' +
              '<span>' + escapeHtml(t('btn_cognates')) + '</span>' +
              '<span class="cog-count-dot">' + activeCogCount + '</span>' +
              '<svg class="picker-toggle-chevron" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>' +
            '</button>' +
          '</div>' +

          ((state.dictSubTab === 'all' && state.filterPanelOpen) ? (
            '<div class="cognate-picker-panel filter-panel" id="filter-panel">' +
              '<div class="fp-group"><div class="fp-label">' + escapeHtml(t('flt_topic')) + '</div><div class="fp-chips">' +
                categories.map(function (c) { return chip('data-cat-pill', c.id, c.label, state.catFilter === c.id); }).join('') +
              '</div></div>' +
              '<div class="fp-group"><div class="fp-label">' + escapeHtml(t('flt_pos')) + '</div><div class="fp-chips fp-pos-chips">' +
                posList.map(function (c) { return chip('data-pos-pill', c.id, c.label, state.posFilter === c.id); }).join('') +
              '</div></div>' +
              (filterCount > 0 ? '<button type="button" class="fp-reset" id="filter-reset">' + escapeHtml(t('flt_reset')) + '</button>' : '') +
            '</div>'
          ) : '') +

          '<div class="cognate-picker-panel" id="cog-picker-panel" ' + (state.cogPanelOpen ? '' : 'hidden') + '>' +
            '<div class="cog-picker-head">' +
              '<span class="cog-picker-title">' + escapeHtml(t('cog_panel_title')) + '</span>' +
              '<div class="cog-picker-actions">' +
                '<button type="button" id="cog-all-btn">' + escapeHtml(t('cog_select_all')) + '</button>' +
                '<button type="button" id="cog-none-btn">' + escapeHtml(t('cog_clear_all')) + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="cog-checkbox-grid">' +
              availableCogLangs.map(function (iso) {
                const lObj = getCognateLanguage(iso);
                const checked = state.enabledCognates.indexOf(iso) !== -1;
                return '<label class="cog-check-item ' + (checked ? 'checked' : '') + '">' +
                  '<input type="checkbox" data-cog-iso="' + escapeHtml(iso) + '" ' + (checked ? 'checked' : '') + '>' +
                  '<span class="cog-check-text">' +
                    '<span class="cog-check-name">' + escapeHtml(lObj.name[state.uiLang]) + '</span>' +
                    '<span class="cog-check-iso">' + escapeHtml(getLanguageDisplayCode(iso) + ' · ' + lObj.native) + '</span>' +
                  '</span>' +
                  (COGNATE_FLAG_COUNTRY_CODES[iso] ? '<span class="cog-check-flag" aria-hidden="true"><svg viewBox="0 0 640 480"><use href="' + escapeHtml(COUNTRY_FLAGS_URL) + '#' + COGNATE_FLAG_COUNTRY_CODES[iso] + '"></use></svg></span>' : '') +
                '</label>';
              }).join('') +
            '</div>' +
          '</div>' +

          '<div class="results-meta">' +
            '<span>' + escapeHtml(t('found_words')) + ': <b style="color:var(--ink)">' + entries.length + '</b></span>' +
          '</div>' +

          '<div class="word-list ' + (activeCustomDict ? 'dict-themed' : '') + '" style="' + (activeCustomDict ? dictStyle(activeCustomDict) : '') + '">' +
            (entries.length
              ? visibleEntries.map(function (item) { return renderWordCard(item, course); }).join('') +
                (hasMoreEntries ? '<div class="word-list-sentinel" aria-hidden="true"></div>' : '')
              : '<div class="empty-state">' + escapeHtml(emptyMsg) + '</div>') +
          '</div>';
      }

      const subnavHtml =
        '<div class="subnav-pills" role="tablist">' +
          '<button type="button" class="subnav-pill ' + (state.dictSubTab === 'all' ? 'active' : '') + '" data-subtab="all">' +
            '<span>' + escapeHtml(t('sub_all')) + '</span>' +
          '</button>' +
          '<button type="button" class="subnav-pill ' + (state.dictSubTab === 'mydicts' ? 'active' : '') + '" data-subtab="mydicts">' +
            '<span>' + escapeHtml(t('sub_mydicts')) + '</span>' +
            '<span class="subnav-badge">' + totalSavedInDicts + '</span>' +
          '</button>' +
        '</div>';
      document.getElementById('topbar-subnav').innerHTML = subnavHtml;
      mainStage.classList.remove('centered-view');
      mainStage.innerHTML =
        '<div class="dict-header">' +
          '<div class="dict-heading-copy">' +
            '<h1 class="dict-title">' + escapeHtml(t('dict_heading')) + '</h1>' +
            '<p class="dict-subtitle">' + escapeHtml(t('dict_subheading')) + '</p>' +
            '<div class="dictionary-language-switcher">' +
              '<button type="button" class="course-pill dictionary-language-toggle" id="dictionary-language-toggle" aria-label="' + escapeHtml(t('dict_language_label') + ': ' + courseName) + '" aria-expanded="' + state.dictionaryLanguagePickerOpen + '" aria-controls="dictionary-language-picker">' +
              courseFlagHtml +
                '<span class="course-label">' + escapeHtml(courseName) + '</span>' +
                '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>' +
              '</button>' +
              '<div class="dictionary-language-picker" id="dictionary-language-picker" ' + (state.dictionaryLanguagePickerOpen ? '' : 'hidden') + '>' +
                dictionaryLanguageOptions.map(function (language) {
                  const selected = language.iso === state.activeCourseIso;
                  const flagCountryCode = COGNATE_FLAG_COUNTRY_CODES[language.iso];
                  const flagHtml = flagCountryCode
                    ? '<span class="dictionary-language-flag" aria-hidden="true"><svg viewBox="0 0 640 480"><use href="' + escapeHtml(COUNTRY_FLAGS_URL) + '#' + escapeHtml(flagCountryCode) + '"></use></svg></span>'
                    : '<span class="dictionary-language-flag dictionary-language-flag-globe" aria-hidden="true">🌐</span>';
                  return '<button type="button" class="dictionary-language-option' + (selected ? ' active' : '') + '" data-dictionary-course="' + escapeHtml(language.iso) + '" aria-pressed="' + selected + '">' +
                    flagHtml +
                    '<span class="dictionary-language-option-name"><strong>' + escapeHtml(language.name[state.uiLang] || language.name.ru) + '</strong><small>' + escapeHtml(language.native) + '</small></span>' +
                    '<span class="dictionary-language-option-code">' + escapeHtml(getLanguageDisplayCode(language.iso).toUpperCase()) + '</span>' +
                  '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="dict-header-actions">' +
            '<a class="btn-review-words" href="' + escapeHtml(DICTIONARY_REVIEW_URL) + '">' +
              escapeHtml(t('btn_review_words')) +
              '<span class="review-pending-count" id="review-pending-count" ' + (Number(document.documentElement.dataset.dictionaryPendingCount) ? '' : 'hidden') + '>' +
                Number(document.documentElement.dataset.dictionaryPendingCount || 0) +
              '</span>' +
            '</a>' +
            '<button type="button" class="btn-add-word" id="open-add-modal">' + escapeHtml(t('btn_add_word')) + '</button>' +
          '</div>' +
        '</div>' +

        bodyHtml;

      observeWordListEnd(mainStage, entries.length);

      const searchInput = document.getElementById('dict-search-input');
      if (searchInput) {
        searchInput.addEventListener('input', function (e) {
          pendingSearchQuery = e.target.value;
          pendingSearchCursor = e.target.selectionStart;
          if (searchDebounceTimer !== null) clearTimeout(searchDebounceTimer);
          searchDebounceTimer = setTimeout(function () {
            const query = pendingSearchQuery;
            const cursor = pendingSearchCursor;
            const restoreFocus = document.activeElement === document.getElementById('dict-search-input');
            searchDebounceTimer = null;
            pendingSearchQuery = null;
            if (query === null) return;
            state.searchQuery = query;
            renderDictionary(mainStage);
            if (restoreFocus) {
              const nextInput = document.getElementById('dict-search-input');
              if (nextInput) {
                nextInput.focus();
                nextInput.setSelectionRange(cursor, cursor);
              }
            }
          }, SEARCH_DEBOUNCE_MS);
        });
      }

      const createDictForm = document.getElementById('inline-create-dict-form');
      if (createDictForm) {
        createDictForm.addEventListener('submit', function (e) {
          e.preventDefault();
          const fd = new FormData(e.target);
          const name = String(fd.get('dictName') || '').trim();
          if (!name) return;
          const sameName = findDictByName(name);
          if (sameName) {
            state.selectedCustomDictId = sameName.id;
            renderDictionary(mainStage);
            showToast(t('dict_dup'));
            return;
          }
          state.customDicts.unshift({ id: 'cd-' + Date.now(), name: name, color: state.newDictColor || nextFreeColor(), icon: '📚', wordIds: [] });
          state.newDictColor = null;
          persist();
          renderDictionary(mainStage);
          showToast(t('dict_created'));
        });
      }
    }

    function renderWordCard(item, activeCourse) {
      const cardCourse = getCourse(item.course || activeCourse.iso);
      const cardDual = isDualScript(cardCourse.iso);
      const uiTranslation = (item.trMap && (item.trMap[state.uiLang] || item.trMap.ru || item.trMap.en)) || item.meaning || '';
      const transcription = formatTranscription(item.ipa);
      const posLabel = item.pos ? t('pos_' + item.pos) : '';
      const posCardClass = {
        noun: 'pos-noun',
        verb: 'pos-verb',
        pron: 'pos-pronoun',
        phrase: 'pos-phrase',
        adjective: 'pos-adjective',
        adverb: 'pos-adverb',
        numeral: 'pos-numeral',
        conjunction: 'pos-conjunction'
      }[item.pos] || 'pos-unclassified';
      const isLiked = Boolean(state.likes[item.id]);
      const likeCount = (item.likes || 0) + (isLiked ? 1 : 0);

      const visibleCognates = state.enabledCognates
        .filter(function (iso) {
          if (iso === 'en') return Boolean(item.trMap && String(item.trMap.en || '').trim());
          if (iso === 'ru') return Boolean(item.trMap && String(item.trMap.ru || '').trim());
          return iso !== cardCourse.iso && item.cognates && item.cognates[iso];
        })
        .map(function (iso) {
          const data = iso === 'en' || iso === 'ru'
            ? { lat: item.trMap[iso], cyr: '' }
            : item.cognates[iso];
          return { iso: iso, lang: getCognateLanguage(iso), data: data };
        });

      const hasSecondary = (cardDual && item.cyrillic) || transcription;
      const scriptHtml =
        '<div class="wc-script-stack">' +
          '<div class="script-primary">' + escapeHtml(item.latin) + '</div>' +
          (hasSecondary ? (
            '<div class="script-secondary-row">' +
              (cardDual && item.cyrillic ? '<span class="script-secondary">' + escapeHtml(item.cyrillic) + '</span>' : '') +
              (transcription ? '<span class="script-ipa">' + escapeHtml(transcription) + '</span>' : '') +
            '</div>'
          ) : '') +
        '</div>';

      return (
        '<article class="word-card ' + posCardClass + '">' +
          '<div class="wc-top-bar">' +
            '<div class="wc-badges-left">' +
              ((cardCourse.iso !== state.activeCourseIso || state.dictSubTab === 'likes') ? '<span class="badge-lang">' + escapeHtml(cardCourse.name[state.uiLang] + ' (' + getLanguageDisplayCode(cardCourse.iso) + ')') + '</span>' : '') +
              (item.isNew ? '<span class="badge-new">New</span>' : '') +
            '</div>' +
            '<div class="wc-top-actions">' +
              '<button type="button" class="speak-circle-btn" data-speak-id="' + escapeHtml(item.id) + '" aria-label="Listen">' +
                '<svg width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">' +
                  '<path stroke-linecap="round" stroke-linejoin="round" d="M11 5L6 9H3v6h3l5 4V5z"/>' +
                  '<path stroke-linecap="round" stroke-linejoin="round" d="M15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14"/>' +
                '</svg>' +
              '</button>' +
              '<button type="button" class="dots-menu-btn" data-dots-id="' + escapeHtml(item.id) + '" aria-label="' + escapeHtml(t('more_actions')) + '" title="' + escapeHtml(t('more_actions')) + '">' +
                '<svg width="17" height="17" fill="currentColor" viewBox="0 0 24 24">' +
                  '<circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/>' +
                '</svg>' +
              '</button>' +
            '</div>' +
          '</div>' +

          scriptHtml +

          '<div class="wc-translation-line">' +
            '<span class="wc-translation-text">' + escapeHtml(uiTranslation) + '</span>' +
            (posLabel ? '<span class="pos-pill">' + escapeHtml(posLabel) + '</span>' : '') +
            state.customDicts.filter(function (d) { return d.wordIds.indexOf(item.id) !== -1; }).map(function (d) {
              return '<span class="dict-dot" style="' + dictStyle(d) + '" title="' + escapeHtml(d.name) + '"></span>';
            }).join('') +
          '</div>' +

          (visibleCognates.length ? (
            '<div class="wc-cognates-box">' +
              visibleCognates.map(function (cg) {
                const cogDual = isDualScript(cg.iso) && cg.data.cyr;
                return '<div class="wc-cog-item">' +
                  '<span class="wc-cog-lang">' + escapeHtml(cg.lang.name[state.uiLang] + ' (' + getLanguageDisplayCode(cg.iso) + ')') + '</span>' +
                  '<div class="wc-cog-val">' +
                    '<span class="wc-cog-lat">' + escapeHtml(cg.data.lat) + '</span>' +
                    (cogDual ? '<span class="wc-cog-cyr">· ' + escapeHtml(cg.data.cyr) + '</span>' : '') +
                  '</div>' +
                '</div>';
              }).join('') +
            '</div>'
          ) : '') +

          '<div class="wc-action-row">' +
            '<button type="button" class="action-btn like-btn ' + (isLiked ? 'liked' : '') + '" data-like-id="' + escapeHtml(item.id) + '" aria-pressed="' + isLiked + '" aria-label="' + escapeHtml(t('like_label')) + '">' +
              '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">' +
                '<path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>' +
              '</svg>' +
              '<span>' + likeCount + '</span>' +
            '</button>' +
          '</div>' +
        '</article>'
      );
    }

    // Three-dots Action Sheet: Save to custom dictionary / Report error
    function openWordActionsModal(entryId) {
      const entry = getAllKnownEntries().find(function (x) { return x.id === entryId; });
      if (!entry) return;

      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      let view = 'menu';
      let selectedReason = t('rep_r1');

      function renderSheet() {
        if (view === 'menu') {
          const inCurrentCustomDict = state.dictSubTab === 'mydicts' && state.selectedCustomDictId;
          backdrop.innerHTML =
            '<div class="modal-sheet">' +
              '<div class="sheet-grab"></div>' +
              '<div class="sheet-head">' +
                '<div>' +
                  '<h2 class="sheet-title">' + escapeHtml(entry.latin + (entry.ipa ? ' ' + entry.ipa : '')) + '</h2>' +
                  '<div style="font-size:12px;font-weight:600;color:var(--muted)">' + escapeHtml((entry.trMap && (entry.trMap[state.uiLang] || entry.trMap.ru)) || '') + '</div>' +
                '</div>' +
                '<button type="button" class="close-icon-btn" data-close-modal aria-label="Close">✕</button>' +
              '</div>' +
              '<div class="sheet-menu-list">' +
                '<button type="button" class="sheet-menu-item" id="act-open-save">' +
                  '<span class="sheet-menu-ico">📚</span>' +
                  '<div>' +
                    '<div class="sheet-menu-title">' + escapeHtml(t('act_save_dict')) + '</div>' +
                    '<div class="sheet-menu-sub">' + escapeHtml(t('act_save_dict_sub')) + '</div>' +
                  '</div>' +
                '</button>' +
                (inCurrentCustomDict ? (
                  '<button type="button" class="sheet-menu-item danger" id="act-remove-from-current">' +
                    '<span class="sheet-menu-ico">🗑️</span>' +
                    '<div>' +
                      '<div class="sheet-menu-title" style="color:#e11d48">' + escapeHtml(t('act_remove_dict')) + '</div>' +
                      '<div class="sheet-menu-sub">' + escapeHtml(t('act_remove_dict_sub')) + '</div>' +
                    '</div>' +
                  '</button>'
                ) : '') +
                '<button type="button" class="sheet-menu-item danger" id="act-open-report">' +
                  '<span class="sheet-menu-ico">🚩</span>' +
                  '<div>' +
                    '<div class="sheet-menu-title" style="color:#e11d48">' + escapeHtml(t('act_report')) + '</div>' +
                    '<div class="sheet-menu-sub">' + escapeHtml(t('act_report_sub')) + '</div>' +
                  '</div>' +
                '</button>' +
              '</div>' +
            '</div>';

          backdrop.querySelector('#act-open-save').addEventListener('click', function () { view = 'save'; renderSheet(); });
          backdrop.querySelector('#act-open-report').addEventListener('click', function () { view = 'report'; renderSheet(); });
          const remBtn = backdrop.querySelector('#act-remove-from-current');
          if (remBtn) {
            remBtn.addEventListener('click', function () {
              const d = state.customDicts.find(function (x) { return x.id === state.selectedCustomDictId; });
              if (d) d.wordIds = d.wordIds.filter(function (id) { return id !== entryId; });
              persist();
              backdrop.remove();
              renderDictionary(document.getElementById('main-stage'));
              showToast(t('removed_from_dict'));
            });
          }
        } else if (view === 'save') {
          backdrop.innerHTML =
            '<div class="modal-sheet">' +
              '<div class="sheet-grab"></div>' +
              '<div class="sheet-head">' +
                '<h2 class="sheet-title">' + escapeHtml(t('save_dict_title')) + '</h2>' +
                '<button type="button" class="close-icon-btn" data-close-modal aria-label="Close">✕</button>' +
              '</div>' +
              '<div class="sheet-menu-list">' +
                state.customDicts.map(function (d) {
                  const hasWord = d.wordIds.indexOf(entryId) !== -1;
                  return '<button type="button" class="sheet-menu-item" data-toggle-save-dict="' + escapeHtml(d.id) + '" style="' + (hasWord ? 'border-color:#7E42F5;background:var(--soft)' : '') + '">' +
                    '<span class="sheet-menu-ico">' + (hasWord ? '✓' : '📖') + '</span>' +
                    '<div style="flex:1;min-width:0">' +
                      '<div class="sheet-menu-title">' + escapeHtml(d.name) + '</div>' +
                      '<div class="sheet-menu-sub">' + escapeHtml(wordsLabel(d.wordIds.length)) + '</div>' +
                    '</div>' +
                  '</button>';
                }).join('') +
              '</div>' +
              '<form class="create-dict-row" id="modal-new-dict-form" style="box-shadow:none;padding:4px 0 0;border:0">' +
                '<input type="text" name="name" placeholder="' + escapeHtml(t('new_dict_ph')) + '" required autocomplete="off">' +
                '<button type="submit" class="create-dict-btn">+ ' + escapeHtml(t('create_btn')) + '</button>' +
              '</form>' +
            '</div>';

          backdrop.querySelectorAll('[data-toggle-save-dict]').forEach(function (btn) {
            btn.addEventListener('click', function () {
              const d = state.customDicts.find(function (x) { return x.id === btn.dataset.toggleSaveDict; });
              if (!d) return;
              if (d.wordIds.indexOf(entryId) !== -1) {
                d.wordIds = d.wordIds.filter(function (id) { return id !== entryId; });
                persist();
                renderDictionary(document.getElementById('main-stage'));
                renderSheet();
                showToast(t('removed_from_dict'));
              } else {
                d.wordIds.unshift(entryId);
                persist();
                renderDictionary(document.getElementById('main-stage'));
                renderSheet();
                showToast(t('saved_to_dict') + ' «' + d.name + '» ✓');
              }
            });
          });

          backdrop.querySelector('#modal-new-dict-form').addEventListener('submit', function (e) {
            e.preventDefault();
            const fd = new FormData(e.target);
            const name = String(fd.get('name') || '').trim();
            if (!name) return;
            const sameName = findDictByName(name);
            if (sameName) {
              if (sameName.wordIds.indexOf(entryId) === -1) sameName.wordIds.unshift(entryId);
              persist();
              renderDictionary(document.getElementById('main-stage'));
              renderSheet();
              showToast(t('saved_to_dict') + ' «' + sameName.name + '» ✓');
              return;
            }
            state.customDicts.unshift({ id: 'cd-' + Date.now(), name: name, color: nextFreeColor(), icon: '📚', wordIds: [entryId] });
            persist();
            renderDictionary(document.getElementById('main-stage'));
            renderSheet();
            showToast(t('saved_to_dict') + ' «' + name + '» ✓');
          });
        } else if (view === 'report') {
          const reasons = [t('rep_r1'), t('rep_r2'), t('rep_r3'), t('rep_r4')];
          backdrop.innerHTML =
            '<div class="modal-sheet">' +
              '<div class="sheet-grab"></div>' +
              '<div class="sheet-head">' +
                '<div>' +
                  '<h2 class="sheet-title">' + escapeHtml(t('report_title')) + '</h2>' +
                  '<div style="font-size:12px;font-weight:700;color:var(--muted)">' + escapeHtml(entry.latin + (entry.ipa ? ' ' + entry.ipa : '')) + '</div>' +
                '</div>' +
                '<button type="button" class="close-icon-btn" data-close-modal aria-label="Close">✕</button>' +
              '</div>' +
              '<div style="font-size:12px;font-weight:600;color:var(--ink-2)">' + escapeHtml(t('report_sub')) + '</div>' +
              '<div class="reason-chips">' +
                reasons.map(function (r) {
                  return '<button type="button" class="reason-chip ' + (selectedReason === r ? 'selected' : '') + '" data-pick-reason="' + escapeHtml(r) + '">' + escapeHtml(r) + '</button>';
                }).join('') +
              '</div>' +
              '<form class="form-stack" id="report-word-form">' +
                '<input class="field-input" name="note" placeholder="' + escapeHtml(t('rep_comment_ph')) + '" autocomplete="off">' +
                '<button type="submit" class="btn-submit-word">' + escapeHtml(t('rep_send')) + '</button>' +
              '</form>' +
            '</div>';

          backdrop.querySelectorAll('[data-pick-reason]').forEach(function (chip) {
            chip.addEventListener('click', function () {
              selectedReason = chip.dataset.pickReason;
              renderSheet();
            });
          });

          backdrop.querySelector('#report-word-form').addEventListener('submit', function (e) {
            e.preventDefault();
            const fd = new FormData(e.target);
            const note = String(fd.get('note') || '').trim();
            state.reports.unshift({
              id: 'rep-' + Date.now(),
              wordId: entryId,
              word: entry.latin,
              reason: selectedReason,
              note: note,
              createdAt: new Date().toISOString()
            });
            persist();
            backdrop.remove();
            showToast(t('rep_sent_toast'));
          });
        }
      }

      renderSheet();
      document.body.appendChild(backdrop);
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop || e.target.closest('[data-close-modal]')) {
          backdrop.remove();
        }
      });
    }

    function openAddWordModal() {
      const course = getCourse(state.activeCourseIso);
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      backdrop.innerHTML =
        '<div class="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="add-word-title">' +
          '<div class="sheet-grab"></div>' +
          '<div class="sheet-head"><h2 class="sheet-title" id="add-word-title">' +
            escapeHtml(t('modal_title') + ' · ' + course.name[state.uiLang]) +
          '</h2><button type="button" class="close-icon-btn" data-close-modal aria-label="Close">✕</button></div>' +
          '<form class="form-stack" id="new-word-form">' +
            '<div><label class="field-label">' + escapeHtml(t('lbl_lat')) + '</label>' +
              '<input class="field-input" name="latin" required maxlength="200" placeholder="' + escapeHtml(t('ph_lat')) + '" autocomplete="off"></div>' +
            '<div><label class="field-label">' + escapeHtml(t('lbl_cyr')) + '</label>' +
              '<input class="field-input" name="cyrillic" maxlength="200" placeholder="' + escapeHtml(t('ph_cyr')) + '" autocomplete="off"></div>' +
            '<div><label class="field-label">' + escapeHtml(t('lbl_tr')) + '</label>' +
              '<input class="field-input" name="translation" required maxlength="500" placeholder="' + escapeHtml(t('ph_tr')) + '" autocomplete="off"></div>' +
            '<div class="dictionary-add-note">' + escapeHtml(t('word_submitted')) + '</div>' +
            '<button type="submit" class="btn-submit-word">' + escapeHtml(t('btn_submit')) + '</button>' +
          '</form>' +
        '</div>';
      document.body.appendChild(backdrop);

      const form = backdrop.querySelector('#new-word-form');
      const latinInput = form.querySelector('[name="latin"]');
      latinInput.focus();
      backdrop.addEventListener('click', function (event) {
        if (event.target === backdrop || event.target.closest('[data-close-modal]')) backdrop.remove();
      });
      form.addEventListener('submit', async function (event) {
        event.preventDefault();
        const values = new FormData(form);
        const word = String(values.get('latin') || '').trim();
        const translation = String(values.get('translation') || '').trim();
        const duplicate = findDuplicateWord(word, translation, state.activeCourseIso);
        if (duplicate) {
          backdrop.remove();
          state.dictSubTab = 'all';
          state.catFilter = 'all';
          state.searchDir = 'target_to_ui';
          state.searchQuery = duplicate.latin;
          renderAll();
          showToast(t('toast_dup'));
          return;
        }

        const submitButton = form.querySelector('[type="submit"]');
        submitButton.disabled = true;
        try {
          const result = await requestDictionaryJson(DICTIONARY_SUBMISSIONS_URL, {
            method: 'POST',
            body: JSON.stringify({
              language: state.activeCourseIso,
              word: word,
              word_alt: String(values.get('cyrillic') || '').trim(),
              translation: translation,
              translation_language: state.uiLang
            })
          });
          setPendingSubmissionCount(result.pending_count);
          backdrop.remove();
          showToast(t('word_submitted'));
        } catch (error) {
          submitButton.disabled = false;
          showToast(error.message || t('review_error'));
        }
      });
    }

    function renderAll() {
      document.documentElement.lang = state.uiLang;
      document.documentElement.dir = state.uiLang === 'fa' ? 'rtl' : 'ltr';
      document.getElementById('xp-val').textContent = state.xp + ' XP';
      document.getElementById('streak-val').textContent = state.streak;

      document.querySelectorAll('.lang-seg button').forEach(function (btn) {
        btn.setAttribute('aria-pressed', String(btn.dataset.lang === state.uiLang));
      });

      document.querySelectorAll('[data-i]').forEach(function (el) {
        el.textContent = t(el.dataset.i);
      });

      document.querySelectorAll('.bnav-btn[data-tab]').forEach(function (btn) {
        btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
      });

      const mainStage = document.getElementById('main-stage');
      if (state.activeTab !== 'dictionary') document.getElementById('topbar-subnav').innerHTML = '';
      if (state.activeTab === 'dictionary') {
        renderDictionary(mainStage);
      } else {
        mainStage.classList.add('centered-view');
        mainStage.innerHTML =
          '<section class="placeholder-card">' +
            '<img class="placeholder-emblem aria-logo-img" alt="Aria">' +
            '<span class="badge-new" style="font-size:12px;padding:5px 12px;border-radius:99px">' + escapeHtml(t('placeholder_badge')) + '</span>' +
            '<h1 class="dict-title" style="font-size:23px">' + escapeHtml(t('tab_' + state.activeTab)) + '</h1>' +
            '<p class="dict-subtitle" style="max-width:290px;font-size:13px">' + escapeHtml(t('placeholder_hint')) + '</p>' +
          '</section>';
      }
      applyAriaLogos();
    }

    // =========================================================================
    // 8. GLOBAL EVENT DELEGATION & SAFE BOOTSTRAP
    // =========================================================================
    document.addEventListener('click', function (e) {
      if (
        state.dictionaryLanguagePickerOpen
        && !e.target.closest('.dictionary-language-switcher')
      ) {
        state.dictionaryLanguagePickerOpen = false;
        const languagePicker = document.getElementById('dictionary-language-picker');
        const languageToggle = document.getElementById('dictionary-language-toggle');
        if (languagePicker) languagePicker.hidden = true;
        if (languageToggle) languageToggle.setAttribute('aria-expanded', 'false');
      }

      if (e.target.closest('#dictionary-language-toggle')) {
        state.dictionaryLanguagePickerOpen = !state.dictionaryLanguagePickerOpen;
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      const dictionaryLanguageOption = e.target.closest(
        '.dictionary-language-option[data-dictionary-course]',
      );
      if (dictionaryLanguageOption) {
        state.activeCourseIso = dictionaryLanguageOption.dataset.dictionaryCourse;
        state.dictionaryLanguagePickerOpen = false;
        state.dictSubTab = 'all';
        state.selectedCustomDictId = null;
        persist();
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      const searchHelpToggle = e.target.closest('#search-help-toggle');
      const searchHelpPanel = document.getElementById('search-help-panel');
      if (searchHelpToggle && searchHelpPanel) {
        searchHelpPanel.hidden = !searchHelpPanel.hidden;
        searchHelpToggle.setAttribute('aria-expanded', String(!searchHelpPanel.hidden));
        return;
      }
      if (searchHelpPanel && !searchHelpPanel.hidden && !e.target.closest('.search-box-wrap')) {
        searchHelpPanel.hidden = true;
        const toggle = document.getElementById('search-help-toggle');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
      }

      const tabBtn = e.target.closest('.bnav-btn[data-tab]');
      if (tabBtn) { commitPendingSearch(); state.activeTab = tabBtn.dataset.tab; renderAll(); return; }

      const subTabBtn = e.target.closest('[data-subtab]');
      if (subTabBtn) {
        state.dictSubTab = subTabBtn.dataset.subtab;
        state.selectedCustomDictId = null;
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      if (e.target.closest('#open-add-modal')) { openAddWordModal(); return; }

      const editCdictBtn = e.target.closest('[data-edit-cdict]');
      if (editCdictBtn) { openDictEditSheet(editCdictBtn.dataset.editCdict); return; }
      if (e.target.closest('#cd-edit-current')) { openDictEditSheet(state.selectedCustomDictId); return; }
      if (e.target.closest('#cd-add-words')) { openWordPicker(state.selectedCustomDictId); return; }
      const newColorBtn = e.target.closest('[data-new-color]');
      if (newColorBtn) {
        state.newDictColor = newColorBtn.dataset.newColor;
        document.querySelectorAll('[data-new-color]').forEach(function (x) { x.classList.toggle('on', x === newColorBtn); });
        return;
      }

      const delCdictBtn = e.target.closest('[data-del-cdict]');
      if (delCdictBtn) {
        e.stopPropagation();
        const id = delCdictBtn.dataset.delCdict;
        state.customDicts = state.customDicts.filter(function (d) { return d.id !== id; });
        if (state.selectedCustomDictId === id) state.selectedCustomDictId = null;
        persist();
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      const openCdictCard = e.target.closest('[data-open-cdict]');
      if (openCdictCard) {
        state.selectedCustomDictId = openCdictCard.dataset.openCdict;
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      if (e.target.closest('#back-to-cdicts')) {
        state.selectedCustomDictId = null;
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      if (e.target.closest('#clear-search-btn')) {
        commitPendingSearch();
        state.searchQuery = '';
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      if (e.target.closest('#toggle-search-dir')) {
        state.searchDir = state.searchDir === 'target_to_ui' ? 'ui_to_target' : 'target_to_ui';
        persist();
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      if (e.target.closest('#toggle-filter-panel')) {
        state.filterPanelOpen = !state.filterPanelOpen;
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      if (e.target.closest('#filter-reset')) {
        state.catFilter = 'all';
        state.posFilter = 'all';
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      const posPill = e.target.closest('[data-pos-pill]');
      if (posPill) {
        state.posFilter = posPill.dataset.posPill;
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      const catPill = e.target.closest('[data-cat-pill]');
      if (catPill) {
        state.catFilter = catPill.dataset.catPill;
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      if (e.target.closest('#toggle-cog-panel')) {
        state.cogPanelOpen = !state.cogPanelOpen;
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      if (e.target.closest('#cog-all-btn')) {
        state.enabledCognates = getAvailableCognateLangs(state.activeCourseIso);
        persist();
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      if (e.target.closest('#cog-none-btn')) {
        state.enabledCognates = [];
        persist();
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      const speakBtn = e.target.closest('[data-speak-id]');
      if (speakBtn) {
        const entry = getAllKnownEntries().find(function (x) { return x.id === speakBtn.dataset.speakId; });
        if (entry) speakEntry(entry, speakBtn);
        return;
      }

      const likeBtn = e.target.closest('[data-like-id]');
      if (likeBtn) {
        const id = likeBtn.dataset.likeId;
        state.likes[id] = !state.likes[id];
        if (navigator.vibrate) { try { navigator.vibrate(8); } catch (err) {} }
        persist();
        renderDictionary(document.getElementById('main-stage'));
        return;
      }

      const dotsBtn = e.target.closest('[data-dots-id]');
      if (dotsBtn) {
        openWordActionsModal(dotsBtn.dataset.dotsId);
        return;
      }

    }, { signal: controller.signal });

    document.addEventListener('change', function (e) {
      const cb = e.target.closest('input[type="checkbox"][data-cog-iso]');
      if (!cb) return;
      const iso = cb.dataset.cogIso;
      if (cb.checked) {
        if (state.enabledCognates.indexOf(iso) === -1) state.enabledCognates.push(iso);
      } else {
        state.enabledCognates = state.enabledCognates.filter(function (x) { return x !== iso; });
      }
      persist();
      renderDictionary(document.getElementById('main-stage'));
    }, { signal: controller.signal });

    renderAll();
    return () => {
      controller.abort();
      if (wordListObserver) wordListObserver.disconnect();
    };
}
