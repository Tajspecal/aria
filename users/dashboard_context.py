from urllib.parse import urlencode

from django.http import Http404
from django.urls import reverse

from chats.channel_data import get_channel_data, should_show_language_tag
from lessons.language_catalog import (
    LANGUAGE_COUNTRY_CODES,
    normalize_language_code,
)
from users.models import ChannelSubscription, Profile, ProfileBlock, ProfileFollow
from users.profile_data import (
    ACHIEVEMENTS,
    ACTIVE_LANGUAGES,
    COUNTRIES,
    PROFILE_THEMES,
)
from dictionary.translations import DICTIONARY_LANGUAGES
from users.translations import (
    GLOBE_LANGUAGE_GROUPS,
    get_ui_text,
)

from lessons.language_catalog import LANGUAGE_CATALOG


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


def _build_catalog_context(request, profile, ui):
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
    return {
        'ui': ui,
        'active_course_iso': active_course_iso,
        'active_tab': active_tab,
        'settings_view': settings_view,
        'countries': localized_countries,
        'globe_localization': globe_localization,
        'learning_languages': learning_languages,
        'course_languages': course_languages,
        'course_picker_languages': course_picker_languages,
        'current_course': current_course,
        'achievements': achievements,
        'active_achievement': active_achievement,
    }


def _build_profile_context(request, profile, context):
    ui = context['ui']
    localized_countries = context['countries']
    learning_languages = context['learning_languages']
    achievements = context['achievements']
    profile_initial = (profile.display_name or request.user.username)[:1].upper()
    profile_theme = PROFILE_THEMES[
        profile.theme_idx if 0 <= profile.theme_idx < len(PROFILE_THEMES) else 0
    ]
    active_tab = context['active_tab']
    profile_country = None
    followers_list = []
    following_list = []
    if active_tab == 'profile':
        profile_country = next(
            (
                country for country in localized_countries
                if country['code'] == profile.country_code
            ),
            next(country for country in localized_countries if country['code'] == 'NONE'),
        )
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
        for relation in followers:
            person = _social_profile_row(relation.follower, currently_following_ids)
            if person is not None:
                followers_list.append(person)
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
        public_language_code = normalize_language_code(
            public_profile.learning_language,
        )
        public_language = next(
            (
                language['name'].get(
                    profile.ui_language,
                    language['name']['ru'],
                )
                for language in ACTIVE_LANGUAGES
                if language['iso'] == public_language_code
            ),
            public_language_code.upper(),
        )
        public_name = public_profile.display_name or public_profile.user.username
        public_language_data = next(
            (
                language for language in learning_languages
                if language['iso'] == public_language_code
            ),
            None,
        )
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
        currently_following_ids = set(
            ProfileFollow.objects.filter(follower=request.user).values_list(
                'followed_id',
                flat=True,
            ),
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
            'achievements': achievements,
            'unlocked_achievement_count': sum(
                achievement['unlocked'] for achievement in achievements
            ),
            'theme': PROFILE_THEMES[
                public_profile.theme_idx
                if 0 <= public_profile.theme_idx < len(PROFILE_THEMES)
                else 0
            ],
        }

    return {
        'profile_initial': profile_initial,
        'profile_theme': profile_theme,
        'profile_country': profile_country,
        'viewed_profile': viewed_profile,
        'followers_count': len(followers_list),
        'following_count': len(following_list),
        'followers_list': followers_list,
        'following_list': following_list,
    }


def build_app_context(request, profile, profile_form):
    ui = get_ui_text(profile.ui_language)
    context = _build_catalog_context(request, profile, ui)
    context.update(_build_profile_context(request, profile, context))
    context.update({
        'profile': profile,
        'profile_form': profile_form,
        'profile_themes': PROFILE_THEMES,
        'dictionary_languages': DICTIONARY_LANGUAGES,
        'unlocked_achievement_count': sum(
            achievement['unlocked'] for achievement in context['achievements']
        ),
        'active_tab_label': ui[f'tab_{context["active_tab"]}'],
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
    })
    return context
