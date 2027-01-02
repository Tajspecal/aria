import json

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
        self.assertContains(response, "aria-static-v17")
        self.assertContains(response, "const APP_SHELL_URL = '/app/';")
        self.assertContains(response, "const version = url.searchParams.get('v');")
        self.assertContains(response, "cacheUrl.searchParams.set('v', version);")
        self.assertContains(
            response,
            "if (url.pathname === '/app/' && url.searchParams.has('tab')) return null;",
        )
        self.assertNotContains(response, "const APP_PRECACHE_URLS = [")
        self.assertNotContains(response, "offline.html")
        self.assertNotContains(response, "Интерфейс Aria ещё не сохранён")
        self.assertContains(response, "await Promise.all(PRECACHE_URLS.map(async (url) => {")
        self.assertContains(
            response,
            "request.headers.get('X-Requested-With') === 'XMLHttpRequest'",
        )
        self.assertContains(response, "cache.match(appRouteCacheKey(userId, url))")
        self.assertContains(response, "event.waitUntil(refresh.catch((error) => {")
        self.assertContains(response, "if (cachedTab) {")
        self.assertContains(response, "function isCacheableChatRoute(url)")
        self.assertContains(response, "function isChatMessagesApi(url)")
        self.assertContains(response, "async function prefetchRecentChats(")
        self.assertContains(response, "chatRoutes.slice(0, 10)")
        self.assertContains(response, "response.clone(),")
        self.assertContains(
            response,
            "headers: { 'X-Aria-Offline-Prefetch': '1' }",
        )
        self.assertContains(response, "const MAX_CACHED_CHAT_ROUTES = 20;")
        self.assertContains(response, "const MAX_CACHED_CHAT_APIS = 20;")
        self.assertContains(
            response,
            "const APP_CHAT_LIST_URLS = [`${APP_SHELL_URL}?tab=chats&folder=channels`];",
        )
        self.assertContains(
            response,
            "const LESSON_DOCUMENT_URL = '/static/interface/lessons-shughni.html';",
        )
        self.assertContains(response, "'/static/lessons/lessons-shughni.css'")
        self.assertContains(response, "'/static/lessons/lessons-shughni.js'")
        self.assertContains(response, "const LESSON_STATIC_PREFIX = '/static/lessons/';")
