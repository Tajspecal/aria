import json
from pathlib import Path


TRANSLATIONS_PATH = (
    Path(__file__).resolve().parent.parent
    / 'static'
    / 'interface'
    / 'data'
    / 'interface-translations.json'
)
_TRANSLATION_DATA = json.loads(
    TRANSLATIONS_PATH.read_text(encoding='utf-8-sig'),
)

UI_TEXT = _TRANSLATION_DATA['ui_text']
AUTH_TEXT = _TRANSLATION_DATA['auth_text']
DICTIONARY_TEXT = _TRANSLATION_DATA['dictionary_text']
GLOBE_LANGUAGE_GROUPS = _TRANSLATION_DATA['globe_language_groups']
DICTIONARY_LANGUAGES_PATH = (
    Path(__file__).resolve().parent.parent
    / 'static'
    / 'interface'
    / 'data'
    / 'dictionary-languages.json'
)
DICTIONARY_LANGUAGES = json.loads(
    DICTIONARY_LANGUAGES_PATH.read_text(encoding='utf-8-sig'),
)


def get_ui_text(language_code):
    return UI_TEXT.get(language_code, UI_TEXT['ru'])
