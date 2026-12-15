import json
from urllib.parse import urlencode

from django.contrib.auth import authenticate, login, update_session_auth_hash
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.contrib.auth.models import User
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import Http404, HttpResponse, HttpResponseBadRequest, JsonResponse
from django.shortcuts import redirect, render
from django.urls import reverse
from django.utils import timezone
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.http import require_POST

from chats.models import (
    ChannelComment,
    ConversationMember,
    GroupMember,
    MessageRequest,
)

from .chat_data import (
    CHAT_FOLDERS,
    get_channel_data,
    get_chat_page_data,
    get_unread_counts,
    should_show_language_tag,
)
from .forms import RegistrationForm
from .language_catalog import (
    LANGUAGE_CATALOG,
    LANGUAGE_COUNTRY_CODES,
    SUPPORTED_LANGUAGE_CODES,
    normalize_language_code,
)
from .models import (
    ChannelSubscription,
    Profile,
    ProfileBlock,
    ProfileFollow,
    ProfileReport,
)
from .profile_data import ACHIEVEMENTS, ACTIVE_LANGUAGES, COUNTRIES, PROFILE_THEMES
from .profile_forms import ProfileEditForm, ProfileUpdateForm
from .presence import PRESENCE_WINDOW, is_online
from .translations import GLOBE_LANGUAGE_GROUPS, UI_TEXT, get_ui_text


