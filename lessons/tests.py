import json

from django.test import TestCase
from django.contrib.auth.models import User
from django.urls import reverse

from .models import LessonComment, LessonContent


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
                self.assertContains(
                    response,
                    '/static/lessons/lesson-comments.js?v=4',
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
        self.assertContains(response, 'lesson-comments.css')
        self.assertContains(response, 'data-api-url="/lessons/api/comments/1/"')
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


class LessonCommentTests(TestCase):
    def setUp(self):
        self.lesson = LessonContent.objects.get(lesson_number=2)
        self.user = User.objects.create_user(
            username='lesson_comment_user',
            password='simple',
        )
        self.client.force_login(self.user)
        self.url = reverse('lesson_comments', args=(self.lesson.lesson_number,))

    def test_comments_are_listed_with_a_count_per_lesson(self):
        LessonComment.objects.create(
            lesson=self.lesson,
            user=self.user,
            content='Первый комментарий',
        )
        LessonComment.objects.create(
            lesson=LessonContent.objects.get(lesson_number=1),
            user=self.user,
            content='Комментарий к другому уроку',
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertIn('no-store', response['Cache-Control'])
        self.assertEqual(response.json()['count'], 1)
        self.assertEqual(
            response.json()['comments'][0]['content'],
            'Первый комментарий',
        )

    def test_users_can_post_comments_and_receive_the_updated_count(self):
        response = self.client.post(
            self.url,
            data=json.dumps({'content': '  Полезное обсуждение  '}),
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()['comment']['content'], 'Полезное обсуждение')
        self.assertEqual(response.json()['count'], 1)
        self.assertTrue(
            LessonComment.objects.filter(
                lesson=self.lesson,
                user=self.user,
                content='Полезное обсуждение',
            ).exists()
        )

    def test_empty_and_oversized_comments_are_rejected(self):
        for content in ('   ', 'x' * 1001):
            with self.subTest(content_length=len(content)):
                response = self.client.post(
                    self.url,
                    data=json.dumps({'content': content}),
                    content_type='application/json',
                )
                self.assertEqual(response.status_code, 400)
        self.assertFalse(LessonComment.objects.exists())

    def test_comments_can_be_replied_to_and_are_returned_as_threads(self):
        parent = LessonComment.objects.create(
            lesson=self.lesson,
            user=self.user,
            content='Основной комментарий',
        )

        response = self.client.post(
            self.url,
            data=json.dumps({
                'content': 'Ответ на комментарий',
                'reply_to': parent.pk,
            }),
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()['comment']['reply_to'], parent.pk)
        thread = self.client.get(self.url).json()
        self.assertEqual(thread['count'], 2)
        self.assertEqual(
            thread['comments'][0]['replies'][0]['content'],
            'Ответ на комментарий',
        )

    def test_users_can_edit_and_delete_only_their_own_comments(self):
        comment = LessonComment.objects.create(
            lesson=self.lesson,
            user=self.user,
            content='Мой комментарий',
        )
        detail_url = reverse(
            'lesson_comment_detail',
            args=(self.lesson.lesson_number, comment.pk),
        )

        response = self.client.patch(
            detail_url,
            data=json.dumps({'content': 'Исправленный комментарий'}),
            content_type='application/json',
        )
        self.assertEqual(response.status_code, 200)
        comment.refresh_from_db()
        self.assertEqual(comment.content, 'Исправленный комментарий')

        other_user = User.objects.create_user(
            username='other_lesson_comment_user',
            password='simple',
        )
        self.client.force_login(other_user)
        requests = (
            (
                self.client.patch,
                {
                    'data': json.dumps({'content': 'Чужое изменение'}),
                    'content_type': 'application/json',
                },
            ),
            (self.client.delete, {}),
        )
        for method, kwargs in requests:
            with self.subTest(method=method.__name__):
                response = method(detail_url, **kwargs)
                self.assertEqual(response.status_code, 403)

        self.client.force_login(self.user)
        response = self.client.delete(detail_url)
        self.assertEqual(response.status_code, 200)
        self.assertFalse(LessonComment.objects.filter(pk=comment.pk).exists())

    def test_deleting_a_comment_preserves_its_replies(self):
        parent = LessonComment.objects.create(
            lesson=self.lesson,
            user=self.user,
            content='Комментарий с ответом',
        )
        reply = LessonComment.objects.create(
            lesson=self.lesson,
            user=self.user,
            reply_to=parent,
            content='Ответ, который нужно сохранить',
        )
        detail_url = reverse(
            'lesson_comment_detail',
            args=(self.lesson.lesson_number, parent.pk),
        )

        response = self.client.delete(detail_url)

        self.assertEqual(response.status_code, 200)
        parent.refresh_from_db()
        self.assertTrue(parent.is_deleted)
        self.assertEqual(parent.content, '')
        self.assertTrue(LessonComment.objects.filter(pk=reply.pk).exists())
        thread = self.client.get(self.url).json()
        self.assertEqual(thread['count'], 1)
        self.assertTrue(thread['comments'][0]['is_deleted'])
        self.assertEqual(
            thread['comments'][0]['replies'][0]['content'],
            'Ответ, который нужно сохранить',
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
