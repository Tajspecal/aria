import json

from django.contrib.auth import authenticate, login, update_session_auth_hash
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.contrib.auth.models import User
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import HttpResponse, HttpResponseBadRequest, JsonResponse
from django.shortcuts import redirect, render
from django.urls import reverse
from django.utils import timezone
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.http import require_POST

from chats.models import MessageRequest
from chats.page_context import build_chat_page_context
from .dictionary_data import get_shughni_dictionary_entries

from .app_context import build_app_context
from users.forms import (
    ProfileEditForm,
    ProfileUpdateForm,
    RegistrationForm,
)
from .language_catalog import (
    SUPPORTED_LANGUAGE_CODES,
    normalize_language_code,
)
from users.models import (
    Profile,
    ProfileBlock,
    ProfileFollow,
    ProfileReport,
)
from .profile_data import ACTIVE_LANGUAGES, COUNTRIES
from users.presence import PRESENCE_WINDOW, is_online
from .translations import UI_TEXT, get_ui_text


def welcome(request):
    if request.user.is_authenticated:
        return redirect('app')
    return render(request, 'interface/auth.html', {'screen': 'welcome'})


def register_view(request):
    if request.user.is_authenticated:
        return redirect('app')

    form = RegistrationForm(request.POST or None)
    if request.method == 'POST' and form.is_valid():
        user = form.save()
        login(request, user, backend='django.contrib.auth.backends.ModelBackend')
        return redirect('learn')

    return render(request, 'interface/auth.html', {'screen': 'register', 'form': form})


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

    return render(request, 'interface/auth.html', {'screen': 'login', 'error': error})


def forgot_view(request):
    return render(
        request,
        'interface/auth.html',
        {'screen': 'forgot', 'sent': request.method == 'POST'},
    )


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
            'languages': languages,
            'countries': countries,
            'error': error,
            'selected_language': normalize_language_code(
                request.POST.get('language', ''),
            ),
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
            return_view = request.POST.get('return_view')
            if return_view in {'lessons', 'dictionary'}:
                return _redirect_to_app(tab=return_view)
            return _redirect_to_app(settings_view=settings_view)
        elif action == 'select_course':
            value = normalize_language_code(
                request.POST.get('learning_language', ''),
            )
            if value not in SUPPORTED_LANGUAGE_CODES:
                return HttpResponseBadRequest('Неизвестный язык обучения.')
            profile.learning_language = value
            profile.save()
            return _redirect_to_app(tab='lessons')
        else:
            return HttpResponseBadRequest('Неизвестное действие.')

    else:
        profile_form = ProfileEditForm(instance=profile)

    context = build_app_context(request, profile, profile_form)
    ui = context['ui']
    chat_context = build_chat_page_context(
        request,
        profile,
        ui,
        context['active_tab'],
    )
    context.update(chat_context)
    if context['active_tab'] == 'dictionary':
        context['dictionary_entries'] = get_shughni_dictionary_entries()
    return render(request, 'interface/app.html', context)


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


@require_POST
def profile_follow_toggle(request):
    if not request.user.is_authenticated:
        return JsonResponse(
            {'error': get_ui_text('ru')['chat_api_error_auth']},
            status=401,
        )

    ui_language = Profile.objects.filter(
        user=request.user,
    ).values_list('ui_language', flat=True).first() or 'ru'
    ui = get_ui_text(ui_language)
    try:
        body = json.loads(request.body)
        if not isinstance(body, dict):
            raise ValueError
        target_id = int(body.get('user_id'))
    except (json.JSONDecodeError, UnicodeDecodeError, TypeError, ValueError):
        return JsonResponse(
            {'error': ui['chat_api_error_invalid']},
            status=400,
        )

    target_profile = Profile.objects.filter(
        user_id=target_id,
        public_profile=True,
    ).select_related('user').first()
    if target_profile is None:
        return JsonResponse({'error': ui['chat_api_error_user']}, status=404)
    if target_profile.user_id == request.user.pk:
        return JsonResponse({'error': ui['chat_api_error_self']}, status=400)
    if ProfileBlock.objects.filter(
        Q(blocker=request.user, blocked=target_profile.user)
        | Q(blocker=target_profile.user, blocked=request.user),
    ).exists():
        return JsonResponse({'error': ui['profile_error_blocked']}, status=403)

    _, following = ProfileFollow.objects.get_or_create(
        follower=request.user,
        followed=target_profile.user,
    )
    if not following:
        ProfileFollow.objects.filter(
            follower=request.user,
            followed=target_profile.user,
        ).delete()

    return JsonResponse({
        'following': following,
        'followers_count': ProfileFollow.objects.filter(
            followed=target_profile.user,
        ).count(),
        'following_count': ProfileFollow.objects.filter(
            follower=target_profile.user,
        ).count(),
    })


