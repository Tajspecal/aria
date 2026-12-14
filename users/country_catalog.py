import json
from pathlib import Path


COUNTRY_DATA_PATH = (
    Path(__file__).parent
    / 'static'
    / 'users'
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


def get_country_choices():
    return COUNTRY_CHOICES
