from django.conf import settings
from django.db import models, transaction
from django.utils import timezone

from dictionary.models import Concept, DictionaryEntry, Language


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
            meaning_en=submission.translation if submission.translation_language == 'en' else '',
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
        translation_language = translation_language_codes.get(submission.translation_language)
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

