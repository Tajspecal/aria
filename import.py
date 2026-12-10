import csv
import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from dictionary.models import LanguageGroup, Language, Concept, DictionaryEntry


def to_int(val):
    return int(float(val)) if val and val.strip() else None


def to_str(val):
    return val.strip() if val and val.strip() else None


print("1. Загрузка языковых групп...")
with open('data/language_groups_rows.csv', encoding='utf-8') as f:
    # Сначала создаём записи без родительской ссылки, чтобы избежать ошибок порядка ID
    rows = list(csv.DictReader(f))
    for r in rows:
        LanguageGroup.objects.update_or_create(
            id=int(r['id']),
            defaults={
                'branch_id': to_int(r['branch_id']),
                'name_ru': r['name_ru'],
                'name_en': r['name_en'],
            }
        )
    # Затем проставляем parent_group_id
    for r in rows:
        parent_id = to_int(r['parent_group_id'])
        if parent_id:
            LanguageGroup.objects.filter(id=int(r['id'])).update(parent_group_id=parent_id)

print("2. Загрузка языков...")
with open('data/languages_rows.csv', encoding='utf-8') as f:
    for r in csv.DictReader(f):
        Language.objects.update_or_create(
            id=int(r['id']),
            defaults={
                'group_id': to_int(r['group_id']),
                'code': r['code'],
                'name_ru': r['name_ru'],
                'name_en': r['name_en'],
                'native_name': to_str(r['native_name']),
            }
        )

print("3. Загрузка понятий (concepts)...")
with open('data/concepts_rows.csv', encoding='utf-8') as f:
    concepts = [
        Concept(
            id=int(r['id']),
            meaning_en=r['meaning_en'],
            category_code=r['category_code'],
            part_of_speech=to_str(r['part_of_speech']),
            difficulty_level=to_int(r['difficulty_level']) or 1,
        )
        for r in csv.DictReader(f)
    ]
    Concept.objects.bulk_create(concepts, ignore_conflicts=True)

print("4. Загрузка словаря (dictionary)...")
with open('data/dictionary_rows.csv', encoding='utf-8') as f:
    entries = [
        DictionaryEntry(
            id=int(r['id']),
            language_id=to_int(r['language_id']),
            concept_id=to_int(r['concept_id']),
            word_native=r['word_native'],
            transcription=to_str(r['transcription']),
            created_by=to_str(r['created_by']),
            word_alt=to_str(r['word_alt']),
            audio_url=to_str(r['audio_url']),
            likes=to_int(r['likes']) or 0,
        )
        for r in csv.DictReader(f)
    ]
    DictionaryEntry.objects.bulk_create(entries, ignore_conflicts=True)

print("Готово! Итого в базе:")
print(f"Групп: {LanguageGroup.objects.count()}")
print(f"Языков: {Language.objects.count()}")
print(f"Понятий: {Concept.objects.count()}")
print(f"Слов: {DictionaryEntry.objects.count()}")