def _social_profile_row(user, following_ids):
    person_profile = getattr(user, 'profile', None)
    if person_profile is None or not person_profile.public_profile:
        return None

    name = (
        person_profile.display_name
        or user.get_full_name()
        or user.username
    )
    return {
        'user_id': user.pk,
        'name': name,
        'username': user.username,
        'country_code': person_profile.country_code,
        'initial': name[:1].upper(),
        'profile_url': f'{reverse("app")}?{urlencode({"tab": "chats", "profile": user.pk})}',
        'is_following': user.pk in following_ids,
    }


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
        'users/auth.html',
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
            if request.POST.get('return_view') == 'lessons':
                return _redirect_to_app(tab='lessons')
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

    ui = get_ui_text(profile.ui_language)
    active_course_iso = normalize_language_code(profile.learning_language)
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
    globe_localization = {
        'ui_language': profile.ui_language,
        'flag_label': ui['globe_flag_label'],
        'country_names': {
            country['code'].lower(): country['localized_name']
            for country in localized_countries
        },
        'language_names': {
            language['name']['ru']: language['name'].get(
                profile.ui_language,
                language['name']['ru'],
            )
            for language in LANGUAGE_CATALOG
        },
        'language_group_names': {
            group: names.get(profile.ui_language, names['ru'])
            for group, names in GLOBE_LANGUAGE_GROUPS.items()
        },
    }
    learning_languages = [
        {
            **language,
            'show_language_tag': should_show_language_tag(
                language.get('country_code', ''),
                language['iso'],
            ),
            'localized_name': language['name'].get(
                profile.ui_language,
                language['name']['ru'],
            ),
        }
        for language in ACTIVE_LANGUAGES
        if not language.get('bridge')
    ]
    course_languages = [
        language for language in learning_languages
        if language.get('course_available')
    ]
    course_picker_languages = [
        {
            **language,
            'country_code': LANGUAGE_COUNTRY_CODES[language['iso']],
            'course_available': bool(
                language.get('course_available') and not language.get('bridge')
            ),
            'show_language_tag': should_show_language_tag(
                LANGUAGE_COUNTRY_CODES[language['iso']],
                language['iso'],
            ),
            'localized_name': language['name'].get(
                profile.ui_language,
                language['name']['ru'],
            ),
        }
        for language in LANGUAGE_CATALOG
    ]
    other_course = {
        'iso': 'other',
        'app_code': 'other',
        'country_code': '',
        'native': ui['course_other'],
        'name': {
            'ru': ui['course_other'],
            'tg': ui['course_other'],
            'en': ui['course_other'],
            'fa': ui['course_other'],
        },
        'localized_name': ui['course_other'],
        'course_available': True,
        'show_language_tag': False,
    }
    course_picker_languages.append(other_course)
    course_picker_languages.sort(
        key=lambda language: (
            language['iso'] != active_course_iso,
            language['iso'] == 'other',
            not language['course_available'],
            language['localized_name'].casefold(),
        )
    )
    current_course = (
        other_course
        if active_course_iso == 'other'
        else next(
            (
                language for language in learning_languages
                if language['iso'] == active_course_iso
            ),
            learning_languages[0],
        )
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
    followers = (
        ProfileFollow.objects.filter(followed=request.user)
        .select_related('follower', 'follower__profile')
        .order_by('-created_at')
    )
    following = (
        ProfileFollow.objects.filter(follower=request.user)
        .select_related('followed', 'followed__profile')
        .order_by('-created_at')
    )
    currently_following_ids = set(
        following.values_list('followed_id', flat=True),
    )
    followers_list = []
    for relation in followers:
        person = _social_profile_row(relation.follower, currently_following_ids)
        if person is not None:
            followers_list.append(person)
    following_list = []
    for relation in following:
        person = _social_profile_row(relation.followed, currently_following_ids)
        if person is not None:
            following_list.append(person)
    subscribed_channel_ids = set(
        ChannelSubscription.objects.filter(user=request.user).values_list(
            'channel_id',
            flat=True,
        )
    )
    for channel in get_channel_data():
        if channel['id'] not in subscribed_channel_ids:
            continue
        following_list.append({
            'user_id': channel['id'],
            'name': channel['name'],
            'username': channel['handle'],
            'initial': channel['initial'],
            'gradient': channel['gradient'],
            'avatar_style': channel['gradient'],
            'country_code': channel['country_code'],
            'country_flag': channel['country_flag'],
            'language': channel['language'],
            'show_language_tag': channel['show_language_tag'],
            'subtitle': (
                f'{ui["channel_profile_kind"]} · '
                f'{channel["status"].get(profile.ui_language, channel["status"]["ru"])}'
            ),
            'channel_id': channel['id'],
            'profile_url': f'{reverse("app")}?{urlencode({"tab": "chats", "folder": "channels", "chat": channel["id"]})}',
        })
    viewed_profile = None
    requested_profile_id = request.GET.get('profile')
    if active_tab == 'chats' and requested_profile_id:
        try:
            requested_profile_id = int(requested_profile_id)
        except ValueError as exc:
            raise Http404 from exc
        public_profile = Profile.objects.filter(
            user_id=requested_profile_id,
            public_profile=True,
        ).exclude(
            user=request.user,
        ).select_related(
            'user',
        ).first()
        if public_profile is None:
            raise Http404
        if ProfileBlock.objects.filter(
            blocker=public_profile.user,
            blocked=request.user,
        ).exists():
            raise Http404
        blocked_by_me = ProfileBlock.objects.filter(
            blocker=request.user,
            blocked=public_profile.user,
        ).exists()

        public_country = next(
            (
                country for country in localized_countries
                if country['code'] == public_profile.country_code
            ),
            next(country for country in localized_countries if country['code'] == 'NONE'),
        )
        public_language = next(
            (
                language['name'].get(
                    profile.ui_language,
                    language['name']['ru'],
                )
                for language in ACTIVE_LANGUAGES
                if language['iso'] == normalize_language_code(
                    public_profile.learning_language,
                )
            ),
            normalize_language_code(public_profile.learning_language).upper(),
        )
        public_name = public_profile.display_name or public_profile.user.username
        public_language_data = next(
            (
                language for language in learning_languages
                if language['iso'] == normalize_language_code(
                    public_profile.learning_language,
                )
            ),
            None,
        )
        public_achievements = achievements
        public_followers = (
            ProfileFollow.objects.filter(followed=public_profile.user)
            .select_related('follower', 'follower__profile')
            .order_by('-created_at')
        )
        public_following = (
            ProfileFollow.objects.filter(follower=public_profile.user)
            .select_related('followed', 'followed__profile')
            .order_by('-created_at')
        )
        public_followers_list = []
        for relation in public_followers:
            person = _social_profile_row(relation.follower, currently_following_ids)
            if person is not None:
                public_followers_list.append(person)
        public_following_list = []
        for relation in public_following:
            person = _social_profile_row(relation.followed, currently_following_ids)
            if person is not None:
                public_following_list.append(person)
        viewed_profile = {
            'user_id': public_profile.user_id,
            'name': public_name,
            'username': public_profile.user.username,
            'initial': public_name[:1].upper(),
            'bio': public_profile.bio,
            'country_code': public_country['code'],
            'country': public_country['localized_name'],
            'language': public_language,
            'language_progress': (
                [{**public_language_data, 'progress': 0}]
                if public_language_data
                else []
            ),
            'level': 1,
            'xp': 0,
            'streak': 0,
            'followers_count': len(public_followers_list),
            'following_count': len(public_following_list),
            'followers_list': public_followers_list,
            'following_list': public_following_list,
            'is_following': (
                not blocked_by_me and ProfileFollow.objects.filter(
                    follower=request.user,
                    followed=public_profile.user,
                ).exists()
            ),
            'blocked_by_me': blocked_by_me,
            'report_reasons': [
                {'value': reason, 'label': ui[f'profile_reason_{reason}']}
                for reason in (
                    'spam',
                    'harassment',
                    'hate_speech',
                    'inappropriate_content',
                    'impersonation',
                    'other',
                )
            ],
            'achievements': public_achievements,
            'unlocked_achievement_count': sum(
                achievement['unlocked'] for achievement in public_achievements
            ),
            'theme': PROFILE_THEMES[
                public_profile.theme_idx
                if 0 <= public_profile.theme_idx < len(PROFILE_THEMES)
                else 0
            ],
        }
    chat_folder = request.GET.get('folder', 'primary')
    if chat_folder not in CHAT_FOLDERS:
        chat_folder = 'primary'
    chat_filter = request.GET.get('filter', 'all')
    if chat_filter not in {'all', 'unread', 'online'}:
        chat_filter = 'all'
    chat_search = request.GET.get('q', '').strip()[:80]
    chat_params = {'tab': 'chats', 'folder': chat_folder}
    if chat_filter != 'all':
        chat_params['filter'] = chat_filter
    if chat_search:
        chat_params['q'] = chat_search
    chat_base_url = f'{reverse("app")}?{urlencode(chat_params)}'
    chat_clear_params = {**chat_params}
    chat_clear_params.pop('q', None)
    next_chat_filter = {
        'all': 'unread',
        'unread': 'online',
        'online': 'all',
    }[chat_filter]
    chat_filter_params = {**chat_params}
    if next_chat_filter == 'all':
        chat_filter_params.pop('filter', None)
    else:
        chat_filter_params['filter'] = next_chat_filter
    chat_data = (
        get_chat_page_data(
            request.user,
            profile.ui_language,
            chat_folder,
            chat_search,
            chat_filter,
            request.GET.get('chat', ''),
        )
        if active_tab == 'chats'
        else {
            'chats': [],
            'selected_chat': None,
            'chat_notes': [],
            'my_note': '',
            'my_note_expires_at': '',
            'request_count': 0,
            'chat_people': [],
        }
    )
    unread_counts = get_unread_counts(request.user)
    if chat_data['selected_chat'] and chat_data['selected_chat']['folder'] == 'requests':
        chat_data['selected_chat']['status_text'] = ui['chat_folder_requests']
    if chat_data['selected_chat'] and chat_data['selected_chat'].get('is_group'):
        chat_data['selected_chat']['status_text'] = (
            f"{chat_data['selected_chat']['member_count']} "
            f"{ui['chat_group_member_suffix']}"
        )
    if (
        chat_data['selected_chat']
        and chat_data['selected_chat'].get('profile_user_id')
    ):
        selected_profile_params = {
            'tab': 'chats',
            'profile': chat_data['selected_chat']['profile_user_id'],
        }
        chat_data['selected_chat']['profile_url'] = (
            f'{reverse("app")}?{urlencode(selected_profile_params)}'
        )
    chat_info_view = False
    comments_view = False
    selected_post = None
    channel_comments = []
    selected_chat = chat_data['selected_chat']
    if selected_chat:
        read_at = timezone.now()
        if selected_chat.get('is_group'):
            GroupMember.objects.filter(
                group_id=selected_chat['group_id'],
                user=request.user,
                deleted_at__isnull=True,
            ).update(last_read_at=read_at)
        elif selected_chat.get('folder') == 'channels':
            ChannelSubscription.objects.filter(
                user=request.user,
                channel_id=selected_chat['id'],
            ).update(last_read_at=read_at)
        elif selected_chat.get('folder') == 'requests':
            if selected_chat.get('incoming'):
                MessageRequest.objects.filter(
                    pk=selected_chat['request_id'],
                    recipient=request.user,
                    status=MessageRequest.Status.PENDING,
                    recipient_read_at__isnull=True,
                ).update(recipient_read_at=read_at)
        elif selected_chat.get('conversation_id'):
            ConversationMember.objects.filter(
                conversation_id=selected_chat['conversation_id'],
                user=request.user,
                deleted_at__isnull=True,
            ).update(last_read_at=read_at)
    if selected_chat and (
        selected_chat.get('is_group')
        or selected_chat.get('folder') == 'channels'
    ):
        info_folder = 'primary' if selected_chat.get('is_group') else 'channels'
        detail_params = {
            'tab': 'chats',
            'folder': info_folder,
            'chat': selected_chat['id'],
        }
        selected_chat['detail_url'] = (
            f'{reverse("app")}?{urlencode(detail_params)}'
        )
        selected_chat['info_url'] = (
            f'{reverse("app")}?{urlencode({**detail_params, "info": "1"})}'
        )
        chat_info_view = (
            request.GET.get('info') == '1'
            and not request.GET.get('comments')
        )
        if selected_chat.get('is_group'):
            group_language = selected_chat['group_language']
            selected_chat['language_label'] = (
                ui['chat_group_language_general']
                if group_language == 'general'
                else next(
                    (
                        language['name'].get(
                            profile.ui_language,
                            language['name']['ru'],
                        )
                        for language in ACTIVE_LANGUAGES
                        if language['iso'] == group_language
                    ),
                    group_language.upper(),
                )
            )
            for member in selected_chat['group_members']:
                if member['is_public'] and member['user_id'] != request.user.pk:
                    member_params = {
                        'tab': 'chats',
                        'profile': member['user_id'],
                    }
                    member['profile_url'] = (
                        f'{reverse("app")}?{urlencode(member_params)}'
                    )
        else:
            selected_chat['messages'] = [
                {
                    **post,
                    'comment_count': post['comments'] + ChannelComment.objects.filter(
                        channel_id=selected_chat['id'],
                        post_id=post['id'],
                    ).count(),
                    'comments_url': (
                        f'{reverse("app")}?{urlencode({
                            **detail_params,
                            "comments": post["id"],
                        })}'
                    ),
                }
                for post in selected_chat['messages']
            ]
            selected_chat['description_text'] = selected_chat['description'].get(
                profile.ui_language,
                selected_chat['description']['ru'],
            )
            selected_chat['language_label'] = next(
                (
                    language['name'].get(
                        profile.ui_language,
                        language['name']['ru'],
                    )
                    for language in ACTIVE_LANGUAGES
                    if language['iso'] == selected_chat['language']
                ),
                selected_chat['language'].upper(),
            )
            selected_chat['can_comment'] = (
                selected_chat['is_subscribed']
                or selected_chat['can_publish']
            )
            requested_post_id = request.GET.get('comments')
            if requested_post_id:
                selected_post = next(
                    (
                        post for post in selected_chat['messages']
                        if post['id'] == requested_post_id
                    ),
                    None,
                )
                if selected_post is None:
                    raise Http404
                channel_comments = list(selected_post['demo_comments'])
                persisted_comments = ChannelComment.objects.filter(
                    channel_id=selected_chat['id'],
                    post_id=requested_post_id,
                ).select_related(
                    'user',
                    'user__profile',
                )
                for comment in persisted_comments:
                    comment_profile = getattr(comment.user, 'profile', None)
                    name = (
                        (comment_profile.display_name if comment_profile else '')
                        or comment.user.get_full_name()
                        or comment.user.username
                    )
                    channel_comments.append({
                        'name': name,
                        'username': comment.user.username,
                        'initial': name[:1].upper(),
                        'content': comment.content,
                        'time': timezone.localtime(
                            comment.created_at,
                        ).strftime('%H:%M'),
                        'gradient': 'linear-gradient(150deg, #10B981, #059669)',
                    })
                comments_view = True
    for chat in chat_data['chats']:
        if chat.get('is_group'):
            group_member_label = (
                f"{chat['member_count']} {ui['chat_group_member_suffix']}"
            )
            chat['status_text'] = group_member_label
            if not chat['last_message']:
                chat['last_message'] = group_member_label
        if chat.get('profile_user_id'):
            chat['profile_url'] = (
                f'{reverse("app")}?{urlencode({
                    "tab": "chats",
                    "profile": chat["profile_user_id"],
                })}'
            )
        detail_params = {**chat_params, 'chat': chat['id']}
        chat['detail_url'] = f'{reverse("app")}?{urlencode(detail_params)}'
        if chat.get('is_group') or chat.get('folder') == 'channels':
            info_params = {**detail_params, 'info': '1'}
            chat['info_url'] = f'{reverse("app")}?{urlencode(info_params)}'
    for person in chat_data['chat_people']:
        person_params = {
            'tab': 'chats',
            'folder': chat_folder,
            'profile': person['id'],
        }
        person['profile_url'] = f'{reverse("app")}?{urlencode(person_params)}'
    for note in chat_data['chat_notes']:
        note_params = {'tab': 'chats'}
        if note.get('profile_user_id'):
            note_params['profile'] = note['profile_user_id']
        else:
            note_params.update({
                'folder': note['folder'],
                'chat': note['chat_id'],
            })
        note['detail_url'] = f'{reverse("app")}?{urlencode(note_params)}'
    chat_folders = [
        {
            'key': folder,
            'label': ui[f'chat_folder_{folder}'],
            'url': f'{reverse("app")}?{urlencode({**chat_params, "folder": folder})}',
            'unread_count': unread_counts[folder],
        }
        for folder in CHAT_FOLDERS
        if folder != 'requests' or chat_data['request_count'] > 0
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
            'viewed_profile': viewed_profile,
            'profile_country': profile_country,
            'profile_themes': PROFILE_THEMES,
            'followers_count': len(followers_list),
            'following_count': len(following_list),
            'followers_list': followers_list,
            'following_list': following_list,
            'countries': localized_countries,
            'globe_localization': globe_localization,
            'learning_languages': learning_languages,
            'course_languages': course_languages,
            'course_picker_languages': course_picker_languages,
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
            'chat_folder': chat_folder,
            'chat_filter': chat_filter,
            'chat_search': chat_search,
            'chat_base_url': chat_base_url,
            'chat_clear_url': f'{reverse("app")}?{urlencode(chat_clear_params)}',
            'chat_back_url': chat_base_url,
            'chat_filter_url': f'{reverse("app")}?{urlencode(chat_filter_params)}',
            'chat_filter_label': ui[
                'chat_filter' if chat_filter == 'all'
                else f'chat_filter_{chat_filter}'
            ],
            'chat_folders': chat_folders,
            'unread_counts': unread_counts,
            'chat_info_view': chat_info_view,
            'comments_view': comments_view,
            'selected_post': selected_post,
            'channel_comments': channel_comments,
            **chat_data,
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
            report, created = ProfileReport.objects.get_or_create(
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
