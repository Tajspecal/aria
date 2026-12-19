from django.conf import settings
from django.core.cache import cache
from django.db import models, transaction
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver
from django.utils import timezone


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


class DictionarySubmission(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending review'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'

    class TranslationLanguage(models.TextChoices):
        RUSSIAN = 'ru', 'Russian'
        TAJIK = 'tg', 'Tajik'
        ENGLISH = 'en', 'English'
        PERSIAN = 'fa', 'Persian'

    language = models.ForeignKey(Language, on_delete=models.PROTECT)
    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='dictionary_submissions',
    )
    show_author = models.BooleanField(default=False)
    word_native = models.CharField(max_length=200)
    word_alt = models.CharField(max_length=200, blank=True)
    translation = models.CharField(max_length=500)
    translation_language = models.CharField(
        max_length=2,
        choices=TranslationLanguage.choices,
    )
    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_dictionary_submissions',
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ('-created_at', '-pk')

    def __str__(self):
        return f'{self.word_native} ({self.language.code})'

    @transaction.atomic
    def approve(self, reviewed_by=None):
        submission = type(self).objects.select_for_update().get(pk=self.pk)
        if submission.status != self.Status.PENDING:
            return False

        concept = Concept.objects.create(
            meaning_en=submission.translation
            if submission.translation_language == 'en'
            else '',
            category_code='basic',
        )
        DictionaryEntry.objects.create(
            language=submission.language,
            concept=concept,
            word_native=submission.word_native,
            word_alt=submission.word_alt,
        )

        translation_language_codes = {
            'ru': ('rus', 'Русский', 'Russian'),
            'tg': ('tj', 'Таджикский', 'Tajik'),
            'fa': ('fas', 'Персидский', 'Persian'),
        }
        translation_language = translation_language_codes.get(
            submission.translation_language,
        )
        if translation_language:
            code, name_ru, name_en = translation_language
            language, _ = Language.objects.get_or_create(
                code=code,
                defaults={'name_ru': name_ru, 'name_en': name_en},
            )
            DictionaryEntry.objects.create(
                language=language,
                concept=concept,
                word_native=submission.translation,
            )

        submission.status = self.Status.APPROVED
        submission.reviewed_by = reviewed_by
        submission.reviewed_at = timezone.now()
        submission.save(update_fields=('status', 'reviewed_by', 'reviewed_at'))
        self.status = submission.status
        self.reviewed_by = submission.reviewed_by
        self.reviewed_at = submission.reviewed_at
        return True


class DictionarySubmissionVote(models.Model):
    submission = models.ForeignKey(
        DictionarySubmission,
        on_delete=models.CASCADE,
        related_name='votes',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='dictionary_submission_votes',
    )
    is_correct = models.BooleanField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('submission', 'user'),
                name='unique_dictionary_submission_vote',
            ),
        ]


@receiver([post_save, post_delete], sender=DictionaryEntry)
def clear_dictionary_entries_cache(**kwargs):
    for course in ('all', 'sgh', 'tj', 'tgk', 'pes', 'fas', 'yai'):
        for limit in ('all', '50', '200'):
            for offset in range(0, 500, 50):
                cache.delete(f'dictionary_entries:newest:{course}:{limit}:{offset}')