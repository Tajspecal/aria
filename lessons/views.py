from django.contrib.auth.decorators import login_required
from django.shortcuts import redirect, render

from interface.language_catalog import normalize_language_code
from interface.profile_data import ACTIVE_LANGUAGES, COUNTRIES
from interface.translations import AUTH_TEXT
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
