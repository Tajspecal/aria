from django.test import TestCase
from django.contrib.auth.models import User
from django.urls import reverse


class ShughniLessonRouteTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='shughni_lesson_user',
            password='simple',
        )
        self.client.force_login(self.user)

    def test_module_two_lesson_routes_load(self):
        for lesson_number in range(6, 11):
            with self.subTest(lesson=lesson_number):
                response = self.client.get(
                    reverse(f'shughni_lesson_{lesson_number}')
                )
                self.assertEqual(response.status_code, 200)
                self.assertTemplateUsed(
                    response,
                    f'lessons/shughni_lesson_{lesson_number}.html',
                )

    def test_module_three_and_four_lesson_routes_load(self):
        for lesson_number in range(13, 21):
            with self.subTest(lesson=lesson_number):
                response = self.client.get(
                    reverse(f'shughni_lesson_{lesson_number}')
                )
                self.assertEqual(response.status_code, 200)
                self.assertTemplateUsed(
                    response,
                    f'lessons/shughni_lesson_{lesson_number}.html',
                )
