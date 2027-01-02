import json
from datetime import timedelta

from django.contrib.auth.models import User
from django.utils import timezone
from django.test import RequestFactory, TestCase
from django.template.loader import render_to_string
from django.urls import reverse
from django.core.cache import cache

from dictionary.models import (
    Concept,
    DictionaryEntry,
    DictionarySubmission,
    DictionarySubmissionVote,
    Language,
)
from dictionary.translations import DICTIONARY_LANGUAGES, DICTIONARY_TEXT
from users.dashboard_context import build_app_context
from users.translations import AUTH_TEXT
from users.models import Profile


class InterfaceTranslationTests(TestCase):
    def test_dictionary_language_catalog_contains_all_62_languages(self):
        self.assertEqual(len(DICTIONARY_LANGUAGES['languages']), 62)
        self.assertIn(
            'ydg',
            {language['iso'] for language in DICTIONARY_LANGUAGES['languages']},
        )
        yidgha = next(
            language for language in DICTIONARY_LANGUAGES['languages']
            if language['iso'] == 'ydg'
        )
        self.assertEqual(yidgha['name']['ru'], 'Йидга')

    def test_auth_page_embeds_shared_translations(self):
        response = self.client.get(reverse('welcome'))

        self.assertContains(response, 'id="auth-translations-data"')
        self.assertEqual(response.context['auth_translations'], AUTH_TEXT)
        self.assertContains(response, 'interface/js/auth.js?v=20')
        self.assertNotContains(response, 'auth-translations.js')

    def test_dictionary_translations_are_only_embedded_on_dictionary_tab(self):
        user = User.objects.create_user(username='translation_page_user', password='simple')
        self.client.force_login(user)

        dictionary_response = self.client.get(reverse('app'), {'tab': 'dictionary'})
        profile_response = self.client.get(reverse('app'), {'tab': 'profile'})

        self.assertContains(dictionary_response, 'id="dictionary-translations-data"')
        self.assertContains(dictionary_response, 'id="dictionary-languages-data"')
        self.assertEqual(
            dictionary_response.context['dictionary_translations'],
            DICTIONARY_TEXT,
        )
        self.assertNotContains(profile_response, 'dictionary-translations-data')

    def test_dictionary_cognate_language_names_have_localized_values(self):
        english = DICTIONARY_LANGUAGES['cognate_names']['en']
        russian = DICTIONARY_LANGUAGES['cognate_names']['ru']

        self.assertEqual(english['name']['ru'], 'Английский')
        self.assertEqual(english['name']['en'], 'English')
        self.assertEqual(russian['name']['ru'], 'Русский')
        self.assertEqual(russian['name']['en'], 'Russian')
        self.assertNotIn('?', english['name']['ru'])
        self.assertNotIn('?', russian['name']['ru'])


class PwaEndpointTests(TestCase):
    def test_service_worker_is_available_at_root_scope_without_long_term_caching(self):
        response = self.client.get(reverse('service_worker'))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Service-Worker-Allowed'], '/')
        self.assertEqual(response['Cache-Control'], 'no-cache')
        self.assertEqual(
            response['Content-Type'],
            'application/javascript; charset=utf-8',
        )

    def test_welcome_and_authenticated_app_load_the_manifest_and_registration_script(self):
        welcome_response = self.client.get(reverse('welcome'))
        self.assertContains(
            welcome_response,
            'interface/pwa/manifest.webmanifest',
        )
        self.assertContains(welcome_response, 'interface/pwa/register.js?v=1')

        user = User.objects.create_user(username='pwa_app_user', password='simple')
        self.client.force_login(user)
        app_response = self.client.get(reverse('app'))
        self.assertContains(app_response, 'interface/pwa/manifest.webmanifest')
        self.assertContains(app_response, 'interface/pwa/register.js?v=2')


class AppContextPerformanceTests(TestCase):
    def test_non_profile_tabs_skip_profile_social_queries(self):
        user = User.objects.create_user(username='app_context_user')
        profile = user.profile
        request = RequestFactory().get('/app/?tab=lessons')
        request.user = user

        with self.assertNumQueries(0):
            context = build_app_context(request, profile, None)

        self.assertEqual(context['followers_list'], [])
        self.assertEqual(context['following_list'], [])


class LessonsTabTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='lessons_tab_user',
            password='simple',
        )
        self.client.force_login(self.user)

    def test_lessons_tab_loads_the_pamir_interface_assets(self):
        response = self.client.get(reverse('app'), {'tab': 'lessons'})

        self.assertContains(response, 'interface/css/lessons.css')
        self.assertContains(response, 'interface/js/lessons.js')
        self.assertContains(response, 'class="lesson-embed"')
        self.assertContains(response, 'lessons-shughni.html')
        self.assertContains(response, 'id="course-toggle"')
        self.assertNotContains(response, 'class="lang-seg"')
        self.assertNotContains(response, 'soon_badge')
        content = response.content.decode()
        self.assertLess(content.index('<div class="topbar-row">'), content.index('id="course-toggle"'))
        self.assertLess(content.index('id="course-toggle"'), content.index('<div class="topbar-right">'))


class SharedAppShellTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='shared_app_shell_user',
            password='simple',
        )
        self.client.force_login(self.user)

    def test_every_app_tab_uses_the_shared_header_and_course_picker(self):
        for tab in ('lessons', 'games', 'dictionary', 'chats', 'profile'):
            with self.subTest(tab=tab):
                response = self.client.get(reverse('app'), {'tab': tab})
                content = response.content.decode()

                self.assertEqual(response.status_code, 200)
                self.assertEqual(content.count('<header class="topbar">'), 1)
                self.assertContains(response, 'id="course-toggle"')
                self.assertContains(response, 'id="course-drawer"')
                self.assertContains(response, 'interface/css/app-shell.css')

    def test_bottom_navigation_is_outside_the_app_shell(self):
        response = self.client.get(reverse('app'), {'tab': 'lessons'})
        content = response.content.decode()

        shell_close = content.index(
            '</div>\n\n  <!-- НИЖНЯЯ НАВИГАЦИОННАЯ ПАНЕЛЬ',
            content.index('<div class="app-shell"'),
        )
        navigation_open = content.index('<nav class="bottom-nav"')

        self.assertLess(shell_close, navigation_open)

    def test_course_selection_returns_to_the_current_tab(self):
        for tab in ('lessons', 'games', 'dictionary', 'chats', 'profile'):
            with self.subTest(tab=tab):
                response = self.client.post(reverse('app'), {
                    'action': 'select_course',
                    'learning_language': 'sgh',
                    'return_view': tab,
                })

                expected_url = (
                    f'{reverse("app")}?tab={tab}' if tab != 'profile'
                    else reverse('app')
                )
                self.assertRedirects(response, expected_url)

    def test_course_selection_keeps_profile_settings_open(self):
        response = self.client.post(reverse('app'), {
            'action': 'select_course',
            'learning_language': 'sgh',
            'return_view': 'settings',
        })

        self.assertRedirects(response, f'{reverse("app")}?view=settings')


