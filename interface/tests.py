from django.contrib.auth.models import User
from django.test import TestCase
from django.template.loader import render_to_string
from django.urls import reverse

from dictionary.models import Concept, DictionaryEntry, Language
from users.models import Profile


class DictionaryTabTests(TestCase):
    def setUp(self):
        user = User.objects.create_user(username='dictionary_tab_user', password='simple')
        self.client.force_login(user)

    def test_dictionary_tab_loads_its_assets_inside_the_existing_app(self):
        response = self.client.get(reverse('app'), {'tab': 'dictionary'})

        self.assertContains(response, 'interface/css/dictionary.css')
        self.assertContains(response, 'interface/js/dictionary.js')
        self.assertContains(response, 'id="topbar-subnav"')
        self.assertNotContains(response, 'dictionary-context-row')
        self.assertNotContains(response, 'id="course-toggle"')
        self.assertNotContains(response, 'data-subtab="likes"')
        self.assertContains(response, 'href="/app/?tab=lessons"')
        self.assertNotContains(response, 'interface/js/profile.js')

    def test_dictionary_tab_uses_shughni_words_and_translations_from_database(self):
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

        self.assertEqual(len(response.context['dictionary_entries']), 1)
        word = response.context['dictionary_entries'][0]
        self.assertEqual(word['id'], 'db-sgh-1')
        self.assertEqual(word['latin'], 'x̌ac')
        self.assertEqual(word['cyrillic'], 'хац')
        self.assertEqual(word['ipa'], '[χaʦ]')
        self.assertEqual(word['trMap']['ru'], 'вода')
        self.assertEqual(word['trMap']['tg'], 'об')
        self.assertEqual(word['trMap']['en'], 'water')
        self.assertContains(response, 'id="dictionary-entries-data"')
        self.assertContains(response, 'db-sgh-1')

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
