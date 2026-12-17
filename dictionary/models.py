from django.core.cache import cache
from django.db import models
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver


class LanguageGroup(models.Model):
    branch_id = models.IntegerField(null=True, blank=True)
    parent_group = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        db_column='parent_group_id',
    )
    name_ru = models.CharField(max_length=150)
    name_en = models.CharField(max_length=150)

    class Meta:
        db_table = 'language_groups'

    def __str__(self):
        return self.name_ru


class Language(models.Model):
    group = models.ForeignKey(
        LanguageGroup,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        db_column='group_id',
    )
    code = models.CharField(max_length=20, unique=True)
    name_ru = models.CharField(max_length=100)
    name_en = models.CharField(max_length=100)
    native_name = models.CharField(max_length=100, null=True, blank=True)

    class Meta:
        db_table = 'languages'

    def __str__(self):
        return f"{self.name_ru} ({self.code})"


class Concept(models.Model):
    meaning_en = models.TextField()
    category_code = models.CharField(max_length=50)
    part_of_speech = models.CharField(max_length=20, null=True, blank=True)
    difficulty_level = models.IntegerField(default=1, null=True, blank=True)

    class Meta:
        db_table = 'concepts'

    def __str__(self):
        return f"{self.meaning_en} [{self.category_code}]"


def clear_dictionary_entries_cache_for_models(**kwargs):
    for course in ('all', 'sgh', 'tj', 'tgk', 'pes', 'fas', 'yai'):
        for limit in ('all', '50', '200'):
            for offset in range(0, 500, 50):
                cache.delete(f'dictionary_entries:newest:{course}:{limit}:{offset}')


post_save.connect(clear_dictionary_entries_cache_for_models, sender=Concept)
post_delete.connect(clear_dictionary_entries_cache_for_models, sender=Concept)


class DictionaryEntry(models.Model):
    language = models.ForeignKey(
        Language,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        db_column='language_id',
    )
    concept = models.ForeignKey(
        Concept,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        db_column='concept_id',
    )
    word_native = models.TextField()
    transcription = models.TextField(null=True, blank=True)
    created_by = models.UUIDField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    word_alt = models.TextField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True, null=True, blank=True)
    audio_url = models.TextField(null=True, blank=True)
    likes = models.SmallIntegerField(default=0, null=True, blank=True)

    class Meta:
        db_table = 'dictionary'

    def __str__(self):
        return self.word_native


@receiver([post_save, post_delete], sender=DictionaryEntry)
def clear_dictionary_entries_cache(**kwargs):
    for course in ('all', 'sgh', 'tj', 'tgk', 'pes', 'fas', 'yai'):
        for limit in ('all', '50', '200'):
            for offset in range(0, 500, 50):
                cache.delete(f'dictionary_entries:newest:{course}:{limit}:{offset}')