class DictionaryTabTests(TestCase):
    def setUp(self):
        cache.clear()
        user = User.objects.create_user(username='dictionary_tab_user', password='simple')
        self.client.force_login(user)

    def test_dictionary_tab_loads_its_assets_inside_the_existing_app(self):
        response = self.client.get(reverse('app'), {'tab': 'dictionary'})

        self.assertContains(response, 'interface/css/dictionary.css')
        self.assertContains(response, 'interface/js/dictionary.js')
        self.assertNotContains(response, 'dictionary-context-row')
        self.assertContains(response, 'id="course-toggle"')
        self.assertNotContains(response, 'data-subtab="likes"')
        self.assertContains(response, 'href="/app/?tab=lessons"')
        self.assertNotContains(response, 'interface/js/profile.js')

    def test_dictionary_tab_includes_populated_languages_and_translations_from_database(self):
        shughni = Language.objects.create(
            code='sgh',
            name_ru='Шугнанский',
            name_en='Shughni',
        )
        russian = Language.objects.create(
            code='rus',
            name_ru='Русский',
            name_en='Russian',
        )
        tajik = Language.objects.create(
            code='tj',
            name_ru='Таджикский',
            name_en='Tajik',
        )
        concept = Concept.objects.create(
            meaning_en='water',
            category_code='nature',
            part_of_speech='noun',
        )
        DictionaryEntry.objects.create(
            language=shughni,
            concept=concept,
            word_native='x̌ac',
            word_alt='хац',
            transcription='[χaʦ]',
        )
        DictionaryEntry.objects.create(
            language=russian,
            concept=concept,
            word_native='вода',
        )
        DictionaryEntry.objects.create(
            language=tajik,
            concept=concept,
            word_native='об',
        )

        response = self.client.get(reverse('app'), {'tab': 'dictionary'})

        shughni_response = self.client.get(
            reverse('dictionary_entries', kwargs={'course_iso': 'sgh'}),
        )
        self.assertEqual(shughni_response.status_code, 200)
        shughni_payload = shughni_response.json()
        shughni_words = shughni_payload['entries']
        self.assertLessEqual(len(shughni_words), 50)
        self.assertEqual(shughni_payload['limit'], 50)
        self.assertEqual(shughni_payload['offset'], 0)
        self.assertEqual(
            shughni_payload['total'],
            DictionaryEntry.objects.filter(language__code='sgh').count(),
        )
        shughni_word = next(
            word for word in shughni_words
            if word['course'] == 'sgh' and word['id'] == 'db-sgh-1'
        )

        tajik_response = self.client.get(
            reverse('dictionary_entries', kwargs={'course_iso': 'tgk'}),
        )
        self.assertEqual(tajik_response.status_code, 200)
        tajik_words = tajik_response.json()['entries']
        tajik_word = next(word for word in tajik_words if word['course'] == 'tgk')
        self.assertEqual(tajik_word['latin'], 'об')
        self.assertEqual(tajik_word['trMap']['ru'], 'вода')
        self.assertNotIn('tg', tajik_word['trMap'])

    def test_dictionary_entries_are_ordered_newest_first(self):
        language = Language.objects.create(
            code='sgh',
            name_ru='Шугнанский',
            name_en='Shughni',
        )
        older = DictionaryEntry.objects.create(
            language=language,
            word_native='older',
        )
        newer = DictionaryEntry.objects.create(
            language=language,
            word_native='newer',
        )
        now = timezone.now()
        DictionaryEntry.objects.filter(pk=older.pk).update(
            created_at=now - timedelta(days=1),
        )
        DictionaryEntry.objects.filter(pk=newer.pk).update(created_at=now)

        response = self.client.get(
            reverse('dictionary_entries', kwargs={'course_iso': 'sgh'}),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [entry['latin'] for entry in response.json()['entries']],
            ['newer', 'older'],
        )

    def test_dictionary_review_has_a_separate_screen_path(self):
        review_response = self.client.get(reverse('dictionary_review'))
        self.assertEqual(review_response.context['active_tab'], 'dictionary')
        self.assertEqual(review_response.context['dictionary_screen'], 'review')
        self.assertContains(review_response, 'data-dictionary-review-url="/app/dictionary/review/"')
        self.assertNotContains(review_response, 'data-dictionary-add-url')

    def test_dictionary_ui_language_change_returns_to_dictionary(self):
        response = self.client.post(reverse('app'), {
            'action': 'set_ui_language',
            'ui_language': 'en',
            'return_view': 'dictionary',
        })

        self.assertRedirects(response, f'{reverse("app")}?tab=dictionary')
        self.assertEqual(Profile.objects.get(user__username='dictionary_tab_user').ui_language, 'en')

    def test_dictionary_assets_are_not_loaded_on_other_tabs(self):
        response = self.client.get(reverse('app'), {'tab': 'lessons'})

        self.assertContains(response, 'interface/js/profile.js')
        self.assertNotContains(response, 'interface/css/dictionary.css')
        self.assertNotContains(response, 'interface/js/dictionary.js')
        self.assertNotContains(response, 'dictionary-entries-data')

    def test_dictionary_standalone_template_resolves_root_static_assets(self):
        rendered = render_to_string('interface/dictionary.html')

        self.assertIn('/static/interface/css/dictionary.css', rendered)
        self.assertIn('/static/interface/js/dictionary.js', rendered)


class DictionarySubmissionTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='word_submitter', password='simple')
        self.client.force_login(self.user)
        self.shughni = Language.objects.create(
            code='sgh',
            name_ru='Шугнанский',
            name_en='Shughni',
        )

    def test_new_words_wait_for_review_and_other_users_can_vote_once(self):
        response = self.client.post(
            reverse('dictionary_submissions'),
            data=json.dumps({
                'language': 'sgh',
                'word': 'x̌ac-new',
                'word_alt': 'хац',
                'translation': 'вода',
                'translation_language': 'ru',
            }),
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 201)
        submission = DictionarySubmission.objects.get(pk=response.json()['id'])
        self.assertEqual(submission.status, DictionarySubmission.Status.PENDING)
        self.assertFalse(DictionaryEntry.objects.filter(language=self.shughni, word_native='x̌ac-new').exists())

        reviewer = User.objects.create_user(username='word_reviewer', password='simple')
        self.client.force_login(reviewer)
        queue = self.client.get(reverse('dictionary_submissions'))
        self.assertEqual(queue.json()['pending_count'], 1)
        self.assertTrue(queue.json()['submissions'][0]['can_vote'])
        self.assertFalse(queue.json()['submissions'][0]['can_edit'])

        vote_url = reverse('dictionary_submission_vote', args=[submission.pk])
        vote = self.client.post(
            vote_url,
            data=json.dumps({'is_correct': True}),
            content_type='application/json',
        )
        self.assertEqual(vote.status_code, 200)
        self.assertEqual(vote.json()['correct_votes'], 1)

        duplicate_vote = self.client.post(
            vote_url,
            data=json.dumps({'is_correct': False}),
            content_type='application/json',
        )
        self.assertEqual(duplicate_vote.status_code, 409)
        self.assertEqual(DictionarySubmissionVote.objects.filter(submission=submission).count(), 1)

    def test_submitter_cannot_vote_and_admin_approval_publishes_entry(self):
        submission = DictionarySubmission.objects.create(
            language=self.shughni,
            submitted_by=self.user,
            word_native='x̌ac-approved',
            word_alt='хац',
            translation='вода',
            translation_language='ru',
        )
        queue = self.client.get(reverse('dictionary_submissions'))
        own_submission = queue.json()['submissions'][0]
        self.assertTrue(own_submission['is_own'])
        self.assertEqual(own_submission['submitted_by'], self.user.username)
        self.assertFalse(own_submission['show_author'])
        self.assertTrue(own_submission['can_edit'])
        self.assertFalse(own_submission['can_vote'])

        author_visibility_url = reverse('dictionary_author_visibility')
        set_author_visibility = self.client.patch(
            author_visibility_url,
            data=json.dumps({'show_author': True}),
            content_type='application/json',
        )
        self.assertEqual(set_author_visibility.status_code, 200)
        submission.refresh_from_db()
        self.assertTrue(submission.show_author)

        reviewer = User.objects.create_user(username='visibility_reviewer', password='simple')
        self.client.force_login(reviewer)
        public_queue = self.client.get(reverse('dictionary_submissions'))
        public_submission = public_queue.json()['submissions'][0]
        self.assertEqual(public_submission['submitted_by'], self.user.username)
        self.assertTrue(public_submission['show_author'])

        self.client.force_login(self.user)
        hide_author = self.client.patch(
            author_visibility_url,
            data=json.dumps({'show_author': False}),
            content_type='application/json',
        )
        self.assertEqual(hide_author.status_code, 200)
        self.client.force_login(reviewer)
        private_queue = self.client.get(reverse('dictionary_submissions'))
        private_submission = private_queue.json()['submissions'][0]
        self.assertEqual(private_submission['submitted_by'], '')
        self.assertFalse(private_submission['show_author'])
        self.client.force_login(self.user)

        update_url = reverse('dictionary_submission_update', args=[submission.pk])
        update = self.client.patch(
            update_url,
            data=json.dumps({
                'word': 'x̌ac-updated',
                'word_alt': 'хаци нав',
                'translation': 'об нав',
            }),
            content_type='application/json',
        )
        self.assertEqual(update.status_code, 200)
        submission.refresh_from_db()
        self.assertEqual(submission.word_native, 'x̌ac-updated')
        self.assertEqual(submission.word_alt, 'хаци нав')
        self.assertEqual(submission.translation, 'об нав')

        vote = self.client.post(
            reverse('dictionary_submission_vote', args=[submission.pk]),
            data=json.dumps({'is_correct': True}),
            content_type='application/json',
        )
        self.assertEqual(vote.status_code, 403)
        self.assertFalse(DictionarySubmissionVote.objects.filter(submission=submission).exists())

        administrator = User.objects.create_superuser(
            username='dictionary_admin',
            email='dictionary-admin@example.com',
            password='simple',
        )
        self.assertTrue(submission.approve(reviewed_by=administrator))
        self.assertEqual(submission.status, DictionarySubmission.Status.APPROVED)
        entry = DictionaryEntry.objects.get(language=self.shughni, word_native='x̌ac-updated')
        self.assertEqual(entry.concept.meaning_en, '')
        self.assertTrue(DictionaryEntry.objects.filter(
            language__code='rus',
            concept=entry.concept,
            word_native='об нав',
        ).exists())

    def test_author_visibility_setting_updates_all_submissions_and_future_ones(self):
        submissions = [
            DictionarySubmission.objects.create(
                language=self.shughni,
                submitted_by=self.user,
                word_native=word,
                translation='тарҷума',
                translation_language='ru',
            )
            for word in ('x̌ac-one', 'x̌ac-two')
        ]
        enabled = self.client.patch(
            reverse('dictionary_author_visibility'),
            data=json.dumps({'show_author': True}),
            content_type='application/json',
        )
        self.assertEqual(enabled.status_code, 200)
        self.assertEqual(enabled.json()['updated_count'], 2)
        for submission in submissions:
            submission.refresh_from_db()
            self.assertTrue(submission.show_author)

        created = self.client.post(
            reverse('dictionary_submissions'),
            data=json.dumps({
                'language': 'sgh',
                'word': 'x̌ac-future',
                'translation': 'об',
                'translation_language': 'ru',
            }),
            content_type='application/json',
        )
        self.assertEqual(created.status_code, 201)
        self.assertTrue(DictionarySubmission.objects.get(pk=created.json()['id']).show_author)

    def test_only_submission_author_can_edit_and_editing_stops_after_first_vote(self):
        submission = DictionarySubmission.objects.create(
            language=self.shughni,
            submitted_by=self.user,
            word_native='x̌ac-edit',
            translation='вода',
            translation_language='ru',
        )
        reviewer = User.objects.create_user(username='another_reviewer', password='simple')
        self.client.force_login(reviewer)
        anonymous_submission = self.client.get(reverse('dictionary_submissions')).json()['submissions'][0]
        self.assertEqual(anonymous_submission['submitted_by'], '')
        self.assertFalse(anonymous_submission['show_author'])

        update_url = reverse('dictionary_submission_update', args=[submission.pk])
        payload = json.dumps({'word': 'not-author', 'translation': 'wrong'})
        forbidden = self.client.patch(update_url, data=payload, content_type='application/json')
        self.assertEqual(forbidden.status_code, 403)
        reviewer_visibility = self.client.patch(
            reverse('dictionary_author_visibility'),
            data=json.dumps({'show_author': True}),
            content_type='application/json',
        )
        self.assertEqual(reviewer_visibility.status_code, 200)
        submission.refresh_from_db()
        self.assertFalse(submission.show_author)

        self.client.post(
            reverse('dictionary_submission_vote', args=[submission.pk]),
            data=json.dumps({'is_correct': True}),
            content_type='application/json',
        )
        self.client.force_login(self.user)
        show_author = self.client.patch(
            reverse('dictionary_author_visibility'),
            data=json.dumps({'show_author': True}),
            content_type='application/json',
        )
        self.assertEqual(show_author.status_code, 200)

        queue = self.client.get(reverse('dictionary_submissions'))
        self.assertFalse(queue.json()['submissions'][0]['can_edit'])

        locked = self.client.patch(update_url, data=payload, content_type='application/json')
        self.assertEqual(locked.status_code, 409)
        submission.refresh_from_db()
        self.assertEqual(submission.word_native, 'x̌ac-edit')
