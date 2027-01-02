from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.db import transaction
from django.http import HttpResponseBadRequest
from django.shortcuts import redirect, render
from django.urls import reverse

from chats.page_context import build_chat_page_context
from dictionary.models import DictionarySubmission
from dictionary.translations import DICTIONARY_TEXT
from lessons.language_catalog import (
    SUPPORTED_LANGUAGE_CODES,
    normalize_language_code,
)
from users.forms import ProfileEditForm
from users.models import Profile
from users.dashboard_context import build_app_context
from users.translations import UI_TEXT, get_ui_text


def _redirect_to_app(settings_view=False, tab='profile'):
    query = []
    if tab != 'profile':
        query.append(f'tab={tab}')
    elif settings_view:
        query.append('view=settings')
    target = reverse('app')
    return redirect(f'{target}?{"&".join(query)}' if query else target)


@login_required
def app_view(request, dictionary_screen=None):
    if dictionary_screen == 'review':
        request.GET = request.GET.copy()
        request.GET['tab'] = 'dictionary'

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
            with transaction.atomic():
                profile = Profile.objects.select_for_update().get(pk=profile.pk)
                profile_form = ProfileEditForm(
                    request.POST,
                    instance=profile,
                    ui_language=profile.ui_language,
                )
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
            return_view = request.POST.get('return_view')
            if return_view == 'settings':
                return _redirect_to_app(settings_view=True)
            if return_view in {'profile', 'lessons', 'games', 'dictionary', 'chats'}:
                return _redirect_to_app(tab=return_view)
            return _redirect_to_app(tab='lessons')
        else:
            return HttpResponseBadRequest('Неизвестное действие.')

    else:
        profile_form = ProfileEditForm(
            instance=profile,
            ui_language=profile.ui_language,
        )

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
        context['dictionary_translations'] = DICTIONARY_TEXT
        context['dictionary_pending_count'] = DictionarySubmission.objects.filter(
            status=DictionarySubmission.Status.PENDING,
        ).count()
        context['dictionary_screen'] = dictionary_screen or ''
    return render(request, 'interface/app.html', context)
