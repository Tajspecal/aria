import json
import re

from django.contrib.auth.decorators import login_required
from django.http import HttpResponse, HttpResponseForbidden, JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_http_methods

from lessons.language_catalog import normalize_language_code
from lessons.models import LessonContent
from users.profile_data import ACTIVE_LANGUAGES, COUNTRIES
from users.translations import AUTH_TEXT
from users.models import Profile


def _render_shughni_lesson(request, lesson_number):
    visual_editor = request.GET.get('visual_editor') == '1'
    if (
        visual_editor
        and not request.user.has_perm('lessons.change_lessoncontent')
    ):
        return HttpResponseForbidden()

    source = LessonContent.objects.filter(
        lesson_number=lesson_number,
    ).values_list('legacy_source', flat=True).first()
    if source:
        if 'lesson-visual-editor.js' not in source:
            editor_script = (
                '<script src="/static/lessons/lesson-visual-editor.js?v=5"></script>'
            )
            source = source.replace(
                '</body>',
                f'{editor_script}</body>',
                1,
            )
        response = HttpResponse(
            source,
            content_type='text/html; charset=utf-8',
        )
    else:
        response = render(
            request,
            f'lessons/shughni_lesson_{lesson_number}.html',
        )
    if visual_editor:
        response['X-Frame-Options'] = 'SAMEORIGIN'
    return response


@login_required
@ensure_csrf_cookie
@require_http_methods(['GET', 'POST'])
def lesson_visual_overrides_view(request, lesson_number):
    lesson = get_object_or_404(LessonContent, lesson_number=lesson_number)
    if not isinstance(lesson.visual_overrides, dict):
        return JsonResponse(
            {'error': 'Хранилище визуальных изменений повреждено.'},
            status=500,
        )

    if request.method == 'GET':
        return JsonResponse({'overrides': lesson.visual_overrides})
    if not request.user.has_perm('lessons.change_lessoncontent'):
        return HttpResponseForbidden()

    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({'error': 'Некорректный JSON.'}, status=400)
    if not isinstance(payload, dict):
        return JsonResponse({'error': 'Ожидался объект изменений.'}, status=400)

    language = payload.get('language')
    step = payload.get('step')
    node_path = payload.get('path')
    original = payload.get('original')
    text = payload.get('text')
    if (
        not isinstance(language, str)
        or language not in {'ru', 'tg', 'en', 'fa'}
        or not isinstance(step, str)
        or not re.fullmatch(r'lesson:\d{1,3}', step)
        or not isinstance(node_path, str)
        or not re.fullmatch(r'\d+(?:\.\d+){0,64}', node_path)
        or not isinstance(original, str)
        or not isinstance(text, str)
        or len(original) > 20000
        or len(text) > 20000
    ):
        return JsonResponse({'error': 'Некорректные данные изменения.'}, status=400)

    override_key = f'{language}|{step}|{node_path}'
    overrides = dict(lesson.visual_overrides)
    if text == original:
        overrides.pop(override_key, None)
    else:
        overrides[override_key] = {'original': original, 'text': text}
    lesson.visual_overrides = overrides
    lesson.save(update_fields=('visual_overrides', 'updated_at'))
    return JsonResponse({'ok': True})


@login_required
def learn_view(request):
    languages = [
        (
            language['iso'],
            f"{language['name']['en']} — {language['name']['ru']}",
        )
        for language in ACTIVE_LANGUAGES
        if language.get('course_available') and not language.get('bridge')
    ]
    countries = [
        (country['code'], country['name']['ru'])
        for country in COUNTRIES
        if country['code'] != 'NONE'
    ]

    error = None
    if request.method == 'POST':
        language = normalize_language_code(request.POST.get('language', ''))
        country = request.POST.get('country', '')
        if language != 'other' and language not in {code for code, _ in languages}:
            error = 'Выберите язык.'
        elif country not in {code for code, _ in countries}:
            error = 'Выберите страну.'
        else:
            Profile.objects.update_or_create(
                user=request.user,
                defaults={
                    'display_name': request.user.username,
                    'learning_language': language,
                    'country_code': country,
                },
            )
            return redirect('app')

    return render(
        request,
        'interface/auth.html',
        {
            'screen': 'learn',
            'auth_translations': AUTH_TEXT,
            'languages': languages,
            'countries': countries,
            'error': error,
            'selected_language': normalize_language_code(request.POST.get('language', '')),
            'selected_country': request.POST.get('country', 'TJ'),
        },
    )


@login_required
def shughni_lesson_1_view(request):
    return _render_shughni_lesson(request, 1)


@login_required
def shughni_lesson_2_view(request):
    return _render_shughni_lesson(request, 2)


@login_required
def shughni_lesson_3_view(request):
    return _render_shughni_lesson(request, 3)


@login_required
def shughni_lesson_4_view(request):
    return _render_shughni_lesson(request, 4)


@login_required
def shughni_lesson_5_view(request):
    return _render_shughni_lesson(request, 5)


@login_required
def shughni_lesson_6_view(request):
    return _render_shughni_lesson(request, 6)


@login_required
def shughni_lesson_7_view(request):
    return _render_shughni_lesson(request, 7)


@login_required
def shughni_lesson_8_view(request):
    return _render_shughni_lesson(request, 8)


@login_required
def shughni_lesson_9_view(request):
    return _render_shughni_lesson(request, 9)


@login_required
def shughni_lesson_10_view(request):
    return _render_shughni_lesson(request, 10)


@login_required
def shughni_lesson_11_view(request):
    return _render_shughni_lesson(request, 11)


@login_required
def shughni_lesson_12_view(request):
    return _render_shughni_lesson(request, 12)


@login_required
def shughni_lesson_13_view(request):
    return _render_shughni_lesson(request, 13)


@login_required
def shughni_lesson_14_view(request):
    return _render_shughni_lesson(request, 14)


@login_required
def shughni_lesson_15_view(request):
    return _render_shughni_lesson(request, 15)


@login_required
def shughni_lesson_16_view(request):
    return _render_shughni_lesson(request, 16)


@login_required
def shughni_lesson_17_view(request):
    return _render_shughni_lesson(request, 17)


@login_required
def shughni_lesson_18_view(request):
    return _render_shughni_lesson(request, 18)


@login_required
def shughni_lesson_19_view(request):
    return _render_shughni_lesson(request, 19)


@login_required
def shughni_lesson_20_view(request):
    return _render_shughni_lesson(request, 20)
