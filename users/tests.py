import json
from datetime import timedelta

from django.test import TestCase
from django.urls import reverse
from django.contrib.auth.models import User
from django.utils import timezone

from chats.models import (
    ChatMessage,
    ConversationMember,
    DirectConversation,
    GroupConversation,
    GroupMember,
    MessageRequest,
)
from .models import Profile, ProfileFollow, ProfileNote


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

    def test_internal_app_requires_authentication(self):
        response = self.client.get(reverse('app'))
        self.assertRedirects(response, f"{reverse('login')}?next={reverse('app')}")

    def test_internal_app_uses_selected_learning_language(self):
        user = User.objects.create_user(username='aria_user', password='simple')
        self.client.force_login(user)
        Profile.objects.update_or_create(
            user=user,
            defaults={'learning_language': 'fa'},
        )

        response = self.client.get(reverse('app'))

        self.assertEqual(response.context['active_course_iso'], 'fas')
        self.assertContains(response, 'css/profile.css')
        self.assertContains(response, 'js/profile.js')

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

    def test_profile_and_settings_are_rendered_by_django(self):
        user = User.objects.create_user(username='template_user', password='simple')
        self.client.force_login(user)

        profile_response = self.client.get(reverse('app'))
        settings_response = self.client.get(reverse('app'), {'view': 'settings'})

        self.assertContains(profile_response, 'class="profile-hero"')
        self.assertContains(profile_response, 'static/js/profile.js')
        self.assertContains(profile_response, 'static/css/profile.css')
        self.assertContains(settings_response, 'Настройки программы')
        self.assertContains(settings_response, 'Автовоспроизведение аудио')
        self.assertNotContains(settings_response, 'Дневная цель опыта')

    def test_chat_screen_renders_only_the_chat_interface(self):
        user = User.objects.create_user(username='chat_user', password='simple')
        self.client.force_login(user)

        response = self.client.get(reverse('app'), {'tab': 'chats'})

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'static/css/chats.css')
        self.assertContains(response, 'static/js/chats.js')
        self.assertContains(response, 'Поиск по диалогам и каналам')
        self.assertContains(response, 'Основные')
        self.assertNotContains(response, 'Раздел в разработке')

    def test_chat_folder_search_and_requests_use_persisted_data(self):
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
            {'tab': 'chats', 'folder': 'primary', 'q': 'bahrom'},
        )

        self.assertContains(response, 'Бахром Шоев')
        self.assertNotContains(response, 'Нилуфар Карими')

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

    def test_chat_search_finds_public_users_by_username(self):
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

        self.assertContains(response, '@aria_by_username')
        self.assertContains(response, 'class="suggest-row chat-profile-result"')
        self.assertContains(response, f'profile={other.pk}')
        self.assertNotContains(response, 'data-chat-start-request')
        self.assertNotContains(response, 'Ничего не найдено')

    def test_chat_public_profile_is_only_shown_for_public_users(self):
        viewer = User.objects.create_user(username='profile_viewer')
        other = User.objects.create_user(username='profile_target')
        Profile.objects.update_or_create(user=viewer)
        target_profile, _ = Profile.objects.update_or_create(
            user=other,
            defaults={
                'display_name': 'Public learner',
                'bio': 'Learning together.',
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
        self.assertContains(response, 'chat-public-achievements')

        target_profile.public_profile = False
        target_profile.save(update_fields=['public_profile'])
        response = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'profile': other.pk},
        )
        self.assertEqual(response.status_code, 404)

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
        self.assertContains(channel_response, 'Публикации канала')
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
        self.assertEqual(profile.learning_language, 'fas')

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

    def test_registration_creates_user_and_opens_language_step(self):
        response = self.client.post(reverse('register'), {
            'username': 'aria_user',
            'email': 'aria@example.com',
            'password1': 'strong-pass-123',
            'password2': 'strong-pass-123',
        })
        self.assertRedirects(response, reverse('learn'))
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
        self.assertRedirects(response, reverse('learn'))
        self.assertTrue(User.objects.filter(username='simple_user').exists())
