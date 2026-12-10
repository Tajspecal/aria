import json

from django.contrib.auth import authenticate, login, update_session_auth_hash
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.contrib.auth.models import User
from django.http import HttpResponse, HttpResponseBadRequest, JsonResponse
from django.shortcuts import redirect, render
from django.urls import reverse
from django.utils.http import url_has_allowed_host_and_scheme

from .forms import RegistrationForm
from .models import Profile
from .profile_data import ACHIEVEMENTS, ACTIVE_LANGUAGES, COUNTRIES, PROFILE_THEMES
from .profile_forms import ProfileEditForm, ProfileUpdateForm
from .translations import UI_TEXT, get_ui_text


def welcome(request):
    if request.user.is_authenticated:
        return redirect('app')
    return render(request, 'users/auth.html', {'screen': 'welcome'})


def register_view(request):
    if request.user.is_authenticated:
        return redirect('app')

    form = RegistrationForm(request.POST or None)
    if request.method == 'POST' and form.is_valid():
        user = form.save()
        login(request, user, backend='django.contrib.auth.backends.ModelBackend')
        return redirect('learn')

    return render(request, 'users/auth.html', {'screen': 'register', 'form': form})


def login_view(request):
    if request.user.is_authenticated:
        return redirect('app')

    error = None
    if request.method == 'POST':
        login_id = request.POST.get('login_id', '').strip()
        password = request.POST.get('password', '')
        username = login_id
        if '@' in login_id:
            username = User.objects.filter(email__iexact=login_id).values_list(
                'username', flat=True
            ).first()

        user = authenticate(request, username=username, password=password)
        if user is not None:
            login(request, user)
            next_url = request.POST.get('next') or request.GET.get('next')
            if next_url and url_has_allowed_host_and_scheme(
                next_url,
                allowed_hosts={request.get_host()},
                require_https=request.is_secure(),
            ):
                return redirect(next_url)
            return redirect('app')
        error = 'Логин/Email или пароль указаны неверно.'

    return render(request, 'users/auth.html', {'screen': 'login', 'error': error})


def forgot_view(request):
    return render(
        request,
        'users/auth.html',
        {'screen': 'forgot', 'sent': request.method == 'POST'},
    )


@login_required
def learn_view(request):
    languages = [
        ('sgh', 'Shughni — Шугнанский'),
        ('yai', 'Yaghnobi — Ягнобский'),
        ('tg', 'Tajik — Тоҷикӣ'),
        ('fa', 'Persian — فارسی'),
        ('rush', 'Rushani — Рушанский'),
        ('wbl', 'Wakhi — Ваханский'),
    ]
    countries = [
        ('TJ', 'Таджикистан'), ('IR', 'Иран'), ('AF', 'Афганистан'),
        ('RU', 'Россия'), ('UZ', 'Узбекистан'), ('KG', 'Кыргызстан'),
        ('KZ', 'Казахстан'), ('TR', 'Турция'), ('DE', 'Германия'),
        ('US', 'США'), ('OTHER', 'Другая'),
    ]

    error = None
    if request.method == 'POST':
        language = request.POST.get('language', '')
        country = request.POST.get('country', '')
        if language not in {code for code, _ in languages}:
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
        'users/auth.html',
        {
            'screen': 'learn',
            'languages': languages,
            'countries': countries,
            'error': error,
            'selected_language': request.POST.get('language', 'sgh'),
            'selected_country': request.POST.get('country', 'TJ'),
        },
    )


