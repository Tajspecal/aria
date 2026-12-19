from django.contrib import admin
from django.contrib import messages
from django.utils import timezone
from .models import (
    Concept,
    DictionaryEntry,
    DictionarySubmission,
    DictionarySubmissionVote,
    Language,
    LanguageGroup,
)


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


@admin.register(DictionarySubmission)
class DictionarySubmissionAdmin(admin.ModelAdmin):
    list_display = (
        'word_native',
        'language',
        'translation',
        'submitted_by',
        'status',
        'created_at',
        'vote_summary',
    )
    list_filter = ('status', 'language', 'translation_language')
    search_fields = ('word_native', 'word_alt', 'translation', 'submitted_by__username')
    readonly_fields = ('submitted_by', 'created_at', 'reviewed_by', 'reviewed_at', 'vote_summary')
    actions = ('approve_submissions', 'reject_submissions')

    @admin.display(description='Correct / incorrect')
    def vote_summary(self, submission):
        votes = submission.votes.all()
        correct = votes.filter(is_correct=True).count()
        incorrect = votes.filter(is_correct=False).count()
        return f'{correct} / {incorrect}'

    @admin.action(description='Approve selected submissions and publish words')
    def approve_submissions(self, request, queryset):
        approved = sum(
            submission.approve(reviewed_by=request.user)
            for submission in queryset.filter(status=DictionarySubmission.Status.PENDING)
        )
        self.message_user(request, f'{approved} submission(s) approved.', messages.SUCCESS)

    @admin.action(description='Reject selected submissions')
    def reject_submissions(self, request, queryset):
        rejected = queryset.filter(status=DictionarySubmission.Status.PENDING).update(
            status=DictionarySubmission.Status.REJECTED,
            reviewed_by=request.user,
            reviewed_at=timezone.now(),
        )
        self.message_user(request, f'{rejected} submission(s) rejected.', messages.SUCCESS)


@admin.register(DictionarySubmissionVote)
class DictionarySubmissionVoteAdmin(admin.ModelAdmin):
    list_display = ('submission', 'user', 'is_correct', 'created_at')
    list_filter = ('is_correct',)
    search_fields = ('submission__word_native', 'user__username')