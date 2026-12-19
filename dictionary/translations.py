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

DICTIONARY_TEXT = _TRANSLATION_DATA['dictionary_text']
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
