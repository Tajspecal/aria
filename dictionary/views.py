import json

from django.contrib.auth.decorators import login_required
from django.db import IntegrityError, transaction
from django.db.models import Count, Q
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods, require_POST

from interface.models import DictionarySubmission, DictionarySubmissionVote
from interface.language_catalog import normalize_language_code
from users.models import Profile

from interface.dictionary_data import get_dictionary_entries
from .models import DictionaryEntry, Language


@login_required
@require_http_methods(['GET'])
def dictionary_entries(request, course_iso):
    normalized = normalize_language_code(course_iso)
    if normalized not in {'sgh', 'tj', 'pes', 'yai'}:
        return JsonResponse({'error': 'Неизвестный язык словаря.'}, status=400)
    try:
        limit = min(max(int(request.GET.get('limit', '50')), 1), 200)
        offset = max(int(request.GET.get('offset', '0')), 0)
    except (TypeError, ValueError):
        return JsonResponse({'error': 'Некорректный диапазон слов.'}, status=400)

    entries = get_dictionary_entries(normalized, limit=limit, offset=offset)
    database_code = 'tj' if normalized == 'tj' else 'fas' if normalized == 'pes' else normalized
    total = DictionaryEntry.objects.filter(language__code=database_code).count()
    return JsonResponse({
        'entries': entries,
        'total': total,
        'offset': offset,
        'limit': limit,
        'has_more': offset + len(entries) < total,
    })


@login_required
@require_http_methods(['GET', 'POST'])
def dictionary_submissions(request):
    if request.method == 'GET':
        profile, _ = Profile.objects.get_or_create(user=request.user)
        submissions = (
            DictionarySubmission.objects.filter(status=DictionarySubmission.Status.PENDING)
            .select_related('language', 'submitted_by')
            .annotate(
                correct_votes=Count('votes', filter=Q(votes__is_correct=True)),
                incorrect_votes=Count('votes', filter=Q(votes__is_correct=False)),
            )
        )
        submission_ids = [submission.pk for submission in submissions]
        user_votes = {
            vote.submission_id: vote.is_correct
            for vote in DictionarySubmissionVote.objects.filter(
                submission_id__in=submission_ids,
                user=request.user,
            )
        }
        return JsonResponse({
            'pending_count': len(submission_ids),
            'show_my_author': profile.show_dictionary_author,
            'submissions': [
                {
                    'id': submission.pk,
                    'language': submission.language.name_ru,
                    'word': submission.word_native,
                    'word_alt': submission.word_alt,
                    'translation': submission.translation,
                    'translation_language': submission.get_translation_language_display(),
                    'submitted_by': submission.submitted_by.username
                    if submission.show_author or submission.submitted_by_id == request.user.pk
                    else '',
                    'show_author': submission.show_author,
                    'created_at': submission.created_at.isoformat(),
                    'correct_votes': submission.correct_votes,
                    'incorrect_votes': submission.incorrect_votes,
                    'is_own': submission.submitted_by_id == request.user.pk,
                    'can_edit': submission.submitted_by_id == request.user.pk
                    and submission.correct_votes + submission.incorrect_votes == 0,
                    'can_vote': submission.submitted_by_id != request.user.pk
                    and submission.pk not in user_votes,
                    'my_vote': user_votes.get(submission.pk),
                }
                for submission in submissions
            ],
        })

    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)
    if not isinstance(payload, dict):
        return JsonResponse({'error': 'Expected a JSON object.'}, status=400)

    word = str(payload.get('word', '')).strip()
    word_alt = str(payload.get('word_alt', '')).strip()
    translation = str(payload.get('translation', '')).strip()
    language_code = str(payload.get('language', '')).strip().lower()
    translation_language = str(payload.get('translation_language', '')).strip().lower()
    if not word or not translation or len(word) > 200 or len(word_alt) > 200 or len(translation) > 500:
        return JsonResponse({'error': 'Word, optional alternate spelling, or translation is invalid.'}, status=400)
    if translation_language not in DictionarySubmission.TranslationLanguage.values:
        return JsonResponse({'error': 'Unsupported translation language.'}, status=400)

    language = Language.objects.filter(code=language_code).first()
    if language is None:
        return JsonResponse({'error': 'Unsupported dictionary language.'}, status=400)
    duplicate_entry = DictionaryEntry.objects.filter(language=language, word_native__iexact=word).exists()
    duplicate_submission = DictionarySubmission.objects.filter(
        language=language,
        word_native__iexact=word,
        status=DictionarySubmission.Status.PENDING,
    ).exists()
    if duplicate_entry or duplicate_submission:
        return JsonResponse({'error': 'This word is already in the dictionary or awaiting review.'}, status=409)

    profile, _ = Profile.objects.get_or_create(user=request.user)
    submission = DictionarySubmission.objects.create(
        language=language,
        submitted_by=request.user,
        show_author=profile.show_dictionary_author,
        word_native=word,
        word_alt=word_alt,
        translation=translation,
        translation_language=translation_language,
    )
    return JsonResponse({
        'id': submission.pk,
        'status': submission.status,
        'pending_count': DictionarySubmission.objects.filter(
            status=DictionarySubmission.Status.PENDING,
        ).count(),
    }, status=201)


