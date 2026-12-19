import json
from pathlib import Path

from users.country_catalog import COUNTRIES


LANGUAGE_DATA_PATH = (
    Path(__file__).resolve().parent.parent
    / 'static'
    / 'interface'
    / 'data'
    / 'languages.json'
)


def _iter_catalog_records(records, path):
    if records is None:
        return
    if isinstance(records, dict):
        records = [records]
    if not isinstance(records, list):
        raise ValueError(f'Expected a list or object at {path}.')
    for index, record in enumerate(records):
        if not isinstance(record, dict):
            raise ValueError(f'Expected an object at {path}[{index}].')
        yield record


def _iter_language_records(data):
    for family in _iter_catalog_records(data.get('families'), 'families'):
        for branch in _iter_catalog_records(
            family.get('branches'),
            f"family {family.get('name_ru', '')!r}.branches",
        ):
            for group in _iter_catalog_records(
                branch.get('groups'),
                f"branch {branch.get('name_ru', '')!r}.groups",
            ):
                for language in _iter_catalog_records(
                    group.get('languages'),
                    f"group {group.get('name_ru', '')!r}.languages",
                ):
                    yield {
                        **language,
                        'family': family['name_ru'],
                        'branch': branch['name_ru'],
                        'group': group['name_ru'],
                    }


def _load_language_catalog():
    data = json.loads(LANGUAGE_DATA_PATH.read_text(encoding='utf-8-sig'))
    records = []
    aliases = {}
    seen_codes = set()

    for source in _iter_language_records(data):
        app_code = source['app_code']
        iso_code = source['iso_639_3']
        if app_code in seen_codes:
            raise ValueError(f'Duplicate application language code: {app_code}')
        seen_codes.add(app_code)

        record = {
            **source,
            'iso': app_code,
            'country_code': source.get('country_code', ''),
            'native': source.get('native', source['name_en']),
            'progress': 0,
            'bridge': source.get('bridge', False),
            'name': {
                'ru': source['name_ru'],
                'tg': source.get('name_tg', source['name_ru']),
                'en': source['name_en'],
                'fa': source.get('name_fa', source['name_en']),
            },
        }
        records.append(record)

        for alias in (iso_code, *source.get('aliases', [])):
            previous_code = aliases.get(alias)
            if previous_code is not None and previous_code != app_code:
                raise ValueError(f'Language code alias is ambiguous: {alias}')
            aliases[alias] = app_code

    expected_count = data['meta']['language_count']
    if len(records) != expected_count:
        raise ValueError(
            f'Language catalog contains {len(records)} records; '
            f'expected {expected_count}.'
        )

    return records, aliases


LANGUAGE_CATALOG, LANGUAGE_CODE_ALIASES = _load_language_catalog()
LANGUAGE_CODE_ALIASES.update({
    'tg': 'tj',
    'tgk': 'tj',
    'fas': 'pes',
    'fa': 'pes',
})
ACTIVE_LANGUAGES = sorted(
    (
        language for language in LANGUAGE_CATALOG
        if language.get('course_available') or language['bridge']
    ),
    key=lambda language: language.get('course_order', 999),
)
SUPPORTED_LANGUAGE_CODES = frozenset(
    ['other']
    + [
        language['iso']
        for language in ACTIVE_LANGUAGES
        if language.get('course_available') and not language['bridge']
    ]
)

_REGION_COUNTRY_CODE_ALIASES = {
    'диаспора': 'IL',
    'фарерские острова': 'FO',
    'европа (древность)': 'DE',
    'юг франции': 'FR',
    'галисия': 'ES',
    'сардиния': 'IT',
    'древний рим': 'IT',
    'уэльс': 'GB',
    'шотландия': 'GB',
    'бретань': 'FR',
    'пенджаб': 'IN',
    'северная и южная осетия': 'RU',
    'персия': 'IR',
    'мидия': 'IR',
    'парфия': 'IR',
    'согдиана': 'UZ',
    'хорезм': 'UZ',
    'бактрия': 'AF',
    'хотан': 'CN',
    'северное причерноморье': 'UA',
    'северный кавказ': 'RU',
    'карелия': 'RU',
    'лапландия': 'FI',
    'удмуртия': 'RU',
    'коми': 'RU',
    'марий эл': 'RU',
    'мордовия': 'RU',
    'ямал': 'RU',
    'киргизия': 'KG',
    'татарстан': 'RU',
    'башкортостан': 'RU',
    'синьцзян': 'CN',
    'якутия': 'RU',
    'тыва': 'RU',
    'чувашия': 'RU',
    'калмыкия': 'RU',
    'бурятия': 'RU',
    'сибирь': 'RU',
    'корея': 'KR',
    'окинава': 'JP',
    'шанхай': 'CN',
    'гуандун': 'CN',
    'гонконг': 'HK',
    'юг китая': 'CN',
    'тибет': 'CN',
    'мьянма': 'MM',
    'ближний восток': 'SA',
    'северная африка': 'EG',
    'восточная африка': 'TZ',
    'юар': 'ZA',
    'др конго': 'CD',
    'западная африка': 'SN',
    'ява': 'ID',
    'гавайи': 'US',
    'андхра-прадеш': 'IN',
    'карнатака': 'IN',
    'керала': 'IN',
    'чечня': 'RU',
    'дагестан': 'RU',
    'абхазия': 'GE',
    'адыгея': 'RU',
    'сша': 'US',
    'анды': 'PE',
    'страна басков': 'ES',
    'хоккайдо': 'JP',
}


def language_country_code(language):
    explicit_code = language.get('country_code')
    if explicit_code:
        return explicit_code.upper()

    region = language.get('region', '').casefold()
    matches = []
    for country in COUNTRIES:
        if country['code'] in {'OTHER', 'NONE'}:
            continue
        for name in country['name'].values():
            index = region.find(name.casefold())
            if index >= 0:
                matches.append((index, -len(name), country['code']))
    for region_name, code in _REGION_COUNTRY_CODE_ALIASES.items():
        index = region.find(region_name)
        if index >= 0:
            matches.append((index, -len(region_name), code))

    return min(matches)[2] if matches else ''


LANGUAGE_COUNTRY_CODES = {
    language['iso']: language_country_code(language)
    for language in LANGUAGE_CATALOG
}


def normalize_language_code(code):
    normalized_code = code.strip().lower()
    return LANGUAGE_CODE_ALIASES.get(normalized_code, normalized_code)
