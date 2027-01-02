import json

from django.test import TestCase
from django.contrib.auth.models import User
from django.urls import reverse

from .models import LessonContent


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
                self.assertContains(
                    response,
                    '/static/lessons/lesson-visual-editor.js?v=5',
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


class LessonContentTests(TestCase):
    def test_every_existing_lesson_has_an_editable_content_row(self):
        self.assertEqual(LessonContent.objects.count(), 20)

    def test_custom_html_source_is_served_to_students(self):
        lesson = LessonContent.objects.get(lesson_number=1)
        lesson.legacy_source = (
            '<html><body data-admin-edited="true"></body></html>'
        )
        lesson.save()
        user = User.objects.create_user(
            username='lesson_content_user',
            password='simple',
        )
        self.client.force_login(user)

        response = self.client.get(reverse('shughni_lesson_1'))

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'data-admin-edited="true"')
        self.assertTemplateNotUsed(response, 'lessons/shughni_lesson_1.html')

    def test_visual_editor_iframe_is_same_origin_only_for_editors(self):
        admin = User.objects.create_superuser(
            username='lesson_iframe_admin',
            password='simple',
            email='iframe-admin@example.com',
        )
        self.client.force_login(admin)

        response = self.client.get(
            reverse('shughni_lesson_1'),
            {'visual_editor': '1'},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['X-Frame-Options'], 'SAMEORIGIN')

        student = User.objects.create_user(
            username='lesson_iframe_student',
            password='simple',
        )
        self.client.force_login(student)
        response = self.client.get(
            reverse('shughni_lesson_1'),
            {'visual_editor': '1'},
        )

        self.assertEqual(response.status_code, 403)

    def test_students_can_read_visual_overrides(self):
        lesson = LessonContent.objects.get(lesson_number=1)
        lesson.visual_overrides = {
            'ru|lesson:0|0.0': {'original': 'Старый текст', 'text': 'Новый текст'}
        }
        lesson.save()
        user = User.objects.create_user(
            username='lesson_override_reader',
            password='simple',
        )
        self.client.force_login(user)

        response = self.client.get(
            reverse('lesson_visual_overrides', args=(lesson.lesson_number,))
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()['overrides'],
            lesson.visual_overrides,
        )


class LessonContentAdminTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            username='lesson_content_admin',
            password='simple',
            email='admin@example.com',
        )
        self.lesson = LessonContent.objects.get(lesson_number=1)
        self.client.force_login(self.admin)

    def test_admin_can_open_visual_editor(self):
        response = self.client.get(
            reverse('admin:lessons_lessoncontent_visual_editor'),
            {'lesson': self.lesson.lesson_number},
        )

        self.assertEqual(response.status_code, 200)
        self.assertContains(
            response,
            f'/lessons/shughni/{self.lesson.lesson_number}/?visual_editor=1',
        )

    def test_admin_can_save_visual_text_change(self):
        payload = {
            'language': 'ru',
            'step': 'lesson:0',
            'path': '0.0',
            'original': 'Прежний текст',
            'text': 'Исправленный текст',
        }
        response = self.client.post(
            reverse('lesson_visual_overrides', args=(self.lesson.lesson_number,)),
            data=json.dumps(payload),
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 200)
        self.lesson.refresh_from_db()
        self.assertEqual(
            self.lesson.visual_overrides[
                'ru|lesson:0|0.0'
            ],
            {'original': 'Прежний текст', 'text': 'Исправленный текст'},
        )

    def test_admin_can_save_visual_text_with_paragraph_breaks(self):
        payload = {
            'language': 'ru',
            'step': 'lesson:0',
            'path': '0.0',
            'original': 'Прежний текст',
            'text': 'Первый абзац\n\nВторой абзац',
        }
        response = self.client.post(
            reverse('lesson_visual_overrides', args=(self.lesson.lesson_number,)),
            data=json.dumps(payload),
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 200)
        self.lesson.refresh_from_db()
        self.assertEqual(
            self.lesson.visual_overrides['ru|lesson:0|0.0']['text'],
            'Первый абзац\n\nВторой абзац',
        )

    def test_student_cannot_save_visual_text_change(self):
        user = User.objects.create_user(
            username='lesson_override_student',
            password='simple',
        )
        self.client.force_login(user)

        response = self.client.post(
            reverse('lesson_visual_overrides', args=(self.lesson.lesson_number,)),
            data=json.dumps({
                'language': 'ru',
                'step': 'lesson:0',
                'path': '0.0',
                'original': 'A',
                'text': 'B',
            }),
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 403)
