import json

from django.test import TestCase
from django.urls import reverse
from django.contrib.auth.models import User

from .models import Profile


class AuthenticationTests(TestCase):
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
        Profile.objects.create(user=user, learning_language='fa')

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

    def test_settings_form_updates_preferences_on_server(self):
        user = User.objects.create_user(username='settings_user', password='simple')
        profile = Profile.objects.create(user=user, auto_play_audio=True)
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
        profile = Profile.objects.create(user=user)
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
        profile = Profile.objects.create(user=user)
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
        Profile.objects.create(user=user, display_name='Export User')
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
