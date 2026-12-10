from django.contrib import admin
from .models import LanguageGroup, Language, Concept, DictionaryEntry


@admin.register(LanguageGroup)
class LanguageGroupAdmin(admin.ModelAdmin):
    list_display = ('id', 'name_ru', 'name_en', 'parent_group')


@admin.register(Language)
class LanguageAdmin(admin.ModelAdmin):
    list_display = ('id', 'code', 'name_ru', 'name_en', 'native_name', 'group')
    list_filter = ('group',)
    search_fields = ('code', 'name_ru', 'name_en', 'native_name')


@admin.register(Concept)
class ConceptAdmin(admin.ModelAdmin):
    list_display = ('id', 'meaning_en', 'category_code', 'part_of_speech', 'difficulty_level')
    list_filter = ('category_code', 'part_of_speech')
    search_fields = ('meaning_en', 'category_code')


@admin.register(DictionaryEntry)
class DictionaryEntryAdmin(admin.ModelAdmin):
    list_display = ('id', 'word_native', 'word_alt', 'transcription', 'language', 'concept')
    list_filter = ('language',)
    search_fields = ('word_native', 'word_alt', 'transcription')