@login_required
def app_view(request):
    profile, _ = Profile.objects.get_or_create(
        user=request.user,
        defaults={
            'display_name': request.user.username,
            'learning_language': 'sgh',
        },
    )
    ui = get_ui_text(profile.ui_language)
    if request.method == 'POST':
        action = request.POST.get('action')
        settings_view = request.POST.get('return_view') == 'settings'

        if action == 'edit_profile':
            profile_form = ProfileEditForm(request.POST, instance=profile)
            if profile_form.is_valid():
                profile_form.save()
                messages.success(request, ui['saved_msg'])
                return redirect('app')
        elif action == 'toggle_preference':
            preference_fields = {
                'public_profile',
                'auto_play_audio',
                'sound_effects',
                'daily_reminder',
            }
            field = request.POST.get('preference')
            if field not in preference_fields:
                return HttpResponseBadRequest('Неизвестный параметр настройки.')
            setattr(profile, field, not getattr(profile, field))
            profile.save()
            return _redirect_to_app(settings_view=True)
        elif action == 'set_theme':
            value = request.POST.get('theme')
            if value not in dict(Profile._meta.get_field('theme').choices):
                return HttpResponseBadRequest('Неизвестная тема оформления.')
            profile.theme = value
            profile.save()
            return _redirect_to_app(settings_view=True)
        elif action == 'set_ui_language':
            value = request.POST.get('ui_language')
            if value not in UI_TEXT:
                return HttpResponseBadRequest('Неизвестный язык интерфейса.')
            profile.ui_language = value
            profile.save()
            if request.POST.get('return_view') == 'lessons':
                return _redirect_to_app(tab='lessons')
            return _redirect_to_app(settings_view=settings_view)
        elif action == 'select_course':
            allowed_languages = {
                language['iso']
                for language in ACTIVE_LANGUAGES
                if not language.get('bridge')
            }
            value = request.POST.get('learning_language')
            if value not in allowed_languages:
                return HttpResponseBadRequest('Неизвестный язык обучения.')
            profile.learning_language = value
            profile.save()
            return _redirect_to_app(tab='lessons')
        else:
            return HttpResponseBadRequest('Неизвестное действие.')

    else:
        profile_form = ProfileEditForm(instance=profile)

    ui = get_ui_text(profile.ui_language)
    language_aliases = {'fa': 'fas', 'rush': 'rut', 'tgk': 'tg'}
    active_course_iso = language_aliases.get(
        profile.learning_language,
        profile.learning_language,
    )
    active_tab = request.GET.get('tab', 'profile')
    if active_tab not in {'profile', 'lessons', 'games', 'dictionary', 'chats'}:
        active_tab = 'profile'
    settings_view = request.GET.get('view') == 'settings' and active_tab == 'profile'
    localized_countries = [
        {
            **country,
            'localized_name': country['name'].get(
                profile.ui_language,
                country['name']['ru'],
            ),
        }
        for country in COUNTRIES
    ]
    learning_languages = [
        {
            **language,
            'localized_name': language['name'].get(
                profile.ui_language,
                language['name']['ru'],
            ),
        }
        for language in ACTIVE_LANGUAGES
        if not language.get('bridge')
    ]
    current_course = next(
        (
            language for language in learning_languages
            if language['iso'] == active_course_iso
        ),
        learning_languages[0],
    )
    achievements = [
        {
            **achievement,
            'localized_title': achievement['title'].get(
                profile.ui_language,
                achievement['title']['ru'],
            ),
            'localized_desc': achievement['desc'].get(
                profile.ui_language,
                achievement['desc']['ru'],
            ),
        }
        for achievement in ACHIEVEMENTS
    ]
    selected_achievement = request.GET.get('achievement')
    active_achievement = next(
        (
            achievement for achievement in achievements
            if achievement['id'] == selected_achievement
        ),
        None,
    )
    profile_initial = (profile.display_name or request.user.username)[:1].upper()
    profile_country = next(
        (
            country for country in localized_countries
            if country['code'] == profile.country_code
        ),
        next(country for country in localized_countries if country['code'] == 'NONE'),
    )
    profile_theme = PROFILE_THEMES[
        profile.theme_idx if 0 <= profile.theme_idx < len(PROFILE_THEMES) else 0
    ]
    return render(
        request,
        'users/app.html',
        {
            'active_course_iso': active_course_iso,
            'profile': profile,
            'profile_form': profile_form,
            'profile_initial': profile_initial,
            'profile_theme': profile_theme,
            'profile_country': profile_country,
            'profile_themes': PROFILE_THEMES,
            'countries': localized_countries,
            'learning_languages': learning_languages,
            'achievements': achievements,
            'unlocked_achievement_count': sum(
                achievement['unlocked'] for achievement in achievements
            ),
            'active_achievement': active_achievement,
            'active_tab': active_tab,
            'active_tab_label': ui[f'tab_{active_tab}'],
            'current_course': current_course,
            'settings_view': settings_view,
            'ui': ui,
            'ui_languages': [
                {'code': 'ru', 'label': 'RU'},
                {'code': 'tg', 'label': 'TJ'},
                {'code': 'en', 'label': 'EN'},
                {'code': 'fa', 'label': 'FA'},
            ],
            'theme_options': [
                {'value': 'light', 'label': ui['theme_light'], 'icon': '☀️'},
                {'value': 'dark', 'label': ui['theme_dark'], 'icon': '🌙'},
            ],
            'learning_settings': [
                {
                    'field': 'auto_play_audio',
                    'title': ui['row_autoplay'],
                    'description': ui['row_autoplay_sub'],
                    'enabled': profile.auto_play_audio,
                },
                {
                    'field': 'sound_effects',
                    'title': ui['row_sound'],
                    'description': ui['row_sound_sub'],
                    'enabled': profile.sound_effects,
                },
                {
                    'field': 'daily_reminder',
                    'title': ui['row_reminder'],
                    'description': ui['row_reminder_sub'],
                    'enabled': profile.daily_reminder,
                },
            ],
        },
    )


