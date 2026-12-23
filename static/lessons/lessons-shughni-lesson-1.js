(function () {
  function $(id) { return document.getElementById(id); }
  function T(ru, tj, en, fa) { return { ru: ru, tj: tj, en: en, fa: fa }; }
  var lang = 'ru';
  try { var saved = localStorage.getItem('aria-lang'); if (saved && /^(ru|tj|en|fa)$/.test(saved)) lang = saved; } catch (e) {}
  function L(o) { return typeof o === 'string' ? o : (o[lang] || o.ru); }
  function bi(lat, cyr) { return '<span class="bi"><span class="lat">' + lat + '</span>' + (cyr ? '<span class="cyr">' + cyr + '</span>' : '') + '</span>'; }

  /* Interface strings */
  var UI = {
    stuck: T('Застряли?', 'Душворӣ?', 'Stuck?', 'گیر کرده‌اید؟'),
    theory: T('Теория', 'Назария', 'Theory', 'نظریه'),
    practice: T('Практика', 'Машқ', 'Practice', 'تمرین'),
    step: T('Шаг', 'Қадам', 'Step', 'گام'),
    of: T('из', 'аз', 'of', 'از'),
    next: T('Продолжить', 'Идома', 'Continue', 'ادامه'),
    check: T('Проверить', 'Санҷидан', 'Check', 'بررسی'),
    retry: T('Попробовать снова', 'Бори дигар кӯшиш кунед', 'Try again', 'دوباره تلاش کنید'),
    restart: T('Пройти ещё раз', 'Бори дигар гузаштан', 'Restart lesson', 'شروع دوباره درس'),
    great: T('Невероятная работа!', 'Кори аъло!', 'Great work!', 'عالی بود!'),
    wrong: T('Не совсем так', 'Комилан дуруст нест', 'Not quite', 'کاملاً درست نیست'),
    whyOpen: T('Хотите узнать почему?', 'Мехоҳед бидонед, чаро?', 'Want to know why?', 'می‌خواهید دلیلش را بدانید؟'),
    whyClose: T('Скрыть объяснение', 'Пинҳон кардани шарҳ', 'Hide explanation', 'پنهان کردن توضیح'),
    hintTitle: T('Подсказка к шагу', 'Кӯмак барои қадам', 'Hint for this step', 'راهنمای این گام'),
    gotIt: T('Понятно', 'Фаҳмо', 'Got it', 'متوجه شدم'),
    exitTitle: T('Выйти из урока?', 'Аз дарс мебароед?', 'Leave the lesson?', 'از درس خارج می‌شوید؟'),
    exitText: T('Прогресс этого прохождения не сохранится. Вы можете остаться или выйти из урока.', 'Пешрафти ин гузариш нигоҳ дошта намешавад. Шумо метавонед бимонед ё аз дарс бароед.', 'Progress from this run will not be saved. You can stay or leave the lesson.', 'پیشرفت این دور ذخیره نمی‌شود. می‌توانید بمانید یا از درس خارج شوید.'),
    stay: T('Остаться в уроке', 'Дар дарс мондан', 'Stay in the lesson', 'ماندن در درس'),
    startOver: T('Начать заново', 'Аз нав оғоз кардан', 'Start over', 'شروع از اول'),
    finishTitle: T('Урок пройден!', 'Дарс анҷом ёфт!', 'Lesson complete!', 'درس تمام شد!'),
    finishSub: T('Вы узнали алфавит, звуки и правила чтения, а также первые слова и фразы на шугнанском.', 'Шумо алифбо, овозҳо ва қоидаҳои хониш ҳамчунин калимаҳо ва ибораҳои аввалини шуғнониро омӯхтед.', 'You learned the alphabet, the sounds and reading rules, and your first Shughni words and phrases.', 'الفبا، صداها و قواعد خواندن و نیز اولین واژه‌ها و عبارت‌های شغنانی را یاد گرفتید.'),
    xp: T('Опыт', 'Таҷриба', 'Experience', 'تجربه'),
    firstTry: T('С первой попытки', 'Бо бори аввал', 'First try', 'در تلاش اول'),
    learned: T('Вы выучили', 'Шумо омӯхтед', 'You learned', 'یاد گرفتید'),
    slotAria: T('Место для ответа', 'Ҷои ҷавоб', 'Answer slot', 'جای پاسخ'),
    resetAria: T('Сбросить ответ', 'Тоза кардани ҷавоб', 'Clear answer', 'پاک کردن پاسخ'),
    exitAria: T('Выйти из урока', 'Баромадан аз дарс', 'Leave the lesson', 'خروج از درس'),
    progressAria: T('Прогресс урока', 'Пешрафти дарс', 'Lesson progress', 'پیشرفت درس'),
    matchDesc: T('Нажмите на вариант внизу, чтобы поставить его в пустое окошко. Нажмите на окошко, чтобы убрать ответ.', 'Варианти поёнро пахш кунед, то ба ҷои холӣ гузошта шавад. Ба ҷой пахш кунед, то ҷавоб гирифта шавад.', 'Tap an option below to put it in an empty slot. Tap a slot to remove the answer.', 'روی گزینهٔ پایین بزنید تا در جای خالی قرار بگیرد. برای برداشتن پاسخ روی جای خالی بزنید.')
  };
  function U(k) { return L(UI[k]); }

  /* Shared meanings */
  var W = {
    hello: T('здравствуйте', 'салом', 'hello', 'سلام'),
    bye: T('до свидания', 'худоҳофиз', 'goodbye', 'خداحافظ'),
    howare: T('как дела?', 'ҳолатон чӣ хел?', 'how are you?', 'حال شما چطور است؟'),
    fine: T('я хорошо', 'ман хубам', 'I am fine', 'من خوبم'),
    myname: T('меня зовут …', 'номи ман …', 'my name is …', 'اسم من … است'),
    yourname: T('как вас зовут?', 'номи шумо чист?', 'what is your name?', 'اسم شما چیست؟'),
    fromru: T('я из России', 'ман аз Русия', 'I am from Russia', 'من اهل روسیه هستم'),
    nice: T('рад познакомиться', 'аз шиносоӣ бо шумо шодам', 'nice to meet you', 'از آشنایی با شما خوشحالم'),
    dontund: T('я не понимаю', 'ман намефаҳмам', 'I do not understand', 'متوجه نمی‌شوم'),
    yes: T('да', 'ҳа', 'yes', 'بله'),
    no: T('нет', 'не', 'no', 'نه'),
    thanks: T('спасибо', 'ташаккур', 'thank you', 'ممنون'),
    welcome: T('пожалуйста, не за что', 'намеарзад', 'you are welcome', 'خواهش می‌کنم'),
    please: T('пожалуйста (в просьбе)', 'лутфан (дар хоҳиш)', 'please (when asking)', 'لطفاً (هنگام درخواست)'),
    sorry: T('извините', 'бубахшед', 'sorry', 'ببخشید'),
    water: T('вода', 'об', 'water', 'آب'),
    mother: T('мать', 'модар', 'mother', 'مادر'),
    head: T('голова', 'сар', 'head', 'سر'),
    liver: T('печень', 'ҷигар', 'liver', 'جگر'),
    far: T('далёкий', 'дур', 'far', 'دور'),
    ear: T('ухо', 'гӯш', 'ear', 'گوش'),
    with_: T('с (вместе с)', 'бо', 'with', 'با'),
    news: T('новость', 'хабар', 'news', 'خبر'),
    where: T('где?', 'дар куҷо?', 'where?', 'کجا؟'),
    grandfather: T('дед', 'бобо', 'grandfather', 'پدربزرگ'),
    how: T('как?', 'чӣ тавр?', 'how?', 'چطور؟'),
    tea: T('чай', 'чой', 'tea', 'چای'),
    river: T('река, море', 'дарё, баҳр', 'river, sea', 'رود، دریا'),
    sharp: T('острый', 'тез', 'sharp', 'تیز'),
    thought: T('мысль', 'андеша', 'thought', 'فکر'),
    flatbread: T('лепёшка', 'нон', 'flatbread', 'نان'),
    horse: T('конь', 'асп', 'horse', 'اسب'),
    seven: T('семь', 'ҳафт', 'seven', 'هفت'),
    love: T('любовь', 'муҳаббат', 'love', 'عشق'),
    tongue: T('язык', 'забон', 'language', 'زبان'),
    july: T('июль', 'июл', 'July', 'ژوئیه'),
    thing: T('вещь', 'чиз', 'thing', 'چیز'),
    memory: T('память', 'хотира', 'memory', 'حافظه'),
    hot: T('горячий', 'гарм', 'hot', 'داغ'),
    leave: T('оставлять', 'гузоштан', 'to leave', 'ترک کردن'),
    wish: T('желание', 'орзу', 'wish', 'آرزو'),
    inlove: T('влюблённый', 'ошиқ', 'in love', 'عاشق'),
    curtain: T('занавеска', 'парда', 'curtain', 'پرده'),
    colour: T('цвет', 'ранг', 'colour', 'رنگ'),
    good: T('хороший', 'хуб', 'good', 'خوب'),
    bad: T('плохой', 'бад', 'bad', 'بد'),
    in_: T('в', 'дар', 'in, to', 'در'),
    son: T('сын', 'писар', 'son', 'پسر'),
    wife: T('жена', 'зан', 'wife', 'همسر'),
    animal: T('животное', 'ҳайвон', 'animal', 'حیوان'),
    mare: T('кобыла', 'байтал', 'mare', 'مادیان'),
    woman: T('женщина', 'зан', 'woman', 'زن'),
    air: T('воздух', 'ҳаво', 'air', 'هوا'),
    south: T('юг', 'ҷануб', 'south', 'جنوب')
  };
  function rowMeanings() { return Array.prototype.slice.call(arguments); }

  /* Speech-bubble illustration */
  function bubbles(a, b) {
    var fa = a.length > 10 ? 13 : 17, fb = b.length > 10 ? 13 : 17;
    return '<svg width="272" height="112" viewBox="0 0 272 112" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">' +
      '<defs><linearGradient id="g1" x1="0" y1="0" x2="272" y2="112" gradientUnits="userSpaceOnUse"><stop stop-color="#35BDF8"/><stop offset="0.5" stop-color="#5865F2"/><stop offset="1" stop-color="#7E42F5"/></linearGradient></defs>' +
      '<rect x="6" y="8" width="150" height="56" rx="20" fill="url(#g1)"/><path d="M34 62 L26 84 L56 64 Z" fill="#5865F2"/>' +
      '<text x="81" y="42" text-anchor="middle" fill="#FFFFFF" font-family="Manrope, Noto Sans, sans-serif" font-weight="800" font-size="' + fa + '">' + a + '</text>' +
      '<rect x="116" y="44" width="150" height="56" rx="20" fill="#FFFFFF" stroke="#C7CCF8" stroke-width="2"/><path d="M240 98 L248 108 L220 98 Z" fill="#FFFFFF" stroke="#C7CCF8" stroke-width="2" stroke-linejoin="round"/>' +
      '<text x="191" y="78" text-anchor="middle" fill="#3C35A8" font-family="Manrope, Noto Sans, sans-serif" font-weight="800" font-size="' + fb + '">' + b + '</text></svg>';
  }
  function tiles(list) {
    var out = '<svg width="272" height="96" viewBox="0 0 272 96" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true"><defs><linearGradient id="g2" x1="0" y1="0" x2="272" y2="96" gradientUnits="userSpaceOnUse"><stop stop-color="#35BDF8"/><stop offset="0.5" stop-color="#5865F2"/><stop offset="1" stop-color="#7E42F5"/></linearGradient></defs>';
    list.forEach(function (ch, k) {
      var x = 6 + k * 92;
      out += k === 0
        ? '<rect x="' + x + '" y="10" width="76" height="76" rx="22" fill="url(#g2)"/><text x="' + (x + 38) + '" y="60" text-anchor="middle" fill="#FFFFFF" font-family="Manrope, Noto Sans, sans-serif" font-weight="800" font-size="38">' + ch + '</text>'
        : '<rect x="' + x + '" y="10" width="76" height="76" rx="22" fill="#FFFFFF" stroke="#C7CCF8" stroke-width="2"/><text x="' + (x + 38) + '" y="60" text-anchor="middle" fill="#3C35A8" font-family="Manrope, Noto Sans, sans-serif" font-weight="800" font-size="38">' + ch + '</text>';
    });
    return out + '</svg>';
  }

  /* Lesson 1: alphabet, sounds and reading, then first phrases.
     Letters, descriptions and example words follow A. Sergienko, Russian-Shughni Phrasebook (2021).
     Every practice step only uses material explained earlier in the lesson. Maximum 20 steps. */
  function G(sym, cyr, hint, lat, cyrW, meaning) { return { s: sym, c: cyr, h: hint, w: [lat, cyrW], m: meaning }; }
  var DOWN = T('долгий', 'дароз', 'long', 'بلند');

  var STEPS = [
    /* 1 */ {
      type: 'theory',
      title: T('Как записывается и читается шугнанский', 'Забони шуғнонӣ чӣ тавр навишта ва хонда мешавад', 'How Shughni is written and read', 'زبان شغنانی چگونه نوشته و خوانده می‌شود'),
      desc: T('Начнём с алфавита. Сначала несколько общих правил.', 'Аз алифбо оғоз мекунем. Аввал якчанд қоидаи умумӣ.', 'We start with the alphabet. First, a few general rules.', 'از الفبا شروع می‌کنیم. ابتدا چند قاعدهٔ کلی.'),
      art: tiles(['ā', 'x̌', 'θ']),
      rules: [
        T('У шугнанского нет общепринятой письменности. В курсе слова записаны латиницей по разговорнику А. Сергиенко (2021).', 'Забони шуғнонӣ хати умумиқабулшуда надорад. Дар курс калимаҳо бо ҳарфҳои лотинӣ аз рӯи китоби гуфтугӯи А. Сергиенко (2021) навишта шудаанд.', 'Shughni has no standard writing system. In this course words are written in Latin letters following A. Sergienko\'s phrasebook (2021).', 'زبان شغنانی خط استاندارد ندارد. در این دوره واژه‌ها با حروف لاتین مطابق کتاب گفت‌وگوی ا. سرگیِنکو (۲۰۲۱) نوشته شده‌اند.'),
        T('Под каждым словом мелко дана кириллица из той же книги.', 'Дар зери ҳар калима бо ҳарфи хурд кириллии ҳамон китоб оварда шудааст.', 'Below each word, in small print, is the Cyrillic from the same book.', 'زیر هر واژه با حروف ریز سیریلیک همان کتاب آمده است.'),
        T('Ударение обычно падает на последний слог.', 'Зада одатан ба ҳиҷои охир меафтад.', 'The stress usually falls on the last syllable.', 'تکیه معمولاً روی هجای آخر است.'),
        T('Гласные бывают краткие и долгие, как в английском fit и feet. Долгота обозначается чертой сверху: ā, ī, ū.', 'Садонокҳо кӯтоҳ ва дароз мешаванд, мисли fit ва feet дар забони англисӣ. Дарозӣ бо хати болои ҳарф нишон дода мешавад: ā, ī, ū.', 'Vowels are short or long, like English fit and feet. A bar over the letter marks a long vowel: ā, ī, ū.', 'مصوت‌ها کوتاه یا بلندند، مانند fit و feet در انگلیسی. خط بالای حرف مصوت بلند را نشان می‌دهد: ā، ī، ū.')
      ],
      groups: [
        { label: T('Пример записи', 'Намунаи навишт', 'Example of writing', 'نمونهٔ نوشتن'), items: [['x̌ac', 'x̌ац', W.water]] }
      ],
      hint: T('Запомните: крупно латиница, мелко кириллица. Черта над гласной означает, что гласная долгая.', 'Дар хотир доред: калон лотинӣ, хурд кириллӣ. Хат болои садонок маънои дароз будани онро дорад.', 'Remember: Latin in large print, Cyrillic in small. A bar over a vowel means the vowel is long.', 'به خاطر بسپارید: لاتین درشت، سیریلیک ریز. خط بالای مصوت یعنی مصوت بلند است.')
    },
    /* 2 */ {
      type: 'theory',
      title: T('Гласные', 'Садонокҳо', 'Vowels', 'مصوت‌ها'),
      desc: T('Девять гласных и слова-примеры. Рядом с каждой буквой дана кириллица.', 'Нуҳ садонок ва калимаҳои намуна. Дар назди ҳар ҳарф кириллӣ оварда шудааст.', 'Nine vowels with example words. The Cyrillic is shown next to each letter.', 'نه مصوت با واژه‌های نمونه. سیریلیک کنار هر حرف آمده است.'),
      art: tiles(['a', 'ā', 'ī']),
      grid: [
        G('a', 'а', T('как в «машина»', 'мисли «a» дар butter-и англисӣ', 'similar to the a in butter', 'مانند a در butter انگلیسی'), 'kandi?', 'канди?', W.where),
        G('ā', 'ā', T('как в «парк», но долгий', 'мисли palm-и англисӣ, аммо дарозтар', 'as in palm, but long', 'مانند palm انگلیسی، اما کشیده'), 'kāl', 'кāл', W.head),
        G('i', 'и', T('как в «мираж»', 'мисли tip-и англисӣ', 'as in tip', 'مانند tip انگلیسی'), 'ijul', 'ийул', W.july),
        G('ī', 'ӣ', T('как в «мина», но долгий', 'мисли see-и англисӣ', 'as in see', 'مانند see انگلیسی'), 'čīz', 'чӣз', W.thing),
        G('u', 'у', T('ближе к краткому «о»', 'ба «о»-и кӯтоҳ наздик', 'like put, but more open', 'شبیه put اما بازتر'), 'puc', 'пуц', W.son),
        G('ū', 'ӯ', T('долгий «у», как в «муха»', '«у»-и дароз, мисли goose-и англисӣ', 'as in goose', 'مانند goose انگلیسی'), 'kūč', 'кӯч', W.wife),
        G('e', 'е', T('как в «кедр», но долгий', 'мисли hey-и англисӣ, аммо дарозтар', 'as in hey, but longer', 'مانند hey انگلیسی، اما کشیده‌تر'), 'tez', 'тез', W.sharp),
        G('o', 'о', T('как в «волк», но дольше', 'мисли haw-и англисӣ', 'as in haw', 'مانند haw انگلیسی'), 'ošiq', 'ошиқ', W.inlove),
        G('ů', 'ẙ', T('как первое «ю» в «зимнюю»', 'мисли hue-и англисӣ', 'as in hue', 'مانند hue انگلیسی'), 'ajwůn', 'айвẙн', W.animal)
      ],
      hint: T('Черта над буквой (ā, ī, ū) делает гласную долгой. Буква ů читается как «ю» в слове «зимнюю».', 'Хати болои ҳарф (ā, ī, ū) садоноро дароз мекунад. Ҳарфи ů мисли hue-и англисӣ хонда мешавад.', 'A bar over a letter (ā, ī, ū) makes the vowel long. The letter ů sounds like the u in hue.', 'خط بالای حرف (ā، ī، ū) مصوت را بلند می‌کند. حرف ů مانند hue انگلیسی خوانده می‌شود.')
    },
    /* 3 */ {
      type: 'choice',
      title: T('Долгий гласный', 'Садонои дароз', 'The long vowel', 'مصوت بلند'),
      desc: T('Выберите правильную букву.', 'Ҳарфи дурустро интихоб кунед.', 'Choose the right letter.', 'حرف درست را انتخاب کنید.'),
      askText: T('Какая буква обозначает долгий звук «и»?', 'Кадом ҳарф садои дарози «и»-ро нишон медиҳад?', 'Which letter stands for the long "i" sound?', 'کدام حرف صدای بلند «i» را نشان می‌دهد؟'),
      options: [['ī', 'ӣ'], ['i', 'и'], ['u', 'у'], ['ů', 'ẙ']],
      answer: 0,
      why: T('Долгий «и» пишется с чертой: ī (кириллицей ӣ), как в слове čīz «вещь». Буква i без черты краткая.', 'Садои дарози «и» бо хат навишта мешавад: ī (дар кириллӣ ӣ), мисли калимаи čīz «чиз». Ҳарфи i бе хат кӯтоҳ аст.', 'The long "i" is written with a bar: ī (ӣ in Cyrillic), as in čīz "thing". The letter i without a bar is short.', 'صدای بلند «i» با خط نوشته می‌شود: ī (در سیریلیک ӣ)، مانند čīz «چیز». حرف i بدون خط کوتاه است.'),
      hint: T('Ищите букву с чертой сверху.', 'Ҳарфро бо хат дар боло ҷӯед.', 'Look for the letter with a bar on top.', 'دنبال حرفی با خط بالا بگردید.')
    },
    /* 4 */ {
      type: 'match',
      title: T('Латиница и кириллица', 'Лотинӣ ва кириллӣ', 'Latin and Cyrillic', 'لاتین و سیریلیک'),
      desc: UI.matchDesc,
      rows: [['a', ''], ['ī', ''], ['ū', ''], ['ů', '']],
      meanings: ['а', 'ӣ', 'ӯ', 'ẙ'],
      bank: [2, 0, 3, 1],
      why: T('a пишется кириллицей а, ī — ӣ, ū — ӯ, а ů — ẙ. Долгота в обеих записях передаётся чертой над буквой.', 'a дар кириллӣ а, ī — ӣ, ū — ӯ ва ů — ẙ навишта мешавад. Дарозӣ дар ҳарду навишт бо хат нишон дода мешавад.', 'In Cyrillic a is written а, ī is ӣ, ū is ӯ and ů is ẙ. In both systems length is marked with a bar over the letter.', 'a در سیریلیک а، ī به‌صورت ӣ، ū به‌صورت ӯ و ů به‌صورت ẙ نوشته می‌شود. در هر دو نوشتار بلندی با خط بالای حرف نشان داده می‌شود.'),
      hint: T('Посмотрите на предыдущий шаг: кириллица стоит рядом с каждой буквой.', 'Ба қадами пешин нигаред: кириллӣ дар назди ҳар ҳарф аст.', 'Look at the previous step: the Cyrillic is next to each letter.', 'به گام قبل نگاه کنید: سیریلیک کنار هر حرف است.')
    },
    /* 5 */ {
      type: 'theory',
      title: T('Согласные, похожие на русские', 'Ҳамсадоҳои ба русӣ монанд', 'Consonants close to Russian', 'همخوان‌های نزدیک به روسی'),
      desc: T('Эти буквы читаются почти как в русском. Латинская j — это «й», а r нужно прокатывать.', 'Ин ҳарфҳо қариб мисли русӣ хонда мешаванд. j-и лотинӣ — «й» аст ва r-ро бояд ғелонд.', 'These letters sound almost like Russian. The Latin j is the sound "y" and r is rolled.', 'این حرف‌ها تقریباً مانند روسی خوانده می‌شوند. j لاتین همان صدای «ی» است و r باید غلتانده شود.'),
      grid: [
        G('b', 'б', null, 'bob', 'боб', W.grandfather),
        G('d', 'д', null, 'darjo', 'дарйо', W.river),
        G('f', 'ф', null, 'fikri', 'фикри', W.thought),
        G('g', 'г', null, 'garðā', 'гарðā', W.flatbread),
        G('v', 'в', null, 'vorǯ', 'ворҷ', W.horse),
        G('z', 'з', null, 'ziv', 'зив', W.tongue),
        G('j', 'й', null, 'joð', 'йоð', W.memory),
        G('k', 'к', null, 'kaš', 'каш', W.hot),
        G('l', 'л', null, 'lāk', 'лāк', W.leave),
        G('m', 'м', null, 'majli', 'майли', W.wish),
        G('n', 'н', null, 'nān', 'нāн', W.mother),
        G('p', 'п', null, 'parðā', 'парðā', W.curtain),
        G('r', 'р', null, 'rāng', 'рāнг', W.colour),
        G('s', 'с', null, 'soz', 'соз', W.good),
        G('t', 'т', null, 'tar', 'тар', W.in_)
      ],
      hint: T('Эти 15 букв знакомы по русскому. Запоминайте слова-примеры, а не буквы по отдельности.', 'Ин 15 ҳарф аз русӣ шиносанд. Калимаҳои намунаро ёд гиред, на ҳарфҳоро алоҳида.', 'These 15 letters are familiar from Russian. Remember the example words, not the letters on their own.', 'این ۱۵ حرف از روسی آشنا هستند. واژه‌های نمونه را به خاطر بسپارید، نه حروف جداگانه را.')
    },
    /* 6 */ {
      type: 'match',
      title: T('Слова с этими буквами', 'Калимаҳо бо ин ҳарфҳо', 'Words with these letters', 'واژه‌هایی با این حرف‌ها'),
      desc: UI.matchDesc,
      rows: [['bob', 'боб'], ['ziv', 'зив'], ['rāng', 'рāнг'], ['kaš', 'каш'], ['soz', 'соз']],
      meanings: [W.grandfather, W.tongue, W.colour, W.hot, W.good],
      bank: [3, 0, 4, 1, 2],
      why: T('bob — «дед», ziv — «язык», rāng — «цвет», kaš — «горячий», soz — «хороший». Слово soz вам ещё пригодится: оно есть во фразе soz-um.', 'bob — «бобо», ziv — «забон», rāng — «ранг», kaš — «гарм», soz — «хуб». Калимаи soz боз ба кор меояд: он дар иборае soz-um ҳаст.', 'bob is "grandfather", ziv is "language", rāng is "colour", kaš is "hot" and soz is "good". You will need soz again: it is in the phrase soz-um.', 'bob یعنی «پدربزرگ»، ziv یعنی «زبان»، rāng یعنی «رنگ»، kaš یعنی «داغ» و soz یعنی «خوب». واژهٔ soz دوباره به کارتان می‌آید: در عبارت soz-um هست.'),
      hint: T('Вспомните предыдущий шаг: у каждой буквы был свой пример.', 'Қадами пешинро ба ёд оред: барои ҳар ҳарф намунае буд.', 'Think back to the previous step: every letter had its own example.', 'به گام قبل فکر کنید: هر حرف نمونهٔ خودش را داشت.')
    },
    /* 7 */ {
      type: 'theory',
      title: T('Согласные, требующие внимания', 'Ҳамсадоҳои диққатталаб', 'Consonants that need attention', 'همخوان‌هایی که دقت می‌خواهند'),
      desc: T('Эти буквы есть и в русском, но читаются немного иначе.', 'Ин ҳарфҳо дар русӣ ҳам ҳастанд, аммо каме дигаргуна хонда мешаванд.', 'Russian has these letters too, but they sound a little different.', 'این حرف‌ها در روسی هم هست، اما کمی متفاوت خوانده می‌شوند.'),
      grid: [
        G('c', 'ц', T('один звук «ц»', 'як овоз, мисли «ц»', 'one sound, as in "it\'s"', 'یک صدا، مانند «تس»'), 'carāng?', 'царāнг?', W.how),
        G('č', 'ч', T('как в «чистый»', 'мисли «ч»', 'as in cheap', 'مانند «چ»'), 'čoj', 'чой', W.tea),
        G('š', 'ш', T('как в «шаль»', 'мисли «ш»', 'as in shine', 'مانند «ش»'), 'šakki', 'шакки', W.bad),
        G('ž', 'ж', T('мягкое «ж», как в «жил»', '«ж»-и нарм', 'like the s in illusion', 'مانند «ژ»'), 'žīwǯgi', 'жӣwҷги', W.love),
        G('h', 'ҳ', T('выдох, как в английском; часто опускается', 'нафас, мисли h-и англисӣ; зуд-зуд намеояд', 'as in heart; often omitted', 'مانند h انگلیسی؛ اغلب حذف می‌شود'), 'havo', 'ҳаво', W.air),
        G('w', 'w', T('как в английском when', 'мисли when-и англисӣ', 'as in when', 'مانند when انگلیسی'), 'wūvd', 'wӯвд', W.seven)
      ],
      hint: T('Буква c читается как один звук «ц», а ž — мягко, как «ж» в слове «жил».', 'Ҳарфи c ҳамчун як овоз «ц» хонда мешавад ва ž нарм аст.', 'The letter c is read as a single "ts" sound, and ž is soft, like the s in illusion.', 'حرف c یک صدای «تس» خوانده می‌شود و ž نرم است.')
    },
    /* 8 */ {
      type: 'theory',
      title: T('Горловые звуки', 'Овозҳои гулӯӣ', 'Throat sounds', 'صداهای گلویی'),
      desc: T('Эти пять звуков произносятся в задней части рта. Их нет в русском.', 'Ин панҷ овоз дар қисмати қафои даҳон талаффуз мешаванд. Дар русӣ онҳо нестанд.', 'These five sounds are made at the back of the mouth. Russian does not have them.', 'این پنج صدا در پشت دهان ساخته می‌شوند. روسی آن‌ها را ندارد.'),
      art: tiles(['x', 'x̌', 'ʁ']),
      grid: [
        G('x', 'х', T('как в немецком Bach, с хрипотцой', 'мисли Bach-и олмонӣ, каме хирросӣ', 'like German Bach, a little raspy', 'مانند Bach آلمانی، کمی خش‌دار'), 'xabar', 'хабар', W.news),
        G('x̌', 'x̌', T('как в немецком ich', 'мисли ich-и олмонӣ', 'like German ich', 'مانند ich در آلمانی'), 'x̌ac', 'x̌ац', W.water),
        G('γ', 'γ', T('звонкий вариант x̌', 'шакли ҷаранги x̌', 'the voiced version of x̌', 'شکل واک‌دار x̌'), 'γin', 'γин', W.woman),
        G('ʁ', 'ғ', T('похоже на французское r', 'монанди r-и фаронсавӣ', 'like the French r', 'شبیه r فرانسوی'), 'ʁůγ', 'ғẙγ', W.ear),
        G('q', 'қ', T('короткий глухой звук там же, где ʁ', 'садои кӯтоҳи беаваз дар ҳамон ҷое, ки ʁ', 'a short voiceless stop made where ʁ is', 'صدای کوتاه و بی‌واک در همان جایگاه ʁ'), 'qati', 'қати', W.with_)
      ],
      hint: T('Не пытайтесь освоить звуки сразу. Запомните слова-примеры: x̌ac, ʁůγ, γin.', 'Кӯшиш накунед, ки овозҳоро якбора аз худ кунед. Калимаҳои намунаро дар хотир доред: x̌ac, ʁůγ, γin.', 'Do not try to master the sounds at once. Remember the example words: x̌ac, ʁůγ, γin.', 'سعی نکنید صداها را یکجا یاد بگیرید. واژه‌های نمونه را به خاطر بسپارید: x̌ac، ʁůγ، γin.')
    },
    /* 9 */ {
      type: 'theory',
      title: T('Звуки θ, ð, ʒ и ǯ', 'Овозҳои θ, ð, ʒ ва ǯ', 'The sounds θ, ð, ʒ and ǯ', 'صداهای θ، ð، ʒ و ǯ'),
      desc: T('Последние четыре особые буквы алфавита.', 'Чор ҳарфи махсуси охири алифбо.', 'The last four special letters of the alphabet.', 'چهار حرف ویژهٔ پایانی الفبا.'),
      art: tiles(['θ', 'ð', 'ʒ']),
      grid: [
        G('θ', 'θ', T('как в английском think: [с] с языком вперёд', 'мисли think-и англисӣ: [с] бо забони пеш', 'like English think: an [s] with the tongue forward', 'مانند think در انگلیسی: [س] با زبانِ جلوتر'), 'θod', 'θод', W.liver),
        G('ð', 'ð', T('как в английском then: [з] с языком вперёд', 'мисли then-и англисӣ: [з] бо забони пеш', 'like English then: a [z] with the tongue forward', 'مانند then در انگلیسی: [ز] با زبانِ جلوتر'), 'ðar', 'ðар', W.far),
        G('ʒ', 'ʒ', T('один звук «дз»', 'як овоз, мисли «дз»', 'one sound "dz"', 'یک صدای «دز»'), 'verʒ', 'верʒ', W.mare),
        G('ǯ', 'ҷ', T('как в «Джон»', 'мисли «ҷ» дар «Ҷон»', 'as in gym', 'مانند «ج»'), 'ǯanūb', 'ҷанӯб', W.south)
      ],
      hint: T('θ и ð — «шепелявые» звуки: произнесите [с] или [з], сдвинув язык вперёд.', 'θ ва ð — овозҳои забонӣ: [с] ё [з]-ро бо забони пеш гӯед.', 'θ and ð are "tongue-forward" sounds: say [s] or [z] with the tongue moved forward.', 'θ و ð صداهای «زبانی» هستند: [س] یا [ز] را با زبان جلوتر بگویید.')
    },
    /* 10 */ {
      type: 'match',
      title: T('Ещё немного букв', 'Боз якчанд ҳарф', 'A few more letters', 'چند حرف دیگر'),
      desc: UI.matchDesc,
      rows: [['ž', ''], ['h', ''], ['ʁ', ''], ['q', ''], ['ǯ', '']],
      meanings: ['ж', 'ҳ', 'ғ', 'қ', 'ҷ'],
      bank: [3, 0, 4, 1, 2],
      why: T('ž пишется кириллицей ж, h — ҳ, ʁ — ғ, q — қ, а ǯ — ҷ.', 'ž дар кириллӣ ж, h — ҳ, ʁ — ғ, q — қ ва ǯ — ҷ навишта мешавад.', 'In Cyrillic ž is written ж, h is ҳ, ʁ is ғ, q is қ and ǯ is ҷ.', 'ž در سیریلیک ж، h به‌صورت ҳ، ʁ به‌صورت ғ، q به‌صورت қ و ǯ به‌صورت ҷ نوشته می‌شود.'),
      hint: T('Загляните в шаги про горловые звуки: рядом с ʁ и q стоит их кириллица.', 'Ба қадамҳои овозҳои гулӯӣ нигаред: дар назди ʁ ва q кириллии онҳо ҳаст.', 'Look at the steps about throat sounds: the Cyrillic stands next to ʁ and q.', 'به گام‌های صداهای گلویی نگاه کنید: سیریلیک ʁ و q کنار آن‌هاست.')
    },
    /* 11 */ {
      type: 'choice',
      title: T('Звук как в «think»', 'Овоз мисли «think»', 'The sound from "think"', 'صدای «think»'),
      desc: T('Выберите правильную букву.', 'Ҳарфи дурустро интихоб кунед.', 'Choose the right letter.', 'حرف درست را انتخاب کنید.'),
      askText: T('Какая буква передаёт звук как в английском think?', 'Кадом ҳарф овозро мисли think-и англисӣ нишон медиҳад?', 'Which letter stands for the sound in English think?', 'کدام حرف صدای think انگلیسی را نشان می‌دهد؟'),
      options: [['θ'], ['ð'], ['x̌'], ['q']],
      answer: 0,
      why: T('Буква θ читается как английское th в слове think. Буква ð — это звонкий вариант, как в слове then.', 'Ҳарфи θ мисли th дар калимаи think-и англисӣ хонда мешавад. Ҳарфи ð шакли ҷаранги он аст, мисли then.', 'The letter θ sounds like the th in English think. The letter ð is the voiced version, as in then.', 'حرف θ مانند th در think انگلیسی خوانده می‌شود. حرف ð شکل واک‌دار آن است، مانند then.'),
      hint: T('Это буква греческого вида: θ.', 'Ин ҳарфи шакли юнонӣ аст: θ.', 'It is the letter that looks Greek: θ.', 'این حرف شکل یونانی دارد: θ.')
    },
    /* 12 */ {
      type: 'match',
      title: T('Прочитайте и переведите', 'Бихонед ва тарҷума кунед', 'Read and translate', 'بخوانید و ترجمه کنید'),
      desc: UI.matchDesc,
      rows: [['x̌ac', 'x̌ац'], ['θod', 'θод'], ['ðar', 'ðар'], ['ʁůγ', 'ғẙγ'], ['γin', 'γин']],
      meanings: [W.water, W.liver, W.far, W.ear, W.woman],
      bank: [4, 1, 3, 0, 2],
      why: T('x̌ac — «вода», θod — «печень», ðar — «далёкий», ʁůγ — «ухо», γin — «женщина».', 'x̌ac — «об», θod — «ҷигар», ðar — «дур», ʁůγ — «гӯш», γin — «зан».', 'x̌ac is "water", θod is "liver", ðar is "far", ʁůγ is "ear" and γin is "woman".', 'x̌ac یعنی «آب»، θod یعنی «جگر»، ðar یعنی «دور»، ʁůγ یعنی «گوش» و γin یعنی «زن».'),
      hint: T('Слова-примеры были в шагах про горловые звуки и про θ, ð.', 'Калимаҳои намуна дар қадамҳои овозҳои гулӯӣ ва θ, ð буданд.', 'The example words were in the steps about throat sounds and about θ, ð.', 'واژه‌های نمونه در گام‌های صداهای گلویی و θ، ð بودند.')
    },
    /* 13 */ {
      type: 'theory',
      title: T('Здравствуйте и как дела', 'Салом ва ҳолпурсӣ', 'Hello and how are you', 'سلام و احوال‌پرسی'),
      desc: T('Теперь, когда вы знаете буквы, прочитайте первые фразы.', 'Акнун, ки ҳарфҳоро медонед, ибораҳои аввалинро бихонед.', 'Now that you know the letters, read your first phrases.', 'اکنون که حرف‌ها را می‌دانید، اولین عبارت‌ها را بخوانید.'),
      art: bubbles('salům!', 'soz-um'),
      groups: [
        { label: T('Здороваемся', 'Салом додан', 'Greeting', 'سلام کردن'), items: [
          ['salům', 'салẙм', W.hello], ['salom aleykum', 'салом алейкум', W.hello], ['salómolek', 'салóмолек', W.hello] ] },
        { label: T('Прощаемся', 'Худоҳофизӣ', 'Saying goodbye', 'خداحافظی'), items: [
          ['xaj', 'хай', W.bye], ['xaj pas', 'хай пас', W.bye] ] },
        { label: T('Вопрос и ответ', 'Савол ва ҷавоб', 'Question and answer', 'پرسش و پاسخ'), items: [
          ['tu āwol carāng?', 'ту āwол царāнг?', W.howare], ['soz-um', 'соз-ум', W.fine] ] }
      ],
      note: T('В <b>soz-um</b> слово <b>soz</b> значит «хороший», а окончание <b>-um</b> указывает на «я».', 'Дар <b>soz-um</b> калимаи <b>soz</b> маънои «хуб» дорад ва пасванди <b>-um</b> «ман»-ро нишон медиҳад.', 'In <b>soz-um</b> the word <b>soz</b> means "good", and the ending <b>-um</b> points to "I".', 'در <b>soz-um</b> واژهٔ <b>soz</b> یعنی «خوب» و پسوند <b>-um</b> نشان‌دهندهٔ «من» است.'),
      hint: T('salům открывает разговор, xaj pas его заканчивает. На вопрос tu āwol carāng? отвечают soz-um.', 'salům сӯҳбатро оғоз мекунад, xaj pas онро анҷом медиҳад. Ба саволи tu āwol carāng? бо soz-um ҷавоб медиҳанд.', 'salům opens a conversation and xaj pas ends it. The answer to tu āwol carāng? is soz-um.', 'salům گفت‌وگو را آغاز می‌کند و xaj pas آن را تمام می‌کند. پاسخ tu āwol carāng? این است: soz-um.')
    },
    /* 14 */ {
      type: 'match',
      title: T('Соедините фразы с переводом', 'Иборахоро бо тарҷума пайваст кунед', 'Match the phrases with their meanings', 'عبارت‌ها را به معنی‌شان وصل کنید'),
      desc: UI.matchDesc,
      rows: [['salům', 'салẙм'], ['xaj pas', 'хай пас'], ['tu āwol carāng?', 'ту āwол царāнг?'], ['soz-um', 'соз-ум']],
      meanings: [W.hello, W.bye, W.howare, W.fine],
      bank: [2, 3, 0, 1],
      why: T('salům — приветствие, xaj pas — прощание. Вопрос tu āwol carāng? переводится «как дела?», а soz-um — «я хорошо».', 'salům — салом, xaj pas — худоҳофизӣ. Саволи tu āwol carāng? «ҳолатон чӣ хел?» ва soz-um «ман хубам» тарҷума мешавад.', 'salům is a greeting and xaj pas is a goodbye. The question tu āwol carāng? means "how are you?" and soz-um means "I am fine".', 'salům سلام و xaj pas خداحافظی است. پرسش tu āwol carāng? یعنی «حال شما چطور است؟» و soz-um یعنی «من خوبم».'),
      hint: T('Начните с того, что знаете точно: xaj pas — это прощание.', 'Аз он чизе оғоз кунед, ки дуруст медонед: xaj pas худоҳофизӣ аст.', 'Start with what you know for sure: xaj pas is the goodbye.', 'از چیزی شروع کنید که مطمئن‌اید: xaj pas خداحافظی است.')
    },
    /* 15 */ {
      type: 'theory',
      title: T('Знакомство', 'Шиносоӣ', 'Meeting people', 'آشنایی'),
      desc: T('Назовите имя, скажите, откуда вы, и выразите радость от встречи.', 'Номи худро гӯед, аз куҷо будани худро бигӯед ва аз вохӯрӣ шодии худро баён кунед.', 'Say your name, say where you are from, and show that you are glad to meet.', 'نام خود را بگویید، بگویید اهل کجایید و خوشحالی‌تان را از دیدار ابراز کنید.'),
      art: bubbles('mu nům …', 'tu nům čāj?'),
      groups: [
        { label: T('Имя и страна', 'Ном ва кишвар', 'Name and country', 'نام و کشور'), items: [
          ['mu nům …', 'му нẙм …', W.myname], ['tu nům čāj?', 'ту нẙм чāй?', W.yourname], ['uz-um as Rasija', 'уз-ум ас Расийа', W.fromru] ] },
        { label: T('Вежливые фразы', 'Иборахои хушмуомилагӣ', 'Polite phrases', 'عبارت‌های مؤدبانه'), items: [
          ['xuš-um tu-qati balad sitow', 'хуш-ум ту-қати балад ситоw', W.nice], ['uz nafām-um', 'уз нафāм-ум', W.dontund] ] }
      ],
      note: T('Вместо <b>Rasija</b> подставьте свою страну: <b>Amerika</b>, <b>Germanija</b>, <b>Anglija</b>. Слово <b>nům</b> значит «имя».', 'Ба ҷои <b>Rasija</b> кишвари худро гузоред: <b>Amerika</b>, <b>Germanija</b>, <b>Anglija</b>. Калимаи <b>nům</b> маънои «ном» дорад.', 'Replace <b>Rasija</b> with your own country: <b>Amerika</b>, <b>Germanija</b>, <b>Anglija</b>. The word <b>nům</b> means "name".', 'به‌جای <b>Rasija</b> کشور خودتان را بگذارید: <b>Amerika</b>، <b>Germanija</b>، <b>Anglija</b>. واژهٔ <b>nům</b> یعنی «نام».'),
      hint: T('Слово nům («имя») есть и в «меня зовут», и в «как вас зовут». Различает их mu («мой») и tu («ты, вы»).', 'Калимаи nům («ном») ҳам дар «номи ман», ҳам дар «номи шумо» ҳаст. Онҳоро mu («ман») ва tu («ту, шумо») фарқ мекунад.', 'The word nům ("name") is in both "my name is" and "what is your name". They differ by mu ("my") and tu ("you").', 'واژهٔ nům («نام») هم در «اسم من» و هم در «اسم شما» هست. تفاوتشان mu («من») و tu («تو، شما») است.')
    },
    /* 16 */ {
      type: 'gap',
      title: T('Представьтесь', 'Худро муаррифӣ кунед', 'Introduce yourself', 'خود را معرفی کنید'),
      desc: T('Вас спросили имя. Выберите начало ответа: «Меня зовут Рустам».', 'Номатонро пурсиданд. Оғози ҷавобро интихоб кунед: «Номи ман Рустам».', 'You were asked your name. Choose the start of the answer: "My name is Rustam".', 'نام شما را پرسیدند. آغاز پاسخ را انتخاب کنید: «اسم من رستم است».'),
      ask: ['tu nům čāj?', 'ту нẙм чāй?', W.yourname],
      after: 'Rustam',
      options: [['mu nům', 'му нẙм'], ['uz-um as', 'уз-ум ас'], ['soz-um', 'соз-ум']],
      answer: 0,
      why: T('mu nům значит «меня зовут» (буквально «моё имя»). Фраза uz-um as называет страну, а soz-um значит «я хорошо».', 'mu nům маънои «номи ман» дорад. Ибораи uz-um as кишварро номбар мекунад ва soz-um «ман хубам» аст.', 'mu nům means "my name is" (literally "my name"). The phrase uz-um as names a country and soz-um means "I am fine".', 'mu nům یعنی «اسم من» (تحت‌اللفظی «نام من»). عبارت uz-um as نام کشور را می‌آورد و soz-um یعنی «من خوبم».'),
      hint: T('Вспомните, как по-шугнански «моё имя»: mu и nům.', 'Ба ёд оред, ки «номи ман» бо шуғнонӣ чист: mu ва nům.', 'Remember how to say "my name" in Shughni: mu and nům.', 'به یاد بیاورید «نام من» در شغنانی چیست: mu و nům.')
    },
    /* 17 */ {
      type: 'theory',
      title: T('Да, нет, спасибо', 'Ҳа, не, ташаккур', 'Yes, no, thank you', 'بله، نه، ممنون'),
      desc: T('Короткие слова, без которых не обойтись в разговоре.', 'Калимаҳои кӯтоҳе, ки бе онҳо гуфтугӯ намешавад.', 'Short words you cannot do without in a conversation.', 'واژه‌های کوتاهی که در گفت‌وگو ناگزیرند.'),
      art: bubbles('qulluʁ!', 'ičiz gap nist'),
      groups: [
        { label: T('Ответы', 'Ҷавобҳо', 'Answers', 'پاسخ‌ها'), items: [['ůn', 'ẙн', W.yes], ['naj', 'най', W.no]] },
        { label: T('Вежливость', 'Хушмуомилагӣ', 'Politeness', 'ادب'), items: [
          ['qulluʁ', 'қуллуғ', W.thanks], ['ičiz gap nist', 'ичиз гап нист', W.welcome], ['ku', 'ку', W.please], ['baxx̌ix̌ kin', 'баxx̌иx̌ кин', W.sorry] ] }
      ],
      note: T('Два «пожалуйста» в шугнанском разные. <b>ičiz gap nist</b> отвечают на «спасибо», а <b>ku</b> добавляют, когда о чём-то просят.', 'Ду «лутфан»-и шуғнонӣ гуногунанд. <b>ičiz gap nist</b> дар ҷавоби «ташаккур» гуфта мешавад ва <b>ku</b> ҳангоми хоҳиш илова мегардад.', 'Shughni has two different words for "please". <b>ičiz gap nist</b> answers "thank you", while <b>ku</b> is added when you ask for something.', 'در شغنانی دو «لطفاً» متفاوت هست. <b>ičiz gap nist</b> پاسخ به «ممنون» است و <b>ku</b> هنگام درخواست اضافه می‌شود.'),
      hint: T('Если вас поблагодарили, отвечайте ičiz gap nist. Слово ku нужно для просьбы.', 'Агар ба шумо ташаккур гуфтанд, бо ičiz gap nist ҷавоб диҳед. Калимаи ku барои хоҳиш аст.', 'If someone thanks you, answer ičiz gap nist. The word ku is for a request.', 'اگر از شما تشکر کردند، با ičiz gap nist پاسخ دهید. واژهٔ ku برای درخواست است.')
    },
    /* 18 */ {
      type: 'choice',
      title: T('Что ответить на «спасибо»?', 'Ба «ташаккур» чӣ ҷавоб диҳем?', 'What do you answer to "thank you"?', 'به «ممنون» چه پاسخ بدهیم؟'),
      desc: T('Вам сказали qulluʁ! Выберите вежливый ответ.', 'Ба шумо qulluʁ! гуфтанд. Ҷавоби хушмуомилаонаро интихоб кунед.', 'Someone said qulluʁ! to you. Pick the polite answer.', 'به شما qulluʁ! گفتند. پاسخ مؤدبانه را انتخاب کنید.'),
      ask: ['qulluʁ!', 'қуллуғ!', W.thanks],
      options: [['ičiz gap nist', 'ичиз гап нист'], ['naj', 'най'], ['baxx̌ix̌ kin', 'баxx̌иx̌ кин'], ['xaj pas', 'хай пас']],
      answer: 0,
      why: T('В ответ на qulluʁ («спасибо») говорят ičiz gap nist, то есть «не за что». Слово naj значит «нет», baxx̌ix̌ kin — «извините», а xaj pas — «до свидания».', 'Дар ҷавоби qulluʁ («ташаккур») ičiz gap nist мегӯянд, яъне «намеарзад». Калимаи naj «не», baxx̌ix̌ kin «бубахшед» ва xaj pas «худоҳофиз» аст.', 'In reply to qulluʁ ("thank you") people say ičiz gap nist, meaning "you are welcome". The word naj means "no", baxx̌ix̌ kin means "sorry" and xaj pas means "goodbye".', 'در پاسخ به qulluʁ («ممنون») می‌گویند ičiz gap nist یعنی «خواهش می‌کنم». واژهٔ naj یعنی «نه»، baxx̌ix̌ kin یعنی «ببخشید» و xaj pas یعنی «خداحافظ».'),
      hint: T('Нужна фраза, которая значит «пожалуйста» в ответ на благодарность.', 'Ибораеро ёбед, ки дар ҷавоби ташаккур «намеарзад» маъно дорад.', 'Look for the phrase meaning "you are welcome" in reply to thanks.', 'عبارتی را پیدا کنید که در پاسخ به تشکر یعنی «خواهش می‌کنم».')
    },
    /* 19 */ {
      type: 'match',
      title: T('Короткие слова', 'Калимаҳои кӯтоҳ', 'Short words', 'واژه‌های کوتاه'),
      desc: UI.matchDesc,
      rows: [['ůn', 'ẙн'], ['naj', 'най'], ['qulluʁ', 'қуллуғ'], ['baxx̌ix̌ kin', 'баxx̌иx̌ кин']],
      meanings: [W.yes, W.no, W.thanks, W.sorry],
      bank: [2, 0, 3, 1],
      why: T('ůn — «да», naj — «нет», qulluʁ — «спасибо», baxx̌ix̌ kin — «извините».', 'ůn — «ҳа», naj — «не», qulluʁ — «ташаккур», baxx̌ix̌ kin — «бубахшед».', 'ůn is "yes", naj is "no", qulluʁ is "thank you" and baxx̌ix̌ kin is "sorry".', 'ůn یعنی «بله»، naj یعنی «نه»، qulluʁ یعنی «ممنون» و baxx̌ix̌ kin یعنی «ببخشید».'),
      hint: T('Слово naj уже встречалось среди неверных ответов: оно значит «нет».', 'Калимаи naj дар байни ҷавобҳои нодуруст буд: маънояш «не».', 'The word naj appeared among the wrong answers earlier: it means "no".', 'واژهٔ naj پیش‌تر میان پاسخ‌های نادرست بود: یعنی «نه».')
    },
    { type: 'finish' }
  ];

  var LEARNED = ['ā', 'ī', 'ū', 'ů', 'x̌', 'θ', 'ð', 'ʁ', 'q', 'salům', 'xaj pas', 'mu nům …', 'qulluʁ'];
  var PRACTICE = STEPS.filter(function (s) { return s.type === 'match' || s.type === 'gap' || s.type === 'choice'; }).length;
  var state;

  function resetStepState() {
    state.checked = false; state.ok = false; state.whyOpen = false;
    state.gapVal = null; state.choiceVal = null; state.matchVals = [];
    var s = STEPS[state.step];
    if (s && s.type === 'match') for (var i = 0; i < s.rows.length; i++) state.matchVals.push(null);
  }
  function init() { state = { step: 0, firstTry: 0, tries: {} }; resetStepState(); render(); }

  function isReady() {
    var s = STEPS[state.step];
    if (s.type === 'gap') return state.gapVal !== null;
    if (s.type === 'choice') return state.choiceVal !== null;
    if (s.type === 'match') return state.matchVals.every(function (v) { return v !== null; });
    return true;
  }
  function evaluate() {
    var s = STEPS[state.step];
    if (s.type === 'gap') return state.gapVal === s.answer;
    if (s.type === 'choice') return state.choiceVal === s.answer;
    return state.matchVals.every(function (v, i) { return v === i; });
  }

  function renderTheory(s) {
    var html = '';
    if (s.art) html += '<div class="illus-wrap">' + s.art + '</div>';
    if (s.rules) {
      html += '<div class="card"><div class="rule-list">';
      s.rules.forEach(function (r, i) { html += '<div class="rule"><i>' + (i + 1) + '</i><span>' + L(r) + '</span></div>'; });
      html += '</div></div>';
    }
    if (s.groups) {
      html += '<div class="card"><div class="word-list">';
      s.groups.forEach(function (g) {
        html += '<div class="group-label">' + L(g.label) + '</div>';
        g.items.forEach(function (it) { html += '<div class="word-row">' + bi(it[0], it[1]) + '<span class="ru">' + L(it[2]) + '</span></div>'; });
      });
      html += '</div></div>';
    }
    if (s.vowel) {
      var v = s.vowel;
      html += '<div class="card"><div class="group-label">' + L(v.label) + '</div>' +
        '<div class="sound-hint" style="font-size:13px;margin-bottom:4px"><b style="font-size:20px;color:var(--brand-ink)">' + v.sym + '</b> ' + L(v.text) + '</div><div class="word-list">';
      v.words.forEach(function (w) { html += '<div class="word-row">' + bi(w[0], w[1]) + '<span class="ru">' + L(w[2]) + '</span></div>'; });
      html += '</div></div>';
    }
    if (s.grid) {
      html += '<div class="sound-grid">';
      s.grid.forEach(function (g) {
        html += '<div class="sound-card"><div class="sound-sym">' + g.s + (g.c && g.c !== g.s ? '<span class="sym-cyr">' + g.c + '</span>' : '') + '</div>' +
          (g.h ? '<div class="sound-hint">' + L(g.h) + '</div>' : '') +
          '<div class="sound-ex">' + bi(g.w[0], g.w[1]) + '<span class="ru">' + L(g.m) + '</span></div></div>';
      });
      html += '</div>';
    }
    if (s.note) html += '<div class="note">' + L(s.note) + '</div>';
    return html;
  }

  function optHtml(o) { return Array.isArray(o) ? bi(o[0], o[1]) : L(o); }

  function renderPractice(s) {
    var html = '', cls, locked = state.checked && state.ok;
    if (s.type === 'gap') {
      var ch = state.gapVal !== null ? s.options[state.gapVal] : null;
      cls = 'slot' + (ch ? ' filled' : '') + (state.checked ? (state.ok ? ' correct' : ' wrong') : '');
      html += '<div class="prompt-card"><div class="prompt-stack">' +
        '<div class="prompt-line"><span class="prompt-dash">—</span>' + bi(s.ask[0], s.ask[1]) + '</div>' +
        '<div class="prompt-line"><span class="prompt-dash">—</span>' +
        '<button class="' + cls + '" data-act="slot" data-i="0"' + (locked ? ' disabled' : '') + ' aria-label="' + U('slotAria') + '">' + (ch ? bi(ch[0], ch[1]) : '&nbsp;') + '</button>' +
        (s.after ? '<span class="prompt-big" dir="ltr">' + s.after + '</span>' : '') + '</div>' +
        '</div><div class="prompt-sub">«' + L(s.ask[2]) + '»</div></div>';
    }
    if (s.type === 'match') {
      html += '<div class="prompt-card"><div class="match-list">';
      s.rows.forEach(function (r, i) {
        var v = state.matchVals[i];
        cls = 'slot' + (v !== null ? ' filled' : '') + (state.checked ? (v === i ? ' correct' : ' wrong') : '');
        html += '<div class="match-row">' + bi(r[0], r[1]) + '<button class="' + cls + '" data-act="slot" data-i="' + i + '"' + (locked ? ' disabled' : '') + ' aria-label="' + U('slotAria') + '">' + (v !== null ? L(s.meanings[v]) : '&nbsp;') + '</button></div>';
      });
      html += '</div></div>';
    }
    if (s.type === 'choice') {
      html += '<div class="prompt-card">';
      if (s.ask) html += '<div class="prompt-line">' + bi(s.ask[0], s.ask[1]) + '</div><div class="prompt-sub">«' + L(s.ask[2]) + '»</div>';
      if (s.askMeaning) html += '<div class="prompt-big">«' + L(s.askMeaning) + '»</div>';
      if (s.askText) html += '<div class="prompt-big">' + L(s.askText) + '</div>';
      html += '</div><div class="choice-list">';
      s.options.forEach(function (o, i) {
        cls = 'choice-btn';
        if (state.checked) { if (i === s.answer && state.ok) cls += ' correct'; else if (i === state.choiceVal && !state.ok) cls += ' wrong'; }
        else if (state.choiceVal === i) cls += ' selected';
        html += '<button class="' + cls + '" data-act="opt" data-i="' + i + '"' + (locked ? ' disabled' : '') + '>' + optHtml(o) + '</button>';
      });
      html += '</div>';
    }
    return html;
  }

  function renderBank(s) {
    var html = '', locked = state.checked && state.ok;
    if (s.type === 'gap') s.options.forEach(function (o, i) {
      html += '<button class="chip' + (state.gapVal === i ? ' used' : '') + '" data-act="chip" data-i="' + i + '"' + (locked ? ' disabled' : '') + '>' + bi(o[0], o[1]) + '</button>';
    });
    if (s.type === 'match') s.bank.forEach(function (m) {
      html += '<button class="chip' + (state.matchVals.indexOf(m) !== -1 ? ' used' : '') + '" data-act="chip" data-i="' + m + '"' + (locked ? ' disabled' : '') + '>' + L(s.meanings[m]) + '</button>';
    });
    return html ? '<div class="word-bank">' + html + '</div>' : '';
  }

  function renderFinish() {
    var acc = Math.round((state.firstTry / PRACTICE) * 100), xp = 10 + state.firstTry * 5;
    $('content').innerHTML = '<div class="finish-wrap"><div class="trophy"><svg width="46" height="46" viewBox="0 0 46 46" fill="none" aria-hidden="true"><path d="M11 24.5 19.5 33 35 14" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
      '<h1 class="finish-title">' + U('finishTitle') + '</h1><p class="step-desc">' + U('finishSub') + '</p>' +
      '<div class="finish-stats"><div class="stat-card"><b>+' + xp + ' XP</b><span>' + U('xp') + '</span></div><div class="stat-card"><b>' + acc + '%</b><span>' + U('firstTry') + '</span></div></div>' +
      '<div class="card learned"><div class="group-label">' + U('learned') + '</div><div class="learned-tags" dir="ltr">' +
      LEARNED.map(function (w) { return '<span class="tag">' + w + '</span>'; }).join('') + '</div></div></div>';
    $('bottom').innerHTML = '<div class="action-row"><button class="cta-btn green" data-act="restart">' + U('restart') + '</button></div>';
  }

  function applyLang() {
    var app = $('app');
    app.setAttribute('lang', lang === 'tj' ? 'tg' : lang === 'fa' ? 'fa' : lang);
    app.setAttribute('dir', lang === 'fa' ? 'rtl' : 'ltr');
    $('stuckLbl').textContent = U('stuck');
    $('exitBtn').setAttribute('aria-label', U('exitAria'));
    $('progressTrack').setAttribute('aria-label', U('progressAria'));
    Array.prototype.forEach.call($('langSeg').querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false');
    });
  }

  function render() {
    applyLang();
    var s = STEPS[state.step];
    var pct = Math.round(((state.step + 1) / STEPS.length) * 100);
    $('progressFill').style.width = pct + '%';
    $('progressTrack').setAttribute('aria-valuenow', pct);
    if (s.type === 'finish') { renderFinish(); return; }

    var theory = s.type === 'theory';
    var html = '<div class="step-kicker">' + (theory ? U('theory') : U('practice')) + ' · ' + U('step') + ' ' + (state.step + 1) + ' ' + U('of') + ' ' + STEPS.length + '</div>' +
      '<h1 class="step-title">' + L(s.title) + '</h1>';
    var hideDesc = false;
    if (!hideDesc) html += '<p class="step-desc">' + L(s.desc) + '</p>';
    html += theory ? renderTheory(s) : renderPractice(s);
    var scroller = $('content'), keep = scroller.getAttribute('data-step') === String(state.step) ? scroller.scrollTop : 0;
    scroller.innerHTML = html;
    scroller.setAttribute('data-step', String(state.step));
    scroller.scrollTop = keep;

    var bottom = renderBank(s);
    if (!theory && state.checked) {
      bottom += '<div class="feedback ' + (state.ok ? 'ok' : 'bad') + '" role="status"><div class="feedback-title">' + (state.ok ? U('great') : U('wrong')) + '</div>' +
        '<button class="why-toggle" data-act="why">' + (state.whyOpen ? U('whyClose') : U('whyOpen')) + '</button>' +
        (state.whyOpen ? '<div class="why-box">' + L(s.why) + '</div>' : '') + '</div>';
    }
    var cta;
    if (theory) cta = '<button class="cta-btn" data-act="next">' + U('next') + '</button>';
    else if (!state.checked) cta = '<button class="util-btn" data-act="reset" aria-label="' + U('resetAria') + '">↺</button><button class="cta-btn" data-act="check"' + (isReady() ? '' : ' disabled') + '>' + U('check') + '</button>';
    else if (state.ok) cta = '<button class="cta-btn green" data-act="next">' + U('next') + '</button>';
    else cta = '<button class="cta-btn orange" data-act="retry">' + U('retry') + '</button>';
    bottom += '<div class="action-row">' + cta + '</div>';
    $('bottom').innerHTML = bottom;
  }

  function openModal(html) { $('modal').innerHTML = html; $('overlay').hidden = false; }
  function closeModal() { $('overlay').hidden = true; }
  function go(n) { state.step = n; resetStepState(); render(); $('content').scrollTop = 0; }

  function onAction(act, i) {
    var s = STEPS[state.step], locked = state.checked && state.ok;
    if (act === 'back') {
      if (state.step > 0) {
        go(state.step - 1);
      } else {
        var referrer = document.referrer;
        var isSameOrigin = referrer && new URL(referrer, window.location.href).origin === window.location.origin;
        if (isSameOrigin && referrer !== window.location.href) {
          window.history.back();
        } else {
          window.location.assign('/app/?tab=lessons');
        }
      }
    } else if (act === 'hint') {
      openModal('<h3>' + U('hintTitle') + '</h3><p>' + (s.hint ? L(s.hint) : '') + '</p><button class="cta-btn" data-act="close">' + U('gotIt') + '</button>');
    } else if (act === 'exit') {
      openModal('<h3>' + U('exitTitle') + '</h3><p>' + U('exitText') + '</p><button class="cta-btn" data-act="close">' + U('stay') + '</button><button class="ghost-btn" data-act="leave">' + U('exitAria') + '</button>');
    } else if (act === 'close') { closeModal();
    } else if (act === 'leave') { window.location.assign('/app/?tab=lessons');
    } else if (act === 'restart') { closeModal(); init(); $('content').scrollTop = 0;
    } else if (act === 'next') { go(state.step + 1);
    } else if (act === 'chip' && !locked) {
      state.checked = false;
      if (s.type === 'gap') state.gapVal = i;
      if (s.type === 'match' && state.matchVals.indexOf(i) === -1) { var f = state.matchVals.indexOf(null); if (f !== -1) state.matchVals[f] = i; }
      render();
    } else if (act === 'slot' && !locked) {
      state.checked = false;
      if (s.type === 'gap') state.gapVal = null;
      if (s.type === 'match') state.matchVals[i] = null;
      render();
    } else if (act === 'opt' && !locked) { state.checked = false; state.choiceVal = i; render();
    } else if (act === 'reset' || act === 'retry') { resetStepState(); render();
    } else if (act === 'check') {
      if (!isReady()) return;
      state.ok = evaluate(); state.checked = true; state.whyOpen = false;
      var n = state.tries[state.step] || 0;
      if (state.ok && n === 0) state.firstTry += 1;
      if (!state.ok) state.tries[state.step] = n + 1;
      render();
    } else if (act === 'why') { state.whyOpen = !state.whyOpen; render(); }
  }

  $('app').addEventListener('click', function (e) {
    var lb = e.target.closest ? e.target.closest('[data-lang]') : null;
    if (lb) {
      lang = lb.getAttribute('data-lang');
      try { localStorage.setItem('aria-lang', lang); } catch (err) {}
      if (!$('overlay').hidden) closeModal();
      render();
      return;
    }
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t || t.disabled) return;
    var i = t.getAttribute('data-i');
    onAction(t.getAttribute('data-act'), i === null ? null : parseInt(i, 10));
  });
  $('overlay').addEventListener('click', function (e) { if (e.target === $('overlay')) closeModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

  init();
})();
