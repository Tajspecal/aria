import json
from pathlib import Path


LANGUAGE_DATA_PATH = (
    Path(__file__).parent
    / 'static'
    / 'users'
    / 'data'
    / 'languages.json'
)


def _iter_language_records(data):
    for family in data['families']:
        for branch in family.get('branches', []):
            for group in branch.get('groups', []):
                for language in group.get('languages', []):
                    yield {
                        **language,
                        'family': family['name_ru'],
                        'branch': branch['name_ru'],
                        'group': group['name_ru'],
                    }


def _load_language_catalog():
    data = json.loads(LANGUAGE_DATA_PATH.read_text(encoding='utf-8'))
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
ACTIVE_LANGUAGES = sorted(
    (
        language for language in LANGUAGE_CATALOG
        if language.get('course_available') or language['bridge']
    ),
    key=lambda language: language.get('course_order', 999),
)
SUPPORTED_LANGUAGE_CODES = frozenset(
    language['iso']
    for language in ACTIVE_LANGUAGES
    if language.get('course_available') and not language['bridge']
)


def normalize_language_code(code):
    normalized_code = code.strip().lower()
    return LANGUAGE_CODE_ALIASES.get(normalized_code, normalized_code)
