from collections import defaultdict

from dictionary.models import DictionaryEntry


_TRANSLATION_LANGUAGE_CODES = {
    'rus': 'ru',
    'tj': 'tg',
    'fas': 'fa',
}
_COGNATE_LANGUAGE_CODES = {
    'tj': 'tgk',
    'fas': 'fas',
    'wbl': 'wbl',
    'rush': 'rut',
    'yah': 'yah',
    'yai': 'yai',
    'pus': 'pus',
    'kmr': 'kmr',
    'oss': 'oss',
}
_CATEGORY_FILTERS = {
    'family': 'family',
    'family_kinship': 'family',
    'nature': 'nature',
    'nature_landscape': 'nature',
    'animals': 'nature',
    'animals_birds': 'nature',
    'agriculture': 'nature',
    'time_seasons': 'nature',
    'food': 'food',
    'food_drinks': 'food',
    'house_dwelling': 'home',
    'household_tools': 'home',
    'actions': 'verbs',
    'verbs_actions': 'verbs',
}
_PARTS_OF_SPEECH = {
    'adjective': 'adjective',
    'adverb': 'adverb',
    'conjunction': 'conjunction',
    'noun': 'noun',
    'numeral': 'numeral',
    'phrase': 'phrase',
    'pronoun': 'pron',
    'verb': 'verb',
}


def get_shughni_dictionary_entries():
    entries = list(
        DictionaryEntry.objects.filter(language__code='sgh')
        .select_related('concept')
        .order_by('id')
    )
    concept_ids = {entry.concept_id for entry in entries if entry.concept_id}
    related_entries = (
        DictionaryEntry.objects.filter(
            concept_id__in=concept_ids,
            language__code__in=set(_TRANSLATION_LANGUAGE_CODES) | set(_COGNATE_LANGUAGE_CODES),
        )
        .select_related('language')
        .order_by('id')
    )

    related_by_concept = defaultdict(
        lambda: {
            'translations': defaultdict(list),
            'cognates': defaultdict(list),
        }
    )
    for related in related_entries:
        if not related.concept_id:
            continue
        language_code = related.language.code
        word = related.word_native.strip()
        if not word:
            continue
        data = related_by_concept[related.concept_id]
        translation_code = _TRANSLATION_LANGUAGE_CODES.get(language_code)
        if translation_code:
            data['translations'][translation_code].append(word)
        cognate_code = _COGNATE_LANGUAGE_CODES.get(language_code)
        if cognate_code:
            data['cognates'][cognate_code].append({
                'lat': word,
                'cyr': related.word_alt or '',
            })

    result = []
    for entry in entries:
        concept = entry.concept
        related = related_by_concept.get(entry.concept_id, {})
        translations = related.get('translations', {})
        translation_map = {
            code: ' / '.join(dict.fromkeys(words))
            for code, words in translations.items()
        }
        translation_map['en'] = concept.meaning_en if concept else ''
        cognates = {}
        for language_code, words in related.get('cognates', {}).items():
            cognates[language_code] = {
                'lat': ' / '.join(dict.fromkeys(word['lat'] for word in words)),
                'cyr': ' / '.join(dict.fromkeys(word['cyr'] for word in words if word['cyr'])),
            }

        category_code = concept.category_code if concept else ''
        part_of_speech = concept.part_of_speech if concept else ''
        result.append({
            'id': f'db-sgh-{entry.pk}',
            'course': 'sgh',
            'cat': _CATEGORY_FILTERS.get(category_code, 'basic'),
            'pos': _PARTS_OF_SPEECH.get(part_of_speech, ''),
            'isNew': False,
            'latin': entry.word_native,
            'cyrillic': entry.word_alt or '',
            'ipa': entry.transcription or '',
            'trMap': translation_map,
            'meaning': concept.meaning_en if concept else '',
            'likes': entry.likes or 0,
            'cognates': cognates,
        })
    return result
