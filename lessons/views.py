from django.contrib.auth.decorators import login_required
from django.shortcuts import redirect, render

from lessons.language_catalog import normalize_language_code
from users.profile_data import ACTIVE_LANGUAGES, COUNTRIES
from users.translations import AUTH_TEXT
from users.models import Profile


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
    return render(request, 'lessons/shughni_lesson_1.html')


@login_required
def shughni_lesson_2_view(request):
    return render(request, 'lessons/shughni_lesson_2.html')


@login_required
def shughni_lesson_3_view(request):
    return render(request, 'lessons/shughni_lesson_3.html')


@login_required
def shughni_lesson_4_view(request):
    return render(request, 'lessons/shughni_lesson_4.html')


@login_required
def shughni_lesson_5_view(request):
    return render(request, 'lessons/shughni_lesson_5.html')


@login_required
def shughni_lesson_6_view(request):
    return render(request, 'lessons/shughni_lesson_6.html')


@login_required
def shughni_lesson_7_view(request):
    return render(request, 'lessons/shughni_lesson_7.html')


@login_required
def shughni_lesson_8_view(request):
    return render(request, 'lessons/shughni_lesson_8.html')


@login_required
def shughni_lesson_9_view(request):
    return render(request, 'lessons/shughni_lesson_9.html')


@login_required
def shughni_lesson_10_view(request):
    return render(request, 'lessons/shughni_lesson_10.html')


@login_required
def shughni_lesson_11_view(request):
    return render(request, 'lessons/shughni_lesson_11.html')


@login_required
def shughni_lesson_12_view(request):
    return render(request, 'lessons/shughni_lesson_12.html')


@login_required
def shughni_lesson_13_view(request):
    return render(request, 'lessons/shughni_lesson_13.html')


@login_required
def shughni_lesson_14_view(request):
    return render(request, 'lessons/shughni_lesson_14.html')


@login_required
def shughni_lesson_15_view(request):
    return render(request, 'lessons/shughni_lesson_15.html')


@login_required
def shughni_lesson_16_view(request):
    return render(request, 'lessons/shughni_lesson_16.html')


@login_required
def shughni_lesson_17_view(request):
    return render(request, 'lessons/shughni_lesson_17.html')


@login_required
def shughni_lesson_18_view(request):
    return render(request, 'lessons/shughni_lesson_18.html')


@login_required
def shughni_lesson_19_view(request):
    return render(request, 'lessons/shughni_lesson_19.html')


@login_required
def shughni_lesson_20_view(request):
    return render(request, 'lessons/shughni_lesson_20.html')
