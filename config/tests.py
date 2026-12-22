import json
from pathlib import Path

from django.contrib.staticfiles import finders
from django.test import SimpleTestCase


class AssetLinksViewTests(SimpleTestCase):
    def test_assetlinks_is_public_json_without_redirect(self):
        response = self.client.get('/.well-known/assetlinks.json', follow=False)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Content-Type'], 'application/json')
        self.assertNotIn('Location', response)
        self.assertEqual(
            json.loads(b''.join(response.streaming_content)),
            [
                {
                    'relation': ['delegate_permission/common.handle_all_urls'],
                    'target': {
                        'namespace': 'android_app',
                        'package_name': 'com.pythonanywhere.aria.twa',
                        'sha256_cert_fingerprints': [
                            '31:83:84:1D:5C:30:38:AC:5C:DB:4C:94:3A:E4:3F:3E:84:99:18:EA:38:EC:F0:D5:85:0F:3A:E2:BE:3A:CA:B8'
                        ],
                    },
                }
            ],
        )


class OfflineShellTests(SimpleTestCase):
    def test_service_worker_is_served_for_the_root_scope(self):
        response = self.client.get('/service-worker.js')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Service-Worker-Allowed'], '/')
        self.assertEqual(response['Cache-Control'], 'no-cache')
        self.assertContains(response, "aria-static-v3")

    def test_offline_shell_is_a_static_interface_without_user_forms(self):
        shell_path = finders.find('interface/pwa/offline.html')

        self.assertIsNotNone(shell_path)
        shell = Path(shell_path).read_text(encoding='utf-8')
        self.assertIn('Сохранённый интерфейс', shell)
        self.assertIn('/app/?tab=chats', shell)
        self.assertIn('не сохраняются офлайн', shell)
        self.assertNotIn('<form', shell)
        self.assertNotIn('csrfmiddlewaretoken', shell)