@require_POST
def profile_block_toggle(request):
    if not request.user.is_authenticated:
        return JsonResponse(
            {'error': get_ui_text('ru')['chat_api_error_auth']},
            status=401,
        )

    ui_language = Profile.objects.filter(
        user=request.user,
    ).values_list('ui_language', flat=True).first() or 'ru'
    ui = get_ui_text(ui_language)
    try:
        body = json.loads(request.body)
        if not isinstance(body, dict):
            raise ValueError
        target_id = int(body.get('user_id'))
        action = body.get('action')
    except (json.JSONDecodeError, UnicodeDecodeError, TypeError, ValueError):
        return JsonResponse({'error': ui['chat_api_error_invalid']}, status=400)

    if action not in ('block', 'unblock'):
        return JsonResponse({'error': ui['chat_api_error_invalid']}, status=400)
    target_profile = Profile.objects.filter(user_id=target_id).select_related('user').first()
    if target_profile is None or (
        action == 'block' and not target_profile.public_profile
    ):
        return JsonResponse({'error': ui['chat_api_error_user']}, status=404)
    if target_id == request.user.pk:
        return JsonResponse({'error': ui['chat_api_error_self']}, status=400)

    if action == 'block':
        with transaction.atomic():
            ProfileBlock.objects.get_or_create(
                blocker=request.user,
                blocked=target_profile.user,
            )
            ProfileFollow.objects.filter(
                follower=request.user,
                followed=target_profile.user,
            ).delete()
            ProfileFollow.objects.filter(
                follower=target_profile.user,
                followed=request.user,
            ).delete()

            MessageRequest.objects.filter(
                sender=request.user,
                recipient=target_profile.user,
                status=MessageRequest.Status.PENDING,
            ).delete()
            MessageRequest.objects.filter(
                sender=target_profile.user,
                recipient=request.user,
                status=MessageRequest.Status.PENDING,
            ).delete()
    else:
        ProfileBlock.objects.filter(
            blocker=request.user,
            blocked=target_profile.user,
        ).delete()

    return JsonResponse({'blocked': action == 'block'})


@require_POST
def profile_report_create(request):
    if not request.user.is_authenticated:
        return JsonResponse(
            {'error': get_ui_text('ru')['chat_api_error_auth']},
            status=401,
        )

    ui_language = Profile.objects.filter(
        user=request.user,
    ).values_list('ui_language', flat=True).first() or 'ru'
    ui = get_ui_text(ui_language)
    try:
        body = json.loads(request.body)
        if not isinstance(body, dict):
            raise ValueError
        target_id = int(body.get('user_id'))
        reason = body.get('reason')
        details = body.get('details', '')
    except (json.JSONDecodeError, UnicodeDecodeError, TypeError, ValueError):
        return JsonResponse({'error': ui['chat_api_error_invalid']}, status=400)

    valid_reasons = {choice for choice, _ in ProfileReport.Reason.choices}
    if (
        not isinstance(reason, str)
        or reason not in valid_reasons
        or not isinstance(details, str)
        or len(details) > 500
    ):
        return JsonResponse({'error': ui['chat_api_error_invalid']}, status=400)

    target_profile = Profile.objects.filter(
        user_id=target_id,
        public_profile=True,
    ).select_related('user').first()
    if target_profile is None:
        return JsonResponse({'error': ui['chat_api_error_user']}, status=404)
    if target_id == request.user.pk:
        return JsonResponse({'error': ui['chat_api_error_self']}, status=400)

    try:
        with transaction.atomic():
            _, created = ProfileReport.objects.get_or_create(
                reporter=request.user,
                reported=target_profile.user,
                defaults={'reason': reason, 'details': details.strip()},
            )
    except IntegrityError:
        if not ProfileReport.objects.filter(
            reporter=request.user,
            reported=target_profile.user,
        ).exists():
            raise
        created = False

    if not created:
        return JsonResponse(
            {'error': ui['profile_report_duplicate']},
            status=409,
        )
    return JsonResponse({'status': 'reported'}, status=201)


@require_POST
def presence_ping(request):
    if not request.user.is_authenticated:
        return JsonResponse(
            {'error': get_ui_text('ru')['chat_api_error_auth']},
            status=401,
        )

    now = timezone.now()
    current_profile, _ = Profile.objects.get_or_create(user=request.user)
    Profile.objects.filter(pk=current_profile.pk).update(last_seen_at=now)
    online_user_ids = list(
        Profile.objects.filter(
            public_profile=True,
            last_seen_at__gte=now - PRESENCE_WINDOW,
        ).filter(
            Q(user__direct_conversations_first__second_user=request.user)
            | Q(user__direct_conversations_second__first_user=request.user),
        ).exclude(
            user=request.user,
        ).exclude(
            user_id__in=ProfileBlock.objects.filter(
                blocker=request.user,
            ).values_list('blocked_id', flat=True),
        ).exclude(
            user_id__in=ProfileBlock.objects.filter(
                blocked=request.user,
            ).values_list('blocker_id', flat=True),
        ).values_list(
            'user_id',
            flat=True,
        ).distinct(),
    )
    return JsonResponse({
        'is_online': is_online(now, now),
        'online_user_ids': online_user_ids,
    })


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