def _redirect_to_app(settings_view=False, tab='profile'):
    query = []
    if tab != 'profile':
        query.append(f'tab={tab}')
    elif settings_view:
        query.append('view=settings')
    target = reverse('app')
    return redirect(f'{target}?{"&".join(query)}' if query else target)


@login_required
def profile_export_view(request):
    profile, _ = Profile.objects.get_or_create(
        user=request.user,
        defaults={'display_name': request.user.username},
    )
    data = {
        'username': request.user.username,
        'display_name': profile.display_name,
        'country_code': profile.country_code,
        'learning_language': profile.learning_language,
        'bio': profile.bio,
        'theme_idx': profile.theme_idx,
        'public_profile': profile.public_profile,
        'daily_goal': profile.daily_goal,
        'auto_play_audio': profile.auto_play_audio,
        'sound_effects': profile.sound_effects,
        'daily_reminder': profile.daily_reminder,
        'theme': profile.theme,
        'ui_language': profile.ui_language,
    }
    response = HttpResponse(
        json.dumps(data, ensure_ascii=False, indent=2),
        content_type='application/json; charset=utf-8',
    )
    response['Content-Disposition'] = 'attachment; filename="aria-profile.json"'
    return response


@login_required
def profile_update_view(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'Требуется POST-запрос.'}, status=405)

    try:
        payload = json.loads(request.body)
    except json.JSONDecodeError:
        return JsonResponse({'error': 'Некорректный JSON.'}, status=400)

    if not isinstance(payload, dict):
        return JsonResponse({'error': 'Ожидался объект настроек.'}, status=400)

    profile, _ = Profile.objects.get_or_create(
        user=request.user,
        defaults={'display_name': request.user.username},
    )
    form = ProfileUpdateForm(payload, instance=profile)
    if not form.is_valid():
        return JsonResponse({'errors': form.errors.get_json_data()}, status=400)

    profile = form.save()
    return JsonResponse({
        'ok': True,
        'profile': {
            'displayName': profile.display_name,
            'countryCode': profile.country_code,
            'learningLanguage': profile.learning_language,
            'bio': profile.bio,
            'themeIdx': profile.theme_idx,
            'publicProfile': profile.public_profile,
            'dailyGoal': profile.daily_goal,
            'autoPlayAudio': profile.auto_play_audio,
            'soundEffects': profile.sound_effects,
            'dailyReminder': profile.daily_reminder,
            'theme': profile.theme,
            'uiLang': profile.ui_language,
        },
    })


@login_required
def password_change_view(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'Требуется POST-запрос.'}, status=405)

    language_code = Profile.objects.filter(user=request.user).values_list(
        'ui_language',
        flat=True,
    ).first()
    ui = get_ui_text(language_code or 'ru')

    try:
        payload = json.loads(request.body)
    except json.JSONDecodeError:
        return JsonResponse({'error': 'Некорректный JSON.'}, status=400)

    if not isinstance(payload, dict):
        return JsonResponse({'error': 'Некорректные данные.'}, status=400)

    current_password = payload.get('current_password')
    new_password = payload.get('new_password')
    confirm_password = payload.get('confirm_password')
    if not all(isinstance(value, str) for value in (
        current_password,
        new_password,
        confirm_password,
    )):
        return JsonResponse({'error': ui['password_fields_required']}, status=400)
    if not current_password or not new_password or not confirm_password:
        return JsonResponse({'error': ui['password_fields_required']}, status=400)
    if not request.user.check_password(current_password):
        return JsonResponse({'error': ui['current_password_wrong']}, status=400)
    if new_password != confirm_password:
        return JsonResponse({'error': ui['pass_mismatch']}, status=400)

    request.user.set_password(new_password)
    request.user.save(update_fields=['password'])
    update_session_auth_hash(request, request.user)
    return JsonResponse({'ok': True})
