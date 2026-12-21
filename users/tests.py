import json
from datetime import timedelta

from django.test import TestCase
from django.urls import reverse
from django.contrib.auth.models import User
from django.utils import timezone

from chats.models import (
    Channel,
    ChannelPost,
    ChatMessage,
    ConversationMember,
    DirectConversation,
    GroupConversation,
    GroupMember,
    MessageRequest,
)
from .models import (
    ChannelSubscription,
    Profile,
    ProfileBlock,
    ProfileFollow,
    ProfileNote,
    ProfileReport,
)
from lessons.language_catalog import LANGUAGE_CATALOG


class AuthenticationTests(TestCase):
    def test_new_user_automatically_gets_a_public_profile(self):
        user = User.objects.create_user(username='new_profile_user')

        profile = Profile.objects.get(user=user)

        self.assertTrue(profile.public_profile)

    def test_auth_screen_only_shows_google_social_login(self):
        response = self.client.get(reverse('welcome'))
        self.assertContains(response, 'href="/accounts/google/login/"')
        self.assertNotContains(response, 'TikTok')
        self.assertNotContains(response, 'Facebook')

    def test_login_url_opens_welcome_screen_first(self):
        response = self.client.get(f"{reverse('login')}?next={reverse('app')}")

        self.assertContains(response, 'data-screen="welcome"')
        self.assertNotContains(response, 'data-screen="login" active')

    def test_internal_app_requires_authentication(self):
        response = self.client.get(reverse('app'))
        self.assertRedirects(response, f"{reverse('login')}?next={reverse('app')}")

    def test_learn_screen_uses_only_courses_in_the_language_catalog(self):
        user = User.objects.create_user(username='catalog_user', password='simple')
        self.client.force_login(user)

        response = self.client.get(reverse('learn'))

        self.assertEqual(
            [code for code, _ in response.context['languages']],
            ['sgh', 'tj', 'pes', 'wbl', 'yai'],
        )
        self.assertEqual(response.context['selected_language'], '')
        self.assertIn('JP', {code for code, _ in response.context['countries']})
        self.assertContains(response, 'interface/data/languages.json')
        self.assertContains(response, 'interface/data/countries.json')

    def test_learn_screen_accepts_other_language(self):
        user = User.objects.create_user(username='other_language_user', password='simple')
        self.client.force_login(user)

        response = self.client.post(
            reverse('learn'),
            {'language': 'other', 'country': 'TJ'},
        )

        self.assertRedirects(response, reverse('app'))
        profile = Profile.objects.get(user=user)
        self.assertEqual(profile.learning_language, 'other')
        self.assertEqual(profile.country_code, 'TJ')

    def test_learn_screen_accepts_country_selected_from_world_map(self):
        user = User.objects.create_user(username='map_country_user', password='simple')
        self.client.force_login(user)

        response = self.client.post(
            reverse('learn'),
            {'language': 'tj', 'country': 'JP'},
        )

        self.assertRedirects(response, reverse('app'))
        self.assertEqual(
            Profile.objects.get(user=user).country_code,
            'JP',
        )

    def test_internal_app_uses_selected_learning_language(self):
        user = User.objects.create_user(username='aria_user', password='simple')
        self.client.force_login(user)
        Profile.objects.update_or_create(
            user=user,
            defaults={'learning_language': 'fa'},
        )

        response = self.client.get(f'{reverse("app")}?tab=lessons')

        self.assertEqual(response.context['active_course_iso'], 'pes')
        self.assertEqual(
            [language['iso'] for language in response.context['course_languages']],
            ['sgh', 'tj', 'pes', 'wbl', 'yai'],
        )
        picker_languages = response.context['course_picker_languages']
        self.assertEqual(len(picker_languages), len(LANGUAGE_CATALOG) + 1)
        self.assertEqual(picker_languages[0]['iso'], 'pes')
        visible_picker_languages = [
            language for language in picker_languages
            if language['course_available']
        ]
        self.assertTrue(all(
            language['country_code']
            for language in picker_languages
            if language['iso'] != 'other'
        ))
        available_count = sum(
            language['course_available'] for language in picker_languages
        )
        self.assertEqual(available_count, len(response.context['course_languages']) + 1)
        self.assertEqual(
            response.content.count(b'data-course-option'),
            len(visible_picker_languages),
        )
        self.assertNotContains(response, 'course-language-availability')
        self.assertNotContains(response, 'data-course-iso="abk"')
        self.assertNotContains(response, 'course-language-group-filter')
        self.assertContains(response, 'data-course-iso="sgh"')
        self.assertContains(response, 'interface/css/profile.css')

    def test_globe_card_localization_uses_interface_language(self):
        user = User.objects.create_user(username='globe_localization_user', password='simple')
        self.client.force_login(user)
        Profile.objects.update_or_create(
            user=user,
            defaults={'ui_language': 'tg'},
        )

        response = self.client.get(f'{reverse("app")}?tab=lessons')
        localization = response.context['globe_localization']
        kazakh = next(
            language for language in LANGUAGE_CATALOG
            if language['name']['ru'] == 'Казахский'
        )

        self.assertEqual(localization['ui_language'], 'tg')
        self.assertEqual(localization['country_names']['kz'], 'Қазоқистон')
        self.assertEqual(
            localization['language_names']['Казахский'],
            kazakh['name']['tg'],
        )
        self.assertEqual(
            localization['language_group_names']['Тюркские'],
            'Туркӣ',
        )
        self.assertContains(response, '<dt>Забон</dt><dd id="card-language"></dd>')
        self.assertContains(response, '<dt>Гурӯҳи забон</dt><dd id="group-name"></dd>')
        self.assertContains(response, 'interface/js/profile.js')
        self.assertContains(response, 'course-language-search')
        self.assertContains(response, 'globe/globe.js')

    def test_course_picker_shows_other_for_profiles_without_a_selected_course(self):
        user = User.objects.create_user(username='other_course_user', password='simple')
        self.client.force_login(user)
        profile, _ = Profile.objects.update_or_create(
            user=user,
            defaults={'learning_language': 'other'},
        )

        response = self.client.get(f'{reverse("app")}?tab=lessons')

        self.assertEqual(response.context['active_course_iso'], 'other')
        self.assertEqual(response.context['current_course']['localized_name'], 'Другое')
        self.assertEqual(response.context['current_course']['country_code'], '')
        self.assertContains(response, 'data-course-iso="other"')

        response = self.client.post(reverse('app'), {
            'action': 'select_course',
            'learning_language': 'other',
            'return_view': 'lessons',
        })

        self.assertRedirects(response, f"{reverse('app')}?tab=lessons")
        profile.refresh_from_db()
        self.assertEqual(profile.learning_language, 'other')

    def test_profile_update_persists_profile_and_preferences(self):
        user = User.objects.create_user(username='profile_user', password='simple')
        self.client.force_login(user)
        payload = {
            'display_name': 'Aria Learner',
            'country_code': 'TJ',
            'learning_language': 'sgh',
            'bio': 'Learning Shughni.',
            'theme_idx': 2,
            'public_profile': False,
            'daily_goal': 100,
            'auto_play_audio': False,
            'sound_effects': True,
            'daily_reminder': True,
            'theme': 'dark',
            'ui_language': 'en',
        }

        response = self.client.post(
            reverse('profile_update'),
            data=json.dumps(payload),
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 200)
        profile = Profile.objects.get(user=user)
        self.assertEqual(profile.display_name, 'Aria Learner')
        self.assertEqual(profile.daily_goal, 100)
        self.assertFalse(profile.public_profile)
        self.assertEqual(profile.theme, 'dark')
        self.assertEqual(profile.ui_language, 'en')

        response = self.client.get(reverse('app'))
        self.assertEqual(response.context['profile'].display_name, 'Aria Learner')
        self.assertEqual(response.context['profile'].daily_goal, 100)
        self.assertContains(response, 'country-flags.svg#tj')

    def test_profile_and_settings_are_rendered_by_django(self):
        user = User.objects.create_user(username='template_user', password='simple')
        self.client.force_login(user)

        profile_response = self.client.get(reverse('app'))
        settings_response = self.client.get(reverse('app'), {'view': 'settings'})

        self.assertContains(profile_response, 'class="profile-hero"')
        self.assertContains(profile_response, 'static/interface/js/profile.js')
        self.assertContains(profile_response, 'static/interface/css/profile.css')
        self.assertContains(profile_response, 'country-flags.svg#tj')
        self.assertContains(profile_response, 'country-flags.svg#ir')
        self.assertContains(
            profile_response,
            '<span class="channel-language-tag">sgh</span>',
            html=True,
        )
        self.assertNotContains(
            profile_response,
            '<span class="channel-language-tag">pes</span>',
            html=True,
        )
        self.assertContains(settings_response, 'Настройки программы')
        self.assertContains(settings_response, 'Автовоспроизведение аудио')
        self.assertNotContains(settings_response, 'Дневная цель опыта')

    def test_chat_screen_renders_only_the_chat_interface(self):
        user = User.objects.create_user(username='chat_user', password='simple')
        self.client.force_login(user)

        response = self.client.get(reverse('app'), {'tab': 'chats'})

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'static/interface/css/chats.css')
        self.assertContains(response, 'static/interface/js/chats.js')
        self.assertContains(response, 'Основные')
        self.assertNotContains(response, '>Запросы<')
        self.assertContains(response, 'chat-search-input')
        self.assertNotContains(response, 'chat-people-heading')
        self.assertContains(response, 'chat-user-search-results')
        self.assertNotContains(response, 'chat-profile-search-result')
        self.assertNotContains(response, 'chat-empty-state')
        self.assertContains(response, 'data-chat-selection-toolbar')
        self.assertNotContains(response, 'data-open-chat-delete')
        self.assertNotContains(response, 'id="chat-delete-modal"')
        self.assertNotContains(response, 'Раздел в разработке')

    def test_chat_search_keeps_chats_when_there_are_no_matches(self):
        user = User.objects.create_user(username='chat_search_user', password='simple')
        other = User.objects.create_user(username='bahrom_sgh', password='simple')
        Profile.objects.update_or_create(user=user)
        Profile.objects.update_or_create(
            user=other,
            defaults={'display_name': 'Бахром Шоев'},
        )
        self.client.force_login(user)
        first_user, second_user = sorted((user, other), key=lambda item: item.pk)
        conversation = DirectConversation.objects.create(
            first_user=first_user,
            second_user=second_user,
        )
        ConversationMember.objects.create(
            conversation=conversation,
            user=user,
            last_read_at=timezone.now() - timedelta(days=1),
        )
        ConversationMember.objects.create(
            conversation=conversation,
            user=other,
        )
        ChatMessage.objects.create(
            conversation=conversation,
            sender=other,
            content='Салом!',
        )

        response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'folder': 'primary', 'q': 'no-matching-chat'},
        )

        self.assertContains(response, 'Бахром Шоев')
        self.assertNotContains(response, 'chat-empty-state')

        unread_response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'folder': 'primary', 'filter': 'unread'},
        )
        self.assertContains(unread_response, 'Бахром Шоев')
        self.assertNotContains(unread_response, 'Нилуфар Карими')

        requests_response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'folder': 'requests'},
        )
        self.assertNotContains(requests_response, 'Фаридун Назаров')

        message_request = MessageRequest.objects.create(
            sender=other,
            recipient=user,
            opening_message='Давайте поговорим.',
        )
        requests_response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'folder': 'requests'},
        )
        self.assertContains(requests_response, 'Бахром Шоев')
        self.assertContains(requests_response, 'Ответить')
        self.assertContains(
            self.client.get(
                reverse('app'),
                {'tab': 'chats', 'folder': 'requests', 'chat': f'req_{message_request.pk}'},
            ),
            'Давайте поговорим.',
        )

    def test_chat_list_has_live_username_suggestions(self):
        user = User.objects.create_user(username='searching_user', password='simple')
        other = User.objects.create_user(username='aria_by_username', password='simple')
        Profile.objects.update_or_create(user=user)
        Profile.objects.update_or_create(
            user=other,
            defaults={'display_name': 'Different display name'},
        )
        first_user, second_user = sorted((user, other), key=lambda item: item.pk)
        conversation = DirectConversation.objects.create(
            first_user=first_user,
            second_user=second_user,
        )
        ConversationMember.objects.create(conversation=conversation, user=user)
        ConversationMember.objects.create(conversation=conversation, user=other)
        MessageRequest.objects.create(
            sender=user,
            recipient=other,
            opening_message='Already contacted',
        )
        self.client.force_login(user)

        response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'q': '@aria_by_username'},
        )

        self.assertContains(response, 'chat-search-input')
        self.assertNotContains(response, 'chat-people-heading')
        self.assertNotContains(response, 'class="suggest-row chat-profile-result"')
        self.assertNotContains(response, 'data-chat-start-request')
        self.assertContains(response, 'chat-user-search-results')
        self.assertNotContains(response, 'chat-empty-state')

    def test_chat_public_profile_is_only_shown_for_public_users(self):
        viewer = User.objects.create_user(username='profile_viewer')
        other = User.objects.create_user(username='profile_target')
        Profile.objects.update_or_create(user=viewer)
        target_profile, _ = Profile.objects.update_or_create(
            user=other,
            defaults={
                'display_name': 'Public learner',
                'bio': 'Learning together.',
                'country_code': 'TJ',
                'public_profile': True,
            },
        )
        self.client.force_login(viewer)

        response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'profile': other.pk},
        )

        self.assertContains(response, 'Public learner')
        self.assertContains(response, '@profile_target')
        self.assertContains(response, 'Learning together.')
        self.assertContains(response, 'data-public-message-user')
        self.assertContains(response, 'pub-stats-grid')
        self.assertContains(response, 'lang-prog-list')
        self.assertContains(response, 'country-flags.svg#tj')
        self.assertContains(response, 'chat-public-achievements')
        self.assertContains(response, 'chat-profile-menu-toggle')
        self.assertContains(response, 'data-profile-report-open')
        self.assertContains(response, 'country-flags.svg#tj')
        self.assertContains(response, 'Спам')

        target_profile.public_profile = False
        target_profile.save(update_fields=['public_profile'])
        response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'profile': other.pk},
        )
        self.assertEqual(response.status_code, 404)

    def test_public_profile_social_stats_open_followers_and_following_lists(self):
        viewer = User.objects.create_user(username='social_viewer')
        target = User.objects.create_user(username='social_target')
        follower = User.objects.create_user(username='public_follower')
        followed = User.objects.create_user(username='public_followed')
        Profile.objects.update_or_create(
            user=target,
            defaults={'display_name': 'Target profile', 'public_profile': True},
        )
        Profile.objects.update_or_create(
            user=follower,
            defaults={'display_name': 'Public follower', 'public_profile': True},
        )
        Profile.objects.update_or_create(
            user=followed,
            defaults={'display_name': 'Public followed', 'public_profile': True},
        )
        ProfileFollow.objects.create(follower=follower, followed=target)
        ProfileFollow.objects.create(follower=target, followed=followed)
        self.client.force_login(viewer)

        response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'profile': target.pk},
        )

        viewed_profile = response.context['viewed_profile']
        self.assertEqual(viewed_profile['followers_count'], 1)
        self.assertEqual(viewed_profile['following_count'], 1)
        self.assertContains(response, 'data-social-open="followers"')
        self.assertContains(response, 'data-social-open="following"')
        self.assertContains(response, 'Public follower')
        self.assertContains(response, 'Public followed')
        self.assertNotContains(response, 'data-social-follow-user')

    def test_own_profile_shows_followers_and_following_lists(self):
        viewer = User.objects.create_user(username='social_owner')
        follower = User.objects.create_user(username='social_follower')
        followed = User.objects.create_user(
            username='social_followed',
            first_name='Followed',
            last_name='Person',
        )
        Profile.objects.update_or_create(
            user=follower,
            defaults={'display_name': 'Follower name', 'public_profile': True},
        )
        Profile.objects.update_or_create(
            user=followed,
            defaults={
                'display_name': '',
                'country_code': 'TJ',
                'public_profile': True,
            },
        )
        ProfileFollow.objects.create(follower=follower, followed=viewer)
        ProfileFollow.objects.create(follower=viewer, followed=followed)
        self.client.force_login(viewer)

        response = self.client.get(reverse('app'), {'tab': 'profile'})

        self.assertEqual(response.context['followers_count'], 1)
        self.assertEqual(response.context['following_count'], 1)
        self.assertContains(response, 'Follower name')
        self.assertContains(response, 'Followed Person')
        self.assertContains(response, '@social_followed')
        self.assertContains(response, '<span class="social-country-code">TJ</span>', html=True)
        self.assertContains(response, '<strong class="user-row-name">Followed Person</strong>', html=True)
        self.assertContains(response, '<span class="user-row-sub">@social_followed</span>', html=True)
        self.assertContains(response, 'data-social-list="followers"')
        self.assertContains(response, 'data-social-list="following"')

    def test_channel_subscriptions_are_shown_in_own_profile(self):
        user = User.objects.create_user(username='channel_subscriber')
        self.client.force_login(user)
        ChannelSubscription.objects.create(user=user, channel_id='ch_sgh')
        ChannelSubscription.objects.create(user=user, channel_id='ch_fas')

        response = self.client.get(reverse('app'), {'tab': 'profile'})

        self.assertContains(response, 'Шугнанский (sgh)')
        self.assertContains(response, 'Персидский (pes)')
        self.assertContains(response, 'country-flags.svg#tj')
        self.assertContains(
            response,
            '<span class="channel-language-tag">sgh</span>',
            html=True,
        )
        self.assertNotContains(
            response,
            '<span class="channel-language-tag">pes</span>',
            html=True,
        )
        self.assertEqual(response.context['following_count'], 2)

    def test_channel_unread_counts_show_numbers_and_clear_after_opening(self):
        user = User.objects.create_user(username='channel_unread_user')
        ChannelSubscription.objects.create(
            user=user,
            channel_id='ch_sgh',
            last_read_at=timezone.now() - timedelta(days=1),
        )
        self.client.force_login(user)

        channel_list = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'folder': 'channels'},
        )

        self.assertEqual(channel_list.status_code, 200)
        channel_row = next(
            chat for chat in channel_list.context['chats']
            if chat['id'] == 'ch_sgh'
        )
        self.assertEqual(channel_row['unread'], 2)
        self.assertEqual(channel_list.context['unread_counts']['channels'], 2)
        self.assertContains(channel_list, '<span class="unread-badge">2</span>', html=True)
        self.assertNotContains(channel_list, '<span class="unread-badge">True</span>', html=True)
        self.assertContains(channel_list, 'country-flags.svg#ir')
        self.assertContains(channel_list, 'preserveAspectRatio="xMidYMid slice"')
        self.assertContains(
            channel_list,
            '<span class="channel-language-tag">sgh</span>',
            html=True,
        )
        self.assertNotContains(
            channel_list,
            '<span class="channel-language-tag">pes</span>',
            html=True,
        )

        self.client.get(
            reverse('app'),
            {
                'tab': 'chats',
                'folder': 'channels',
                'chat': 'ch_sgh',
            },
        )
        counts = self.client.get(reverse('chats:unread-counts')).json()
        self.assertEqual(counts['channels'], 0)

    def test_channel_chat_icon_opens_channel_information(self):
        user = User.objects.create_user(username='channel_info_user')
        self.client.force_login(user)

        response = self.client.get(
            reverse('app'),
            {
                'tab': 'chats',
                'folder': 'channels',
                'chat': 'ch_sgh',
                'info': '1',
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.context['chat_info_view'])
        self.assertContains(response, 'Информация о канале')
        self.assertContains(response, 'Официальный закреплённый канал')
        self.assertContains(response, 'Активный язык')
        self.assertContains(response, 'data-channel-mute')
        self.assertContains(response, 'country-flags.svg#tj')
        self.assertContains(
            response,
            '<span class="channel-language-tag">sgh</span>',
            html=True,
        )

    def test_admin_created_channel_and_post_appear_in_chats(self):
        user = User.objects.create_user(username='managed_channel_viewer')
        channel = Channel.objects.create(
            name='Uzbek practice',
            handle='uzbek-practice',
            language='uz',
            country_code='TJ',
            initial='UZ',
            description_ru='Учим узбекский язык.',
            administrator=user,
            subscriber_count=7,
        )
        post = ChannelPost.objects.create(
            channel=channel,
            sender='Channel admin',
            text='First admin post',
        )
        self.client.force_login(user)

        response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'folder': 'channels', 'chat': channel.pk},
        )

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Uzbek practice')
        self.assertContains(response, 'First admin post')
        self.assertContains(response, post.post_id)
        self.assertContains(response, 'country-flags.svg#tj')
        self.assertContains(
            response,
            '<span class="channel-language-tag">uz</span>',
            html=True,
        )
        self.assertContains(response, 'data-channel-post-form')
        self.assertNotContains(response, 'channel-sub-main-btn')

        other_user = User.objects.create_user(username='other_channel_viewer')
        self.client.force_login(other_user)
        response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'folder': 'channels', 'chat': channel.pk},
        )
        self.assertNotContains(response, 'data-channel-post-form')
        self.assertContains(response, 'channel-sub-main-btn')
        subscription = self.client.post(
            reverse('chats:channel-subscription', args=[channel.pk]),
        )
        self.assertEqual(subscription.status_code, 200)
        self.assertTrue(subscription.json()['subscribed'])

    def test_channel_models_are_available_in_admin(self):
        admin_user = User.objects.create_superuser(
            username='channel_admin',
            email='channel_admin@example.com',
            password='test-password',
        )
        self.client.force_login(admin_user)

        channels_page = self.client.get(
            reverse('admin:chats_channel_changelist'),
        )
        posts_page = self.client.get(
            reverse('admin:chats_channelpost_changelist'),
        )

        self.assertEqual(channels_page.status_code, 200)
        self.assertContains(channels_page, 'Шугнанский (sgh)')
        self.assertContains(channels_page, 'Персидский (pes)')
        self.assertEqual(posts_page.status_code, 200)
        self.assertContains(posts_page, 'Модератор sgh')

    def test_channel_post_comment_link_opens_comment_page(self):
        user = User.objects.create_user(username='channel_comment_user')
        ChannelSubscription.objects.create(user=user, channel_id='ch_sgh')
        self.client.force_login(user)

        response = self.client.get(
            reverse('app'),
            {
                'tab': 'chats',
                'folder': 'channels',
                'chat': 'ch_sgh',
                'comments': 'sgh-2',
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.context['comments_view'])
        self.assertContains(response, 'Комментарии к посту')
        self.assertContains(response, 'Рустам Алиев')
        self.assertContains(response, 'Очень похожие корни есть и в ваханском языке.')
        self.assertContains(response, 'data-channel-comment-form')

    def test_subscribers_and_channel_admin_can_see_comment_form(self):
        channel = Channel.objects.get(pk='ch_sgh')
        admin_user = User.objects.create_user(username='channel_comment_admin')
        channel.administrator = admin_user
        channel.save(update_fields=('administrator',))
        page_url = reverse(
            'app',
        )
        query = {
            'tab': 'chats',
            'folder': 'channels',
            'chat': channel.pk,
            'comments': 'sgh-2',
        }

        subscriber = User.objects.create_user(username='comment_subscriber')
        ChannelSubscription.objects.create(
            user=subscriber,
            channel_id=channel.pk,
        )
        self.client.force_login(subscriber)
        subscriber_page = self.client.get(page_url, query)
        self.assertContains(subscriber_page, 'data-channel-comment-form')

        unsubscribed_user = User.objects.create_user(username='comment_reader')
        self.client.force_login(unsubscribed_user)
        reader_page = self.client.get(page_url, query)
        self.assertNotContains(reader_page, 'data-channel-comment-form')
        self.assertContains(
            reader_page,
            'Подпишитесь на канал, чтобы оставлять комментарии.',
        )

        self.client.force_login(admin_user)
        admin_page = self.client.get(page_url, query)
        self.assertContains(admin_page, 'data-channel-comment-form')
        self.assertNotContains(
            admin_page,
            'Подпишитесь на канал, чтобы оставлять комментарии.',
        )

    def test_group_chat_icon_opens_group_information(self):
        owner = User.objects.create_user(username='group_info_owner')
        member = User.objects.create_user(username='group_info_member')
        group = GroupConversation.objects.create(
            creator=owner,
            name='Shughni practice',
            description='Practice together',
            language='tg',
        )
        GroupMember.objects.create(
            group=group,
            user=owner,
            role=GroupMember.Role.OWNER,
        )
        GroupMember.objects.create(group=group, user=member)
        self.client.force_login(owner)

        response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'chat': f'grp_{group.pk}', 'info': '1'},
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.context['chat_info_view'])
        self.assertContains(response, 'Shughni practice')
        self.assertContains(response, '@group_info_member')
        self.assertContains(response, 'Добавить участника')
        self.assertContains(response, 'Выйти из группы')
        self.assertContains(response, 'group-info-members')
        self.assertContains(response, 'country-flags.svg#tj')

    def test_public_profile_follow_button_updates_follow_state_and_counts(self):
        viewer = User.objects.create_user(username='follower_user')
        target = User.objects.create_user(username='followed_user')
        self.client.force_login(viewer)

        response = self.client.post(
            reverse('profile_follow'),
            data=json.dumps({'user_id': target.pk}),
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {
                'following': True,
                'followers_count': 1,
                'following_count': 0,
            },
        )
        self.assertTrue(
            ProfileFollow.objects.filter(follower=viewer, followed=target).exists(),
        )

        response = self.client.post(
            reverse('profile_follow'),
            data=json.dumps({'user_id': target.pk}),
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['following'], False)
        self.assertEqual(response.json()['followers_count'], 0)
        self.assertFalse(ProfileFollow.objects.exists())

    def test_profile_block_removes_relationships_and_can_be_reversed(self):
        viewer = User.objects.create_user(username='blocking_viewer')
        target = User.objects.create_user(username='blocked_target')
        ProfileFollow.objects.create(follower=viewer, followed=target)
        ProfileFollow.objects.create(follower=target, followed=viewer)
        MessageRequest.objects.create(sender=viewer, recipient=target)
        MessageRequest.objects.create(sender=target, recipient=viewer)
        self.client.force_login(viewer)

        response = self.client.post(
            reverse('profile_block'),
            data=json.dumps({'user_id': target.pk, 'action': 'block'}),
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(ProfileBlock.objects.filter(blocker=viewer, blocked=target).exists())
        self.assertFalse(ProfileFollow.objects.exists())
        self.assertFalse(MessageRequest.objects.exists())
        search_response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'q': 'blocked_target'},
        )
        self.assertNotContains(search_response, 'chat-empty-state')
        self.assertNotContains(search_response, 'chat-people-heading')
        self.assertNotContains(search_response, f'profile={target.pk}')
        profile_response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'profile': target.pk},
        )
        self.assertContains(profile_response, 'Пользователь заблокирован')
        self.assertNotContains(profile_response, 'data-public-message-user')

        self.client.force_login(target)
        blocked_viewer_response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'profile': viewer.pk},
        )
        self.assertEqual(blocked_viewer_response.status_code, 404)

        self.client.force_login(viewer)
        response = self.client.post(
            reverse('profile_block'),
            data=json.dumps({'user_id': target.pk, 'action': 'unblock'}),
            content_type='application/json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertFalse(ProfileBlock.objects.exists())
        self.assertContains(
            self.client.get(reverse('app'), {'tab': 'chats', 'profile': target.pk}),
            'data-public-message-user',
        )

    def test_profile_reports_require_a_reason_and_cannot_be_duplicated(self):
        viewer = User.objects.create_user(username='reporting_viewer')
        target = User.objects.create_user(username='reported_target')
        self.client.force_login(viewer)
        url = reverse('profile_report')

        invalid = self.client.post(
            url,
            data=json.dumps({'user_id': target.pk, 'reason': 'not-a-reason'}),
            content_type='application/json',
        )
        self.assertEqual(invalid.status_code, 400)
        invalid_type = self.client.post(
            url,
            data=json.dumps({'user_id': target.pk, 'reason': []}),
            content_type='application/json',
        )
        self.assertEqual(invalid_type.status_code, 400)
        self.assertFalse(ProfileReport.objects.exists())

        response = self.client.post(
            url,
            data=json.dumps({
                'user_id': target.pk,
                'reason': ProfileReport.Reason.HARASSMENT,
                'details': 'Repeated abusive messages',
            }),
            content_type='application/json',
        )
        self.assertEqual(response.status_code, 201)
        report = ProfileReport.objects.get(reporter=viewer, reported=target)
        self.assertEqual(report.reason, ProfileReport.Reason.HARASSMENT)
        self.assertEqual(report.details, 'Repeated abusive messages')

        duplicate = self.client.post(
            url,
            data=json.dumps({'user_id': target.pk, 'reason': 'spam'}),
            content_type='application/json',
        )
        self.assertEqual(duplicate.status_code, 409)
        self.assertEqual(ProfileReport.objects.count(), 1)

    def test_group_chat_list_and_thread_render_persisted_group_data(self):
        user = User.objects.create_user(username='group_owner')
        other = User.objects.create_user(username='group_member')
        self.client.force_login(user)
        group = GroupConversation.objects.create(
            creator=user,
            name='Shughni practice',
            language='sgh',
        )
        GroupMember.objects.create(group=group, user=user, role='owner')
        GroupMember.objects.create(group=group, user=other)

        list_response = self.client.get(reverse('app'), {'tab': 'chats'})
        self.assertContains(list_response, 'Shughni practice')
        self.assertContains(list_response, '2 участников')
        self.assertContains(list_response, 'country-flags.svg#tj')

        thread_response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'chat': f'grp_{group.pk}'},
        )
        self.assertContains(thread_response, 'data-group-chat="true"')
        self.assertContains(thread_response, f'/chats/api/groups/{group.pk}/messages/')
        self.assertContains(thread_response, f'/ws/chats/groups/{group.pk}/')

    def test_active_public_notes_link_to_the_owner_profile(self):
        viewer = User.objects.create_user(username='note_viewer')
        note_owner = User.objects.create_user(username='note_owner')
        self.client.force_login(viewer)
        first_user, second_user = sorted(
            (viewer, note_owner),
            key=lambda item: item.pk,
        )
        conversation = DirectConversation.objects.create(
            first_user=first_user,
            second_user=second_user,
        )
        ConversationMember.objects.create(conversation=conversation, user=viewer)
        ConversationMember.objects.create(conversation=conversation, user=note_owner)
        owner_profile = Profile.objects.get(user=note_owner)
        owner_profile.last_seen_at = timezone.now()
        owner_profile.save(update_fields=['last_seen_at'])
        ProfileNote.objects.create(
            user=note_owner,
            text='Today’s phrase',
            expires_at=timezone.now() + timedelta(hours=24),
        )

        response = self.client.get(reverse('app'), {'tab': 'chats'})

        self.assertContains(response, 'Today’s phrase')
        self.assertContains(response, f'profile={note_owner.pk}')
        self.assertTrue(response.context['chat_notes'][0]['online'])

    def test_presence_ping_reports_online_users_with_existing_chats(self):
        viewer = User.objects.create_user(username='presence_viewer')
        friend = User.objects.create_user(username='presence_friend')
        offline_friend = User.objects.create_user(
            username='presence_offline_friend',
        )
        stranger = User.objects.create_user(username='presence_stranger')
        now = timezone.now()
        for chat_friend in (friend, offline_friend):
            first_user, second_user = sorted(
                (viewer, chat_friend),
                key=lambda item: item.pk,
            )
            DirectConversation.objects.create(
                first_user=first_user,
                second_user=second_user,
            )
        friend_profile = Profile.objects.get(user=friend)
        friend_profile.last_seen_at = now - timedelta(minutes=1)
        friend_profile.save(update_fields=['last_seen_at'])
        offline_profile = Profile.objects.get(user=offline_friend)
        offline_profile.last_seen_at = now - timedelta(minutes=3)
        offline_profile.save(update_fields=['last_seen_at'])
        stranger_profile = Profile.objects.get(user=stranger)
        stranger_profile.last_seen_at = now - timedelta(minutes=1)
        stranger_profile.save(update_fields=['last_seen_at'])
        self.client.force_login(viewer)

        response = self.client.post(
            reverse('presence_ping'),
            data=json.dumps({}),
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()['is_online'])
        self.assertEqual(response.json()['online_user_ids'], [friend.pk])
        self.assertTrue(
            Profile.objects.get(user=viewer).last_seen_at
            >= timezone.now() - timedelta(seconds=2),
        )

    def test_chat_controls_follow_all_four_interface_languages(self):
        user = User.objects.create_user(username='chat_language_user', password='simple')
        profile, _ = Profile.objects.update_or_create(user=user)
        self.client.force_login(user)
        examples = {
            'ru': 'Поиск по диалогам',
            'tg': 'Ҷустуҷӯи гуфтугӯҳо',
            'en': 'Search conversations',
            'fa': 'جستجوی گفتگوها',
        }

        for language, translated_label in examples.items():
            profile.ui_language = language
            profile.save(update_fields=['ui_language'])
            response = self.client.get(reverse('app'), {'tab': 'chats'})
            self.assertContains(response, translated_label)
            self.assertContains(response, 'href="/app/?tab=chats"')

    def test_direct_and_channel_chat_threads_render_their_composer_states(self):
        user = User.objects.create_user(username='chat_thread_user', password='simple')
        other = User.objects.create_user(username='bahrom_sgh', password='simple')
        self.client.force_login(user)
        first_user, second_user = sorted((user, other), key=lambda item: item.pk)
        conversation = DirectConversation.objects.create(
            first_user=first_user,
            second_user=second_user,
        )
        ConversationMember.objects.create(conversation=conversation, user=user)
        ConversationMember.objects.create(conversation=conversation, user=other)
        ChatMessage.objects.create(
            conversation=conversation,
            sender=other,
            content='Привет из сохранённого чата.',
        )

        direct_response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'chat': str(conversation.pk)},
        )
        self.assertContains(direct_response, 'Привет из сохранённого чата.')
        self.assertContains(direct_response, 'id="chat-composer-form"')

        channel_response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'folder': 'channels', 'chat': 'ch_sgh'},
        )
        self.assertContains(channel_response, 'Слово дня')
        self.assertContains(channel_response, 'data-channel-subscription-toggle')
        self.assertNotContains(channel_response, 'id="chat-composer-form"')

    def test_settings_form_updates_preferences_on_server(self):
        user = User.objects.create_user(username='settings_user', password='simple')
        profile, _ = Profile.objects.update_or_create(
            user=user,
            defaults={'auto_play_audio': True},
        )
        self.client.force_login(user)

        response = self.client.post(reverse('app'), {
            'action': 'toggle_preference',
            'preference': 'auto_play_audio',
            'return_view': 'settings',
        })

        profile.refresh_from_db()
        self.assertRedirects(response, f"{reverse('app')}?view=settings")
        self.assertFalse(profile.auto_play_audio)

    def test_settings_forms_update_language_theme_and_course(self):
        user = User.objects.create_user(username='settings_forms_user', password='simple')
        profile, _ = Profile.objects.update_or_create(user=user)
        self.client.force_login(user)

        response = self.client.post(reverse('app'), {
            'action': 'set_ui_language',
            'ui_language': 'en',
            'return_view': 'settings',
        })
        self.assertRedirects(response, f"{reverse('app')}?view=settings")
        profile.refresh_from_db()
        self.assertEqual(profile.ui_language, 'en')
        response = self.client.get(reverse('app'), {'view': 'settings'})
        self.assertContains(response, 'App Settings')
        self.assertContains(response, 'Auto-play word audio')

        response = self.client.post(reverse('app'), {
            'action': 'set_theme',
            'theme': 'dark',
            'return_view': 'settings',
        })
        self.assertRedirects(response, f"{reverse('app')}?view=settings")
        profile.refresh_from_db()
        self.assertEqual(profile.theme, 'dark')

        response = self.client.post(reverse('app'), {
            'action': 'select_course',
            'learning_language': 'fas',
            'return_view': 'lessons',
        })
        self.assertRedirects(response, f"{reverse('app')}?tab=lessons")
        profile.refresh_from_db()
        self.assertEqual(profile.learning_language, 'pes')

    def test_profile_edit_form_updates_profile_on_server(self):
        user = User.objects.create_user(username='edit_user', password='simple')
        profile, _ = Profile.objects.update_or_create(user=user)
        self.client.force_login(user)

        response = self.client.post(reverse('app'), {
            'action': 'edit_profile',
            'return_view': 'main',
            'display_name': 'Edited Name',
            'country_code': 'OTHER',
            'bio': 'Saved in Django.',
            'theme_idx': '2',
        })

        profile.refresh_from_db()
        self.assertRedirects(response, reverse('app'))
        self.assertEqual(profile.display_name, 'Edited Name')
        self.assertEqual(profile.country_code, 'OTHER')
        self.assertEqual(profile.bio, 'Saved in Django.')
        self.assertEqual(profile.theme_idx, 2)

    def test_profile_edit_can_change_username_and_records_change_time(self):
        user = User.objects.create_user(username='old_handle', password='simple')
        profile, _ = Profile.objects.update_or_create(user=user)
        self.client.force_login(user)
        page = self.client.get(reverse('app'))
        self.assertContains(page, 'name="username"')
        self.assertContains(page, 'value="old_handle"')

        response = self.client.post(reverse('app'), {
            'action': 'edit_profile',
            'return_view': 'main',
            'display_name': '',
            'username': 'new_handle',
            'country_code': 'NONE',
            'bio': '',
            'theme_idx': '0',
        })

        user.refresh_from_db()
        profile.refresh_from_db()
        self.assertRedirects(response, reverse('app'))
        self.assertEqual(user.username, 'new_handle')
        self.assertIsNotNone(profile.last_username_change_at)

    def test_profile_edit_rejects_username_change_within_seven_days(self):
        user = User.objects.create_user(username='recent_handle', password='simple')
        profile, _ = Profile.objects.update_or_create(
            user=user,
            defaults={'last_username_change_at': timezone.now() - timedelta(days=6)},
        )
        self.client.force_login(user)

        response = self.client.post(reverse('app'), {
            'action': 'edit_profile',
            'return_view': 'main',
            'display_name': '',
            'username': 'too_soon',
            'country_code': 'NONE',
            'bio': '',
            'theme_idx': '0',
        })

        user.refresh_from_db()
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Имя пользователя можно менять только один раз в 7 дней.')
        self.assertEqual(user.username, 'recent_handle')

    def test_profile_edit_allows_username_change_after_seven_days(self):
        user = User.objects.create_user(username='week_old_handle', password='simple')
        profile, _ = Profile.objects.update_or_create(
            user=user,
            defaults={
                'last_username_change_at': timezone.now() - timedelta(days=7, seconds=1),
            },
        )
        self.client.force_login(user)

        response = self.client.post(reverse('app'), {
            'action': 'edit_profile',
            'return_view': 'main',
            'display_name': '',
            'username': 'renewed_handle',
            'country_code': 'NONE',
            'bio': '',
            'theme_idx': '0',
        })

        user.refresh_from_db()
        profile.refresh_from_db()
        self.assertRedirects(response, reverse('app'))
        self.assertEqual(user.username, 'renewed_handle')
        self.assertGreater(
            profile.last_username_change_at,
            timezone.now() - timedelta(seconds=5),
        )

    def test_profile_edit_rejects_username_already_used_by_another_user(self):
        user = User.objects.create_user(username='original_handle', password='simple')
        Profile.objects.update_or_create(user=user)
        User.objects.create_user(username='taken_handle', password='simple')
        self.client.force_login(user)

        response = self.client.post(reverse('app'), {
            'action': 'edit_profile',
            'return_view': 'main',
            'display_name': '',
            'username': 'taken_handle',
            'country_code': 'NONE',
            'bio': '',
            'theme_idx': '0',
        })

        user.refresh_from_db()
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Это имя пользователя уже занято.')
        self.assertEqual(user.username, 'original_handle')

    def test_profile_export_is_generated_by_server(self):
        user = User.objects.create_user(username='export_user', password='simple')
        Profile.objects.update_or_create(
            user=user,
            defaults={'display_name': 'Export User'},
        )
        self.client.force_login(user)

        response = self.client.get(reverse('profile_export'))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Content-Type'], 'application/json; charset=utf-8')
        self.assertIn(b'"display_name": "Export User"', response.content)

    def test_password_change_updates_user_password(self):
        user = User.objects.create_user(username='password_user', password='old')
        self.client.force_login(user)
        payload = {
            'current_password': 'wrong',
            'new_password': 'new',
            'confirm_password': 'new',
        }

        response = self.client.post(
            reverse('password_change'),
            data=json.dumps(payload),
            content_type='application/json',
        )
        self.assertEqual(response.status_code, 400)

        payload['current_password'] = 'old'
        response = self.client.post(
            reverse('password_change'),
            data=json.dumps(payload),
            content_type='application/json',
        )

        user.refresh_from_db()
        self.assertEqual(response.status_code, 200)
        self.assertTrue(user.check_password('new'))
        self.assertEqual(self.client.get(reverse('app')).status_code, 200)

    def test_registration_creates_user_and_opens_lessons_tab(self):
        response = self.client.post(reverse('register'), {
            'username': 'aria_user',
            'email': 'aria@example.com',
            'password1': 'strong-pass-123',
            'password2': 'strong-pass-123',
        })
        self.assertRedirects(response, f"{reverse('app')}?tab=lessons")
        self.assertIsNotNone(self.client.session.get('_auth_user_id'))

    def test_login_with_username(self):
        User.objects.create_user(
            username='aria_user',
            email='aria@example.com',
            password='strong-pass-123',
        )
        response = self.client.post(reverse('login'), {
            'login_id': 'aria_user',
            'password': 'strong-pass-123',
        })
        self.assertRedirects(response, reverse('app'))

    def test_login_with_email(self):
        User.objects.create_user(
            username='aria_user',
            email='aria@example.com',
            password='strong-pass-123',
        )
        response = self.client.post(reverse('login'), {
            'login_id': 'aria@example.com',
            'password': 'strong-pass-123',
        })
        self.assertRedirects(response, reverse('app'))

    def test_password_mismatch_renders_registration_again(self):
        response = self.client.post(reverse('register'), {
            'username': 'new_aria',
            'email': 'new-aria@example.com',
            'password1': 'strong-pass-123',
            'password2': 'different-pass-123',
        })
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'id="r-err"')

    def test_duplicate_username_renders_registration_again(self):
        User.objects.create_user(username='aria_user', password='strong-pass-123')
        response = self.client.post(reverse('register'), {
            'username': 'aria_user',
            'email': 'new-aria@example.com',
            'password1': 'strong-pass-123',
            'password2': 'strong-pass-123',
        })
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Пользователь с таким именем уже существует')

    def test_short_password_is_allowed(self):
        response = self.client.post(reverse('register'), {
            'username': 'simple_user',
            'email': 'simple@example.com',
            'password1': '123',
            'password2': '123',
        })
        self.assertRedirects(response, f"{reverse('app')}?tab=lessons")
        self.assertTrue(User.objects.filter(username='simple_user').exists())
