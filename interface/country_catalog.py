import json
from pathlib import Path


COUNTRY_DATA_PATH = (
    Path(__file__).resolve().parent.parent
    / 'static'
    / 'interface'
    / 'data'
    / 'countries.json'
)

COUNTRY_NAME_OVERRIDES = {
    'TJ': {
        'ru': 'Таджикистан',
        'tg': 'Тоҷикистон',
        'en': 'Tajikistan',
        'fa': 'تاجیکستان',
    },
    'IR': {
        'ru': 'Иран',
        'tg': 'Эрон',
        'en': 'Iran',
        'fa': 'ایران',
    },
    'AF': {
        'ru': 'Афганистан',
        'tg': 'Афғонистон',
        'en': 'Afghanistan',
        'fa': 'افغانستان',
    },
    'RU': {
        'ru': 'Россия',
        'tg': 'Русия',
        'en': 'Russia',
        'fa': 'روسیه',
    },
    'UZ': {
        'ru': 'Узбекистан',
        'tg': 'Ӯзбекистон',
        'en': 'Uzbekistan',
        'fa': 'ازبکستان',
    },
    'KZ': {
        'ru': 'Казахстан',
        'tg': 'Қазоқистон',
        'en': 'Kazakhstan',
        'fa': 'قزاقستان',
    },
    'KG': {
        'ru': 'Кыргызстан',
        'tg': 'Қирғизистон',
        'en': 'Kyrgyzstan',
        'fa': 'قرقیزستان',
    },
    'DE': {
        'ru': 'Германия',
        'tg': 'Олмон',
        'en': 'Germany',
        'fa': 'آلمان',
    },
    'US': {
        'ru': 'США',
        'tg': 'ИМА',
        'en': 'United States',
        'fa': 'ایالات متحده',
    },
    'TR': {
        'ru': 'Турция',
        'tg': 'Туркия',
        'en': 'Turkey',
        'fa': 'ترکیه',
    },
}

COUNTRY_FLAG_OVERRIDES = {
    'TJ': '🇹🇯',
    'IR': '🇮🇷',
    'AF': '🇦🇫',
    'RU': '🇷🇺',
    'UZ': '🇺🇿',
    'KZ': '🇰🇿',
    'KG': '🇰🇬',
    'DE': '🇩🇪',
    'US': '🇺🇸',
    'TR': '🇹🇷',
}

COUNTRY_OFFICIAL_LANGUAGES_PATH = (
    Path(__file__).resolve().parent.parent
    / 'static'
    / 'interface'
    / 'data'
    / 'country-official-languages.json'
)


def _load_country_official_languages():
    data = json.loads(
        COUNTRY_OFFICIAL_LANGUAGES_PATH.read_text(encoding='utf-8-sig'),
    )
    if not isinstance(data, dict):
        raise ValueError('Country official languages must be a JSON object.')

    languages_by_country = {}
    for country_code, language_codes in data.items():
        if (
            not isinstance(country_code, str)
            or not isinstance(language_codes, list)
            or any(not isinstance(code, str) for code in language_codes)
        ):
            raise ValueError(
                f'Invalid official language data for country {country_code!r}.',
            )
        languages_by_country[country_code] = set(language_codes)
    return languages_by_country


def _load_countries():
    data = json.loads(COUNTRY_DATA_PATH.read_text(encoding='utf-8'))
    records = []
    seen_codes = set()

    for source in data['countries']:
        code = source['code'].upper()
        if code in seen_codes:
            raise ValueError(f'Duplicate country code: {code}')
        if len(code) > 5:
            raise ValueError(f'Country code exceeds profile field length: {code}')
        seen_codes.add(code)

        source_names = source['name']
        names = {
            'ru': source_names['ru'],
            'tg': source_names.get('tg', source_names['ru']),
            'en': source_names['en'],
            'fa': source_names['en'],
        }
        names.update(COUNTRY_NAME_OVERRIDES.get(code, {}))
        records.append({
            'code': code,
            'flag': COUNTRY_FLAG_OVERRIDES.get(code, ''),
            'main': source.get('main', False),
            'name': names,
        })

    records.extend((
        {
            'code': 'OTHER',
            'flag': '🌍',
            'name': {
                'ru': 'Другая',
                'tg': 'Дигар',
                'en': 'Other',
                'fa': 'سایر',
            },
        },
        {
            'code': 'NONE',
            'flag': '🌍',
            'name': {
                'ru': 'Не указана',
                'tg': 'Нишон дода нашудааст',
                'en': 'Not specified',
                'fa': 'مشخص نشده',
            },
        },
    ))
    return records


COUNTRIES = _load_countries()
COUNTRY_CODES = frozenset(
    country['code']
    for country in COUNTRIES
    if country['code'] != 'NONE'
)
COUNTRY_CHOICES = tuple(
    (country['code'], country['name']['ru'])
    for country in COUNTRIES
)
COUNTRY_OFFICIAL_LANGUAGES = _load_country_official_languages()


def get_country_choices():
    return COUNTRY_CHOICES
