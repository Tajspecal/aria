from django.test import TestCase
from django.urls import reverse
from django.contrib.auth.models import User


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
        session = self.client.session
        session['learning_language'] = 'fa'
        session.save()

        response = self.client.get(reverse('app'))

        self.assertContains(response, 'data-active-course="fas"')
        self.assertContains(response, 'css/app.css')
        self.assertContains(response, 'js/app.js')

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