@login_required
@require_http_methods(['PATCH'])
def dictionary_author_visibility(request):
    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)
    if not isinstance(payload, dict) or set(payload) != {'show_author'}:
        return JsonResponse({'error': 'Author visibility must be true or false.'}, status=400)
    if type(payload['show_author']) is not bool:
        return JsonResponse({'error': 'Author visibility must be true or false.'}, status=400)

    profile, _ = Profile.objects.get_or_create(user=request.user)
    profile.show_dictionary_author = payload['show_author']
    profile.save(update_fields=('show_dictionary_author',))
    updated_count = DictionarySubmission.objects.filter(submitted_by=request.user).update(
        show_author=profile.show_dictionary_author,
    )
    return JsonResponse({
        'show_author': profile.show_dictionary_author,
        'username': request.user.username,
        'updated_count': updated_count,
    })


@login_required
@require_http_methods(['PATCH'])
def dictionary_submission_update(request, submission_id):
    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)
    if not isinstance(payload, dict):
        return JsonResponse({'error': 'Expected a JSON object.'}, status=400)

    with transaction.atomic():
        try:
            submission = DictionarySubmission.objects.select_for_update().get(pk=submission_id)
        except DictionarySubmission.DoesNotExist:
            return JsonResponse({'error': 'Submission not found.'}, status=404)
        if submission.submitted_by_id != request.user.pk:
            return JsonResponse({'error': 'Only the author can edit this submission.'}, status=403)
        if submission.status != DictionarySubmission.Status.PENDING:
            return JsonResponse({'error': 'Only pending submissions can be edited.'}, status=409)
        if submission.votes.exists():
            return JsonResponse({'error': 'A submission cannot be edited after voting has started.'}, status=409)

        word = str(payload.get('word', '')).strip()
        word_alt = str(payload.get('word_alt', '')).strip()
        translation = str(payload.get('translation', '')).strip()
        if not word or not translation or len(word) > 200 or len(word_alt) > 200 or len(translation) > 500:
            return JsonResponse({'error': 'Word, optional alternate spelling, or translation is invalid.'}, status=400)

        duplicate_entry = DictionaryEntry.objects.filter(
            language=submission.language,
            word_native__iexact=word,
        ).exists()
        duplicate_submission = DictionarySubmission.objects.filter(
            language=submission.language,
            word_native__iexact=word,
            status=DictionarySubmission.Status.PENDING,
        ).exclude(pk=submission.pk).exists()
        if duplicate_entry or duplicate_submission:
            return JsonResponse({'error': 'This word is already in the dictionary or awaiting review.'}, status=409)

        submission.word_native = word
        submission.word_alt = word_alt
        submission.translation = translation
        submission.save(update_fields=('word_native', 'word_alt', 'translation'))

    return JsonResponse({
        'word': submission.word_native,
        'word_alt': submission.word_alt,
        'translation': submission.translation,
    })


@login_required
@require_POST
@transaction.atomic
def dictionary_submission_vote(request, submission_id):
    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)
    if not isinstance(payload, dict) or type(payload.get('is_correct')) is not bool:
        return JsonResponse({'error': 'Vote must be true or false.'}, status=400)

    try:
        submission = DictionarySubmission.objects.select_for_update().get(pk=submission_id)
    except DictionarySubmission.DoesNotExist:
        return JsonResponse({'error': 'Submission not found.'}, status=404)
    if submission.status != DictionarySubmission.Status.PENDING:
        return JsonResponse({'error': 'This submission is no longer awaiting review.'}, status=409)
    if submission.submitted_by_id == request.user.pk:
        return JsonResponse({'error': 'You cannot vote on your own submission.'}, status=403)
    if DictionarySubmissionVote.objects.filter(submission=submission, user=request.user).exists():
        return JsonResponse({'error': 'You have already voted on this submission.'}, status=409)

    try:
        DictionarySubmissionVote.objects.create(
            submission=submission,
            user=request.user,
            is_correct=payload['is_correct'],
        )
    except IntegrityError:
        return JsonResponse({'error': 'You have already voted on this submission.'}, status=409)

    votes = submission.votes.aggregate(
        correct=Count('pk', filter=Q(is_correct=True)),
        incorrect=Count('pk', filter=Q(is_correct=False)),
    )
    return JsonResponse({
        'correct_votes': votes['correct'],
        'incorrect_votes': votes['incorrect'],
        'my_vote': payload['is_correct'],
